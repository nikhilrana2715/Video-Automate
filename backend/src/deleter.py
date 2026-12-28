from __future__ import annotations

import argparse
import json
import logging
import re
from pathlib import Path

import requests

from src.config import Settings, get_settings
from src.publishers import _get_youtube_service

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("deleter")


def _extract_youtube_id(url_or_id: str) -> str:
    m = re.search(r"(?:shorts/|watch\?v=|youtu\.be/)([A-Za-z0-9_-]{6,})", url_or_id)
    return m.group(1) if m else url_or_id.strip()


def delete_from_platform(platform: str, url_or_id: str, settings: Settings) -> bool:
    """Delete an uploaded video from the target platform when supported by its API."""
    if platform == "youtube":
        video_id = _extract_youtube_id(url_or_id)
        if not video_id or video_id.startswith("dry-run"):
            logger.info("Skipping dry-run YouTube ID: %s", video_id)
            return True
        youtube = _get_youtube_service(settings)
        youtube.videos().delete(id=video_id).execute()
        logger.info("Deleted YouTube video %s", video_id)
        return True

    if platform == "facebook":
        vid = url_or_id.rstrip("/").split("/")[-1]
        if not settings.facebook_page_access_token or not vid.isdigit():
            logger.warning("Cannot delete Facebook video %s (missing token or numeric video ID).", vid)
            return False
        res = requests.delete(
            f"https://graph.facebook.com/{settings.facebook_graph_version}/{vid}",
            params={"access_token": settings.facebook_page_access_token},
            timeout=30,
        )
        res.raise_for_status()
        logger.info("Deleted Facebook video %s", vid)
        return True

    logger.warning("Platform '%s' does not provide a public API to delete VODs remotely.", platform)
    return False


def remove_from_history(root_dir: Path, url_or_id: str) -> None:
    manifest = root_dir / "data" / "recent_videos.json"
    if not manifest.exists():
        return
    try:
        items = json.loads(manifest.read_text(encoding="utf-8"))
        filtered = [item for item in items if item.get("url") != url_or_id]
        manifest.write_text(json.dumps(filtered, indent=2), encoding="utf-8")
    except Exception as exc:
        logger.warning("Could not update recent_videos.json: %s", exc)


def main() -> None:
    parser = argparse.ArgumentParser(description="Delete uploaded video from platform and History manifest")
    parser.add_argument("--platform", required=True)
    parser.add_argument("--url", required=True)
    args = parser.parse_args()

    settings = get_settings()
    delete_from_platform(args.platform.lower(), args.url, settings)
    remove_from_history(settings.root_dir, args.url)


if __name__ == "__main__":
    main()
