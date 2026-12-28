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


def _sanitize_tts_text(text: str) -> str:
    import re

    # Keep Devanagari, Latin letters, digits, basic punctuation; strip emojis/symbols that break edge-tts
    cleaned = re.sub(r"[^\w\s\u0900-\u097F.,?!।'-]", " ", text)
    return re.sub(r"\s+", " ", cleaned).strip()


def _synthesize_minimax_audio(text: str, api_key: str, audio_path: Path) -> bool:
    """Synthesize natural Hindi/Hinglish speech using MiniMax speech-02-hd when MINIMAX_API_KEY is set."""
    if not api_key:
        return False
    try:
        res = requests.post(
            "https://api.minimax.io/v1/t2a_v2",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": "speech-02-hd",
                "text": text,
                "stream": False,
                "voice_setting": {"voice_id": "Hindi_Male_Narrator", "speed": 1.0, "vol": 1.0},
                "audio_setting": {"sample_rate": 32000, "bitrate": 128000, "format": "mp3"},
            },
            timeout=60,
        )
        data = res.json()
        hex_audio = (data.get("data") or {}).get("audio")
        if hex_audio:
            audio_path.write_bytes(bytes.fromhex(hex_audio))
            return True
    except Exception as exc:
        logger.warning("MiniMax audio failed (%s); falling back to edge-tts.", exc)
    return False


def _generate_voice_and_subtitles(plan: VideoPlan, spec: FormatSpec, work_dir: Path, voice: str, minimax_api_key: str = "") -> tuple[Path, Path, float]:
    audio_path = work_dir / "narration.mp3"
    srt_path = work_dir / "subtitles.srt"
    clean_script = _sanitize_tts_text(plan.narration_script)
    if _synthesize_minimax_audio(clean_script, minimax_api_key, audio_path):
        duration = _probe_duration(audio_path)
        if duration > 1.0:
            _write_even_srt(clean_script, duration, srt_path)
            return audio_path, srt_path, duration
    voices_to_try = [voice, "hi-IN-SwaraNeural", "hi-IN-MadhurNeural", "en-IN-PrabhatNeural"]
    seen: set[str] = set()
    for v in voices_to_try:
        if v in seen:
            continue
        seen.add(v)
        try:
            asyncio.run(_synthesize_edge_tts(clean_script, v, audio_path, srt_path))
            duration = _probe_duration(audio_path)
            if duration > 1.0:
                logger.info("Synthesized voiceover using '%s' (%.1fs)", v, duration)
                return audio_path, srt_path, duration
        except Exception as exc:
            logger.warning("edge-tts failed with voice=%s (%s)", v, exc)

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


def _generate_hailuo_clip(prompt: str, spec: FormatSpec, settings: Settings, out_path: Path) -> bool:
    """Generate 3D animated video clip via MiniMax Hailuo when MINIMAX_API_KEY is configured."""
    if not settings.minimax_api_key:
        return False
    headers = {"Authorization": f"Bearer {settings.minimax_api_key}", "Content-Type": "application/json"}
    try:
        submit = requests.post(
            "https://api.minimax.io/v1/video_generation",
            headers=headers,
            json={"model": settings.hailuo_model, "prompt": f"3D Pixar-style animation, {prompt}", "duration": 6},
            timeout=30,
        )
        submit.raise_for_status()
        task_id = submit.json().get("task_id")
        if not task_id:
            return False
        for _ in range(36):
            time.sleep(10)
            poll = requests.get(f"https://api.minimax.io/v1/query/video_generation?task_id={task_id}", headers=headers, timeout=20)
            info = poll.json()
            if info.get("status") == "Success" and info.get("file_id"):
                f_res = requests.get(f"https://api.minimax.io/v1/files/retrieve?file_id={info['file_id']}", headers=headers, timeout=20)
                dl_url = (f_res.json().get("file") or {}).get("download_url")
                if dl_url:
                    out_path.write_bytes(requests.get(dl_url, timeout=60).content)
                    return True
            if info.get("status") == "Fail":
                return False
    except Exception as exc:
        logger.warning("Hailuo video generation failed (%s); falling back.", exc)
    return False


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


def _generate_3d_scene_image(prompt: str, spec: FormatSpec, settings: Settings, out_png: Path) -> bool:
    """Generate a 3D Pixar-style copyright-free scene image via Gemini or Pollinations AI with retries."""
    full_prompt = f"3D Pixar-style CGI animated movie scene, vibrant cinematic lighting, ultra detailed, no text, no watermark: {prompt}"
    if settings.gemini_api_key:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.gemini_api_key)
            res = client.models.generate_content(
                model="gemini-2.5-flash-image",
                contents=full_prompt,
                config=types.GenerateContentConfig(response_modalities=["IMAGE"]),
            )
            for part in res.candidates[0].content.parts:
                if part.inline_data and part.inline_data.data:
                    out_png.write_bytes(part.inline_data.data)
                    return True
        except Exception as exc:
            logger.debug("Gemini image generation unavailable (%s); using Pollinations 3D CGI.", exc)

    from urllib.parse import quote

    url = (
        f"https://image.pollinations.ai/prompt/{quote(full_prompt)}"
        f"?width={spec.width}&height={spec.height}&nologo=true&seed={abs(hash(prompt)) % 100000}"
    )
    for attempt in range(3):
        try:
            if attempt > 0:
                time.sleep(2.5 * attempt)
            resp = requests.get(url, timeout=45)
            if resp.status_code == 200 and len(resp.content) > 10_000:
                out_png.write_bytes(resp.content)
                tmp = Image.open(out_png).convert("RGB")
                w, h = tmp.size
                tmp.crop((0, 0, w, int(h * 0.93))).resize((spec.width, spec.height)).save(out_png)
                return True
        except Exception as exc:
            logger.debug("Pollinations attempt %d failed (%s)", attempt + 1, exc)
    return False


def _create_fallback_clip(prompt: str, spec: FormatSpec, out_path: Path, duration: float, color_hex: str, settings: Settings | None = None, headline: str = "") -> None:
    """Create a copyright-free 3D-style scene clip (3D CGI art or layered 3D-shaded backdrop) with @RAN_N_VLOGS badge."""
    frame_img = out_path.with_suffix(".png")
    used_3d = bool(settings and _generate_3d_scene_image(prompt, spec, settings, frame_img))

    # Guarantee zero blank gradient frames if at least one 3D CGI image was generated
    existing_3d = sorted(out_path.parent.glob("clip_*.png"), key=lambda p: p.stat().st_size, reverse=True)
    if not used_3d and existing_3d and existing_3d[0].stat().st_size > 100_000:
        img = Image.open(existing_3d[0]).convert("RGB").resize((spec.width, spec.height))
        used_3d = True

    if used_3d:
        img = img if "img" in locals() else Image.open(frame_img).convert("RGB").resize((spec.width, spec.height))
    else:
        base_hex = color_hex.replace("0x", "")
        r, g, b = int(base_hex[0:2], 16), int(base_hex[2:4], 16), int(base_hex[4:6], 16)
        img = Image.new("RGB", (spec.width, spec.height), color=(r, g, b))
        draw_bg = ImageDraw.Draw(img)
        # 3D-style radial spotlight & layered depth orbs (no raw text dump)
        for step in range(8, 0, -1):
            frac = step / 8.0
            rx = int(spec.width * 0.48 * frac)
            ry = int(spec.height * 0.34 * frac)
            cx, cy = spec.width // 2, int(spec.height * 0.46)
            cr = min(r + int(75 * (1 - frac)), 255)
            cg = min(g + int(65 * (1 - frac)), 255)
            cb = min(b + int(110 * (1 - frac)), 255)
            draw_bg.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(cr, cg, cb))

    draw = ImageDraw.Draw(img)
    try:
        hook_font = ImageFont.truetype("arialbd.ttf", 46 if spec.aspect_ratio == "9:16" else 50)
        badge_font = ImageFont.truetype("arialbd.ttf", 28)
    except Exception:
        hook_font = ImageFont.load_default()
        badge_font = ImageFont.load_default()

    if headline:
        hy1, hy2 = int(spec.height * 0.05), int(spec.height * 0.13)
        draw.rounded_rectangle(
            [int(spec.width * 0.08), hy1, int(spec.width * 0.92), hy2],
            radius=20,
            fill=(250, 204, 21),
            outline=(15, 23, 42),
            width=4,
        )
        draw.text((spec.width // 2, (hy1 + hy2) // 2), headline[:34], fill=(15, 23, 42), font=hook_font, anchor="mm")

    bx1, by1 = int(spec.width * 0.30), int(spec.height * 0.77)
    bx2, by2 = int(spec.width * 0.70), int(spec.height * 0.815)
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

    audio_path, srt_path, audio_duration = _generate_voice_and_subtitles(
        plan, spec, work_dir, settings.tts_voice, minimax_api_key=settings.minimax_api_key
    )
    # Match video duration tightly to spoken audio so subtitles never drift ahead of voice
    target_duration = max(min(audio_duration, float(spec.max_seconds)), 8.0)

    thumb_path = work_dir / "thumbnail.jpg"
    _create_thumbnail(plan, spec, thumb_path)

    # Primary: Claude Code-to-Video renderer (GPU-accelerated on Google Colab)
    from src.claude_renderer import render_with_claude

    claude_video = render_with_claude(plan, audio_path, target_duration, settings, work_dir)
    if claude_video and claude_video.exists():
        return BuiltAssets(
            video_path=claude_video,
            subtitle_path=srt_path,
            thumbnail_path=thumb_path,
            duration_seconds=target_duration,
        )

    # Generate scene clips
    palette = ["0x0f172a", "0x1e1b4b", "0x172554", "0x31102f", "0x064e3b"]
    clip_paths: List[Path] = []
    per_clip = max(target_duration / max(len(plan.visual_prompts), 1), 4.0)

    for idx, prompt in enumerate(plan.visual_prompts):
        if idx > 0:
            time.sleep(5.0)  # Pollinations free tier needs ~5s spacing to avoid 429 rate limits
        clip_path = work_dir / f"clip_{idx:02d}.mp4"
        if not _generate_hailuo_clip(prompt, spec, settings, clip_path) and not _generate_muse_clip(prompt, spec, settings, clip_path):
            _create_fallback_clip(
                prompt,
                spec,
                clip_path,
                per_clip,
                palette[idx % len(palette)],
                settings=settings,
                headline=plan.thumbnail_headline,
            )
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
    # Render clean 3D video + Hindi voiceover + subtle copyright-free ambient pad (no burned-in text boxes over characters)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            raw_video.name,
            "-i",
            audio_path.name,
            "-f",
            "lavfi",
            "-i",
            f"sine=frequency=174:duration={target_duration:.2f},volume=0.018",
            "-filter_complex",
            "[1:a][2:a]amix=inputs=2:duration=first:dropout_transition=2[aout]",
            "-map",
            "0:v",
            "-map",
            "[aout]",
            "-c:v",
            "copy",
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
