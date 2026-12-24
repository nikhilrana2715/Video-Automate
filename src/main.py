from __future__ import annotations

import argparse
import logging
from datetime import datetime
from pathlib import Path
from typing import List, Tuple

from src.config import Settings, get_settings
from src.metadata import TargetFormat, generate_video_plan
from src.publishers import publish_facebook_reel, publish_kick_rtmp, publish_youtube
from src.trends import fetch_trending_topics, record_topic
from src.video_builder import build_video_assets


def _setup_logging(logs_dir: Path) -> None:
    logs_dir.mkdir(parents=True, exist_ok=True)
    log_file = logs_dir / f"run_{datetime.now().strftime('%Y-%m-%d')}.log"
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        handlers=[
            logging.FileHandler(log_file, encoding="utf-8"),
            logging.StreamHandler(),
        ],
    )


def build_daily_jobs(
    settings: Settings,
    single_test: bool = False,
    platforms: set[str] | None = None,
) -> List[Tuple[str, TargetFormat]]:
    if single_test:
        jobs: List[Tuple[str, TargetFormat]] = [
            ("facebook", "facebook_short"),
            ("youtube", "youtube_short"),
            ("youtube", "youtube_long"),
            ("kick", "kick_video"),
        ]
    else:
        jobs = []
        for _ in range(settings.quotas.facebook_shorts):
            jobs.append(("facebook", "facebook_short"))
        for _ in range(settings.quotas.youtube_shorts):
            jobs.append(("youtube", "youtube_short"))
        for _ in range(settings.quotas.youtube_long):
            jobs.append(("youtube", "youtube_long"))
        for _ in range(settings.quotas.kick_videos):
            jobs.append(("kick", "kick_video"))

    if platforms:
        jobs = [j for j in jobs if j[0] in platforms]
    return jobs


def run_pipeline(
    dry_run_override: bool | None = None,
    single_test: bool = False,
    platforms: set[str] | None = None,
) -> None:
    settings = get_settings()
    if dry_run_override is not None:
        settings.dry_run = dry_run_override

    _setup_logging(settings.logs_dir)
    logger = logging.getLogger("pipeline")

    jobs = build_daily_jobs(settings, single_test=single_test, platforms=platforms)
    history_file = settings.logs_dir / "history.json"
    topics = fetch_trending_topics(count=len(jobs), history_file=history_file)

    run_dir = settings.output_dir / datetime.now().strftime("%Y-%m-%d_%H%M%S")
    run_dir.mkdir(parents=True, exist_ok=True)

    logger.info("Starting pipeline (dry_run=%s, jobs=%d)", settings.dry_run, len(jobs))

    for idx, ((platform, fmt), topic) in enumerate(zip(jobs, topics), start=1):
        job_dir = run_dir / f"{idx:02d}_{platform}_{fmt}"
        logger.info("[%d/%d] Processing %s (%s) — Topic: %s", idx, len(jobs), platform, fmt, topic)
        try:
            plan = generate_video_plan(topic, fmt, gemini_api_key=settings.gemini_api_key)
            assets = build_video_assets(plan, settings, job_dir)

            if platform == "facebook":
                publish_facebook_reel(plan, assets, settings)
            elif platform == "youtube":
                publish_youtube(plan, assets, settings)
            elif platform == "kick":
                publish_kick_rtmp(plan, assets, settings)

            record_topic(history_file, topic, platform)
        except Exception as exc:
            logger.exception("Job %d (%s/%s) failed: %s", idx, platform, fmt, exc)


def main() -> None:
    parser = argparse.ArgumentParser(description="Automated AI Video Generation & Multi-Platform Publisher")
    parser.add_argument("--dry-run", action="store_true", help="Generate videos & metadata without uploading")
    parser.add_argument("--live", action="store_true", help="Force live publishing (overrides DRY_RUN)")
    parser.add_argument("--test-one-each", action="store_true", help="Run 1 video per format instead of full daily quota")
    parser.add_argument(
        "--platforms",
        type=str,
        default="",
        help="Comma-separated platforms to run (e.g. youtube,kick). Defaults to all.",
    )
    args = parser.parse_args()

    dry_override = True if args.dry_run else (False if args.live else None)
    platforms = {p.strip().lower() for p in args.platforms.split(",") if p.strip()} or None
    run_pipeline(dry_run_override=dry_override, single_test=args.test_one_each, platforms=platforms)


if __name__ == "__main__":
    main()
