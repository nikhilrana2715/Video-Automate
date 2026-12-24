from __future__ import annotations

import asyncio
import logging
import subprocess
import textwrap
import time
from dataclasses import dataclass
from pathlib import Path
from typing import List

import requests
from PIL import Image, ImageDraw, ImageFont

from src.config import Settings
from src.metadata import FORMAT_SPECS, FormatSpec, VideoPlan

logger = logging.getLogger(__name__)


@dataclass
class BuiltAssets:
    video_path: Path
    subtitle_path: Path
    thumbnail_path: Path
    duration_seconds: float


def _format_srt_time(seconds: float) -> str:
    ms = int(round(seconds * 1000))
    hours, ms = divmod(ms, 3_600_000)
    minutes, ms = divmod(ms, 60_000)
    secs, ms = divmod(ms, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def _write_srt_from_words(words: List[tuple[float, float, str]], srt_path: Path, group_size: int = 5) -> None:
    lines: List[str] = []
    idx = 1
    for i in range(0, len(words), group_size):
        chunk = words[i : i + group_size]
        start = chunk[0][0]
        end = max(chunk[-1][1], start + 0.4)
        text = " ".join(w[2] for w in chunk)
        lines.append(f"{idx}\n{_format_srt_time(start)} --> {_format_srt_time(end)}\n{text}\n")
        idx += 1
    srt_path.write_text("\n".join(lines), encoding="utf-8")


async def _synthesize_edge_tts(script: str, voice: str, audio_path: Path, srt_path: Path) -> None:
    import edge_tts

    communicate = edge_tts.Communicate(script, voice)
    word_timings: List[tuple[float, float, str]] = []
    with audio_path.open("wb") as audio_file:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                word_timings.append((start_s, start_s + dur_s, chunk["text"]))

    if word_timings:
        _write_srt_from_words(word_timings, srt_path)
    else:
        _write_even_srt(script, _probe_duration(audio_path), srt_path)


def _write_even_srt(script: str, total_seconds: float, srt_path: Path) -> None:
    tokens = script.split()
    if not tokens:
        srt_path.write_text("1\n00:00:00,000 --> 00:00:03,000\n...\n", encoding="utf-8")
        return
    sec_per_word = max(total_seconds / len(tokens), 0.25)
    words = [(i * sec_per_word, (i + 1) * sec_per_word, tok) for i, tok in enumerate(tokens)]
    _write_srt_from_words(words, srt_path)


def _probe_duration(media_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(media_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    try:
        return float(res.stdout.strip())
    except ValueError:
        return 0.0


def _generate_voice_and_subtitles(plan: VideoPlan, spec: FormatSpec, work_dir: Path, voice: str) -> tuple[Path, Path, float]:
    audio_path = work_dir / "narration.mp3"
    srt_path = work_dir / "subtitles.srt"
    try:
        asyncio.run(_synthesize_edge_tts(plan.narration_script, voice, audio_path, srt_path))
        duration = _probe_duration(audio_path)
        if duration > 1.0:
            return audio_path, srt_path, duration
    except Exception as exc:
        logger.warning("edge-tts failed (%s); creating silent fallback audio track.", exc)

    # Fallback: silent audio matching target_seconds so FFmpeg assembly still succeeds
    duration = float(spec.target_seconds)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=44100:cl=stereo",
            "-t",
            str(duration),
            "-q:a",
            "9",
            "-acodec",
            "libmp3lame",
            str(audio_path),
        ],
        capture_output=True,
        check=True,
    )
    _write_even_srt(plan.narration_script, duration, srt_path)
    return audio_path, srt_path, duration


def _generate_muse_clip(prompt: str, spec: FormatSpec, settings: Settings, out_path: Path) -> bool:
    if not settings.muse_api_key:
        return False
    headers = {
        "Authorization": f"Bearer {settings.muse_api_key}",
        "Content-Type": "application/json",
    }
    try:
        submit = requests.post(
            f"{settings.muse_api_base_url.rstrip('/')}/muse_video/generate",
            headers=headers,
            json={
                "model": settings.muse_model,
                "prompt": prompt,
                "aspect_ratio": spec.aspect_ratio,
                "duration": 10,
            },
            timeout=30,
        )
        submit.raise_for_status()
        job = submit.json()
        video_id = job.get("video_id") or job.get("id")
        if not video_id:
            return False

        for _ in range(36):  # up to ~6 minutes
            time.sleep(10)
            poll = requests.get(
                f"{settings.muse_api_base_url.rstrip('/')}/videos/{video_id}",
                headers=headers,
                timeout=20,
            )
            poll.raise_for_status()
            details = poll.json()
            status = details.get("status")
            if status == "completed":
                content_url = details.get("video_url") or f"{settings.muse_api_base_url.rstrip('/')}/videos/{video_id}/content"
                dl = requests.get(content_url, headers=headers, timeout=60)
                dl.raise_for_status()
                out_path.write_bytes(dl.content)
                return True
            if status == "failed":
                logger.warning("Muse job %s failed: %s", video_id, details.get("error"))
                return False
    except Exception as exc:
        logger.warning("Muse video generation failed (%s); using local visual fallback.", exc)
    return False


def _create_fallback_clip(prompt: str, spec: FormatSpec, out_path: Path, duration: float, color_hex: str) -> None:
    """Create a copyright-free stylized scene card with subtle Ken Burns zoom, hook banner, and @ran_n_vlogs badge."""
    frame_img = out_path.with_suffix(".png")
    img = Image.new("RGB", (spec.width, spec.height), color=(24, 24, 38))
    draw = ImageDraw.Draw(img)

    # Parse hex color for rich stylized backdrop
    base_hex = color_hex.replace("0x", "")
    r, g, b = int(base_hex[0:2], 16), int(base_hex[2:4], 16), int(base_hex[4:6], 16)
    draw.rectangle([0, 0, spec.width, spec.height], fill=(r, g, b))
    # Subtle geometric panels (copyright-free 2D illustration feel)
    draw.rounded_rectangle(
        [int(spec.width * 0.08), int(spec.height * 0.16), int(spec.width * 0.92), int(spec.height * 0.74)],
        radius=36,
        fill=(min(r + 22, 255), min(g + 22, 255), min(b + 28, 255)),
        outline=(250, 204, 21),
        width=4,
    )

    try:
        scene_font = ImageFont.truetype("arialbd.ttf", 44 if spec.aspect_ratio == "9:16" else 52)
        badge_font = ImageFont.truetype("arialbd.ttf", 28)
    except Exception:
        scene_font = ImageFont.load_default()
        badge_font = ImageFont.load_default()

    wrapped_prompt = textwrap.fill(prompt[:110], width=24 if spec.aspect_ratio == "9:16" else 42)
    draw.multiline_text(
        (spec.width // 2, int(spec.height * 0.45)),
        wrapped_prompt,
        fill=(248, 250, 252),
        font=scene_font,
        anchor="mm",
        align="center",
    )

    # Channel badge (@ran_n_vlogs) matching reference style
    bx1, by1 = int(spec.width * 0.30), int(spec.height * 0.76)
    bx2, by2 = int(spec.width * 0.70), int(spec.height * 0.805)
    draw.rounded_rectangle([bx1, by1, bx2, by2], radius=20, fill=(254, 240, 138), outline=(15, 23, 42), width=3)
    draw.text((spec.width // 2, (by1 + by2) // 2), "@RAN_N_VLOGS", fill=(15, 23, 42), font=badge_font, anchor="mm")

    img.save(frame_img, format="PNG")
    frames = max(int(duration * 30), 30)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loop",
            "1",
            "-i",
            str(frame_img),
            "-vf",
            f"zoompan=z='min(zoom+0.0008,1.12)':d={frames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s={spec.width}x{spec.height}:fps=30,format=yuv420p",
            "-t",
            f"{duration:.2f}",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
            str(out_path),
        ],
        capture_output=True,
        check=True,
    )


def _create_thumbnail(plan: VideoPlan, spec: FormatSpec, thumb_path: Path) -> None:
    width, height = (1080, 1920) if spec.aspect_ratio == "9:16" else (1280, 720)
    img = Image.new("RGB", (width, height), color=(15, 23, 42))
    draw = ImageDraw.Draw(img)

    # Gradient-like accent bands
    draw.rectangle([0, 0, width, int(height * 0.12)], fill=(239, 68, 68))
    draw.rectangle([0, int(height * 0.88), width, height], fill=(30, 41, 59))

    try:
        font_size = 78 if spec.aspect_ratio == "16:9" else 84
        font = ImageFont.truetype("arialbd.ttf", font_size)
        sub_font = ImageFont.truetype("arial.ttf", 36)
    except Exception:
        font = ImageFont.load_default()
        sub_font = ImageFont.load_default()

    wrapped = textwrap.fill(plan.thumbnail_headline, width=18)
    draw.multiline_text((width // 2, height // 2), wrapped, fill=(255, 255, 255), font=font, anchor="mm", align="center")
    draw.text((width // 2, int(height * 0.94)), "@ran_n_vlogs", fill=(203, 213, 225), font=sub_font, anchor="mm")
    img.save(thumb_path, format="JPEG", quality=92)


def build_video_assets(plan: VideoPlan, settings: Settings, work_dir: Path) -> BuiltAssets:
    """Build voiceover, SRT subtitles, AI/fallback video, burned-in captions, and thumbnail."""
    work_dir.mkdir(parents=True, exist_ok=True)
    spec = FORMAT_SPECS[plan.target_format]

    audio_path, srt_path, audio_duration = _generate_voice_and_subtitles(plan, spec, work_dir, settings.tts_voice)
    target_duration = max(min(audio_duration, float(spec.max_seconds)), float(spec.min_seconds))
    if audio_duration < spec.min_seconds:
        # Pad audio with silence or keep exact audio length in dry-run?
        # Keep exact audio_duration if close, or pad to min_seconds so platform duration rules are always met.
        target_duration = float(spec.min_seconds)

    # Generate scene clips
    palette = ["0x0f172a", "0x1e1b4b", "0x172554", "0x31102f", "0x064e3b"]
    clip_paths: List[Path] = []
    per_clip = max(target_duration / max(len(plan.visual_prompts), 1), 4.0)

    for idx, prompt in enumerate(plan.visual_prompts):
        clip_path = work_dir / f"clip_{idx:02d}.mp4"
        if not _generate_muse_clip(prompt, spec, settings, clip_path):
            _create_fallback_clip(prompt, spec, clip_path, per_clip, palette[idx % len(palette)])
        clip_paths.append(clip_path)

    concat_list = work_dir / "concat.txt"
    concat_list.write_text("\n".join(f"file '{p.name}'" for p in clip_paths), encoding="utf-8")

    raw_video = work_dir / "raw_video.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-stream_loop",
            "-1",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            concat_list.name,
            "-t",
            f"{target_duration:.2f}",
            "-vf",
            f"scale={spec.width}:{spec.height}:force_original_aspect_ratio=increase,crop={spec.width}:{spec.height},fps=30",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-pix_fmt",
            "yuv420p",
            raw_video.name,
        ],
        cwd=work_dir,
        capture_output=True,
        check=True,
    )

    final_video = work_dir / f"{plan.target_format}_final.mp4"
    margin_v = 180 if spec.aspect_ratio == "9:16" else 60
    sub_style = (
        f"FontName=Arial,FontSize=18,PrimaryColour=&H00FFFFFF,"
        f"OutlineColour=&H00000000,BorderStyle=3,Outline=2,Alignment=2,MarginV={margin_v}"
    )
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            raw_video.name,
            "-i",
            audio_path.name,
            "-vf",
            f"subtitles={srt_path.name}:force_style='{sub_style}'",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-t",
            f"{target_duration:.2f}",
            final_video.name,
        ],
        cwd=work_dir,
        capture_output=True,
        check=True,
    )

    thumb_path = work_dir / "thumbnail.jpg"
    _create_thumbnail(plan, spec, thumb_path)

    return BuiltAssets(
        video_path=final_video,
        subtitle_path=srt_path,
        thumbnail_path=thumb_path,
        duration_seconds=target_duration,
    )
