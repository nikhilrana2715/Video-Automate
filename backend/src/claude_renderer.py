from __future__ import annotations

import logging
import re
import subprocess
import sys
from pathlib import Path

from src.config import Settings
from src.metadata import FORMAT_SPECS, VideoPlan

logger = logging.getLogger(__name__)


def _has_nvidia_gpu() -> bool:
    try:
        res = subprocess.run(["nvidia-smi"], capture_output=True, text=True, check=False)
        return res.returncode == 0
    except FileNotFoundError:
        return False


def _extract_python_code(text: str) -> str:
    match = re.search(r"```(?:python)?\s*\n(.*?)```", text, re.DOTALL)
    return match.group(1).strip() if match else text.strip()


def render_with_claude(
    plan: VideoPlan,
    audio_path: Path,
    duration_seconds: float,
    settings: Settings,
    work_dir: Path,
) -> Path | None:
    """Ask Claude to write a Python/PIL/FFmpeg animation script and render the video (GPU-accelerated on Colab)."""
    if not settings.anthropic_api_key:
        logger.info("ANTHROPIC_API_KEY not set; skipping Claude code-to-video renderer.")
        return None

    spec = FORMAT_SPECS[plan.target_format]
    use_gpu = _has_nvidia_gpu()
    video_codec = "h264_nvenc" if use_gpu else "libx264"
    output_mp4 = work_dir / f"{plan.target_format}_final.mp4"
    script_path = work_dir / "claude_render.py"

    prompt = f"""Write a complete, self-contained Python 3 script that renders a high-quality animated video to `{output_mp4.name}` using PIL (Pillow), numpy/math, and FFmpeg (via subprocess) with audio `{audio_path.name}`.

Requirements:
- Canvas size: {spec.width}x{spec.height} ({spec.aspect_ratio}), 30 fps, exact duration {duration_seconds:.2f} seconds.
- Topic: {plan.topic}
- Title hook banner at top: {plan.thumbnail_headline}
- Channel badge near bottom: @RAN_N_VLOGS
- Visual style: Smooth 2D/3D-style animated motion graphics (animated gradients, moving 3D-shaded geometric/parallax layers, glowing particles, smooth scene transitions across {spec.scene_count} visual chapters, dynamic progress bar). Do NOT draw raw English prompt text or big black subtitle boxes over the center.
- Pipe raw RGB frames directly into `ffmpeg` stdin (`-f rawvideo -pix_fmt rgb24 -s {spec.width}x{spec.height} -r 30 -i - -i {audio_path.name} -c:v {video_codec} -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -y {output_mp4.name}`).
- Use ONLY standard library + `PIL` (`Image`, `ImageDraw`, `ImageFont`) + `numpy` (optional) + `ffmpeg`.
- Return ONLY the Python code inside ```python ... ``` with no explanations.
"""

    try:
        import anthropic

        client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
        msg = client.messages.create(
            model=settings.claude_model,
            max_tokens=4096,
            messages=[{"role": "user", "content": prompt}],
        )
        raw_text = "".join(block.text for block in msg.content if hasattr(block, "text"))
        code = _extract_python_code(raw_text)
        if not code or "ffmpeg" not in code:
            logger.warning("Claude response did not contain a valid FFmpeg render script.")
            return None

        script_path.write_text(code, encoding="utf-8")
        logger.info("Executing Claude-generated render script (%s, gpu=%s)...", script_path.name, use_gpu)
        proc = subprocess.run(
            [sys.executable, script_path.name],
            cwd=work_dir,
            capture_output=True,
            text=True,
            timeout=300,
            check=False,
        )
        if proc.returncode == 0 and output_mp4.exists() and output_mp4.stat().st_size > 10_000:
            logger.info("Claude rendered video successfully: %s", output_mp4)
            return output_mp4
        logger.warning("Claude render script failed (rc=%s): %s", proc.returncode, proc.stderr[-400:])
    except Exception as exc:
        logger.warning("Claude code-to-video rendering failed (%s); falling back.", exc)
    return None
