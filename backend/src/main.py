from __future__ import annotations

import argparse
import json
import logging
from datetime import datetime
from pathlib import Path
from typing import List, Tuple

from src.config import Settings, get_settings
from src.metadata import TargetFormat, generate_video_plan
from src.publishers import publish_facebook_reel, publish_kick_rtmp, publish_youtube
from src.trends import fetch_topic_for_platform, record_topic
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


def _record_recent_video(root_dir: Path, platform: str, fmt: str, title: str, topic: str, result_id: str, dry_run: bool) -> None:
    if dry_run:
        return
    manifest = root_dir / "data" / "recent_videos.json"
    manifest.parent.mkdir(parents=True, exist_ok=True)
    items = []
    if manifest.exists():
        try:
            items = json.loads(manifest.read_text(encoding="utf-8"))
        except Exception:
            items = []
    url = result_id
    if platform == "youtube" and not result_id.startswith("http"):
        url = f"https://youtube.com/shorts/{result_id}" if fmt == "youtube_short" else f"https://www.youtube.com/watch?v={result_id}"
    elif platform == "kick":
        url = "https://kick.com/ran-n-vlogs/videos"
    elif platform == "facebook":
        url = f"https://www.facebook.com/61584250497585"

    items.insert(0, {
        "platform": platform,
        "format": fmt,
        "title": title,
        "topic": topic,
        "url": url,
        "status": "uploaded",
        "timestamp": datetime.now().isoformat(timespec="seconds"),
    })
    manifest.write_text(json.dumps(items[:60], indent=2), encoding="utf-8")


def _disabled_platforms(root_dir: Path) -> set[str]:
    cfg_path = root_dir / "config" / "platform_targets.json"
    if not cfg_path.exists():
        return set()
    try:
        data = json.loads(cfg_path.read_text(encoding="utf-8"))
        return {k for k, v in data.items() if v.get("automation_enabled") is False}
    except Exception:
        return set()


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
    disabled = _disabled_platforms(settings.root_dir)
    if disabled:
        jobs = [j for j in jobs if j[0] not in disabled]
        logger.info("Paused platforms skipped: %s", sorted(disabled))
    history_file = settings.logs_dir / "history.json"
    used_in_run: set[str] = set()

    run_dir = settings.output_dir / datetime.now().strftime("%Y-%m-%d_%H%M%S")
    run_dir.mkdir(parents=True, exist_ok=True)

    logger.info("Starting pipeline (dry_run=%s, jobs=%d)", settings.dry_run, len(jobs))

    for idx, (platform, fmt) in enumerate(jobs, start=1):
        topic = fetch_topic_for_platform(platform, history_file=history_file, used_in_run=used_in_run)
        job_dir = run_dir / f"{idx:02d}_{platform}_{fmt}"
        logger.info("[%d/%d] Processing %s (%s) — Topic: %s", idx, len(jobs), platform, fmt, topic)
        try:
            if platform == "facebook" and not settings.dry_run and not settings.facebook_page_access_token:
                logger.warning("Skipping live Facebook upload: FACEBOOK_PAGE_ACCESS_TOKEN not configured yet.")
                continue

            plan = generate_video_plan(topic, fmt, gemini_api_key=settings.gemini_api_key)
            assets = build_video_assets(plan, settings, job_dir)

            if platform == "facebook":
                res_id = publish_facebook_reel(plan, assets, settings)
            elif platform == "youtube":
                res_id = publish_youtube(plan, assets, settings)
            elif platform == "kick":
                res_id = publish_kick_rtmp(plan, assets, settings)
            else:
                res_id = ""

            _record_recent_video(settings.root_dir, platform, fmt, plan.title, topic, res_id, settings.dry_run)
            _mark_platform_ran_today(settings.root_dir, platform, settings.dry_run)
            record_topic(history_file, topic, platform)
        except Exception as exc:
            logger.exception("Job %d (%s/%s) failed: %s", idx, platform, fmt, exc)


def _platforms_due_now(root_dir: Path) -> set[str]:
    """Return verified platforms whose schedule_time (IST) has passed today and haven't run today yet."""
    from datetime import timedelta, timezone

    ist = timezone(timedelta(hours=5, minutes=30))
    now_ist = datetime.now(ist)
    today_str = now_ist.strftime("%Y-%m-%d")

    cfg_path = root_dir / "config" / "platform_targets.json"
    last_path = root_dir / "data" / "last_run_dates.json"
    if not cfg_path.exists():
        return set()
    try:
        data = json.loads(cfg_path.read_text(encoding="utf-8"))
    except Exception:
        return set()

    last_dates: dict[str, str] = {}
    if last_path.exists():
        try:
            last_dates = json.loads(last_path.read_text(encoding="utf-8"))
        except Exception:
            last_dates = {}

    due: set[str] = set()
    now_mins = now_ist.hour * 60 + now_ist.minute
    for plat, info in data.items():
        if not info.get("verified") or not info.get("identifier"):
            continue
        if info.get("automation_enabled") is False:
            continue
        if last_dates.get(plat) == today_str:
            continue
        t_str = info.get("schedule_time", "07:30")
        try:
            hh, mm = map(int, t_str.split(":"))
            sched_mins = hh * 60 + mm
            if now_mins >= sched_mins:
                due.add(plat)
        except Exception:
            continue
    return due


def _mark_platform_ran_today(root_dir: Path, platform: str, dry_run: bool) -> None:
    if dry_run:
        return
    from datetime import timedelta, timezone

    ist = timezone(timedelta(hours=5, minutes=30))
    today_str = datetime.now(ist).strftime("%Y-%m-%d")
    last_path = root_dir / "data" / "last_run_dates.json"
    last_path.parent.mkdir(parents=True, exist_ok=True)
    last_dates: dict[str, str] = {}
    if last_path.exists():
        try:
            last_dates = json.loads(last_path.read_text(encoding="utf-8"))
        except Exception:
            last_dates = {}
    last_dates[platform] = today_str
    last_path.write_text(json.dumps(last_dates, indent=2), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Automated AI Video Generation & Multi-Platform Publisher")
    parser.add_argument("--dry-run", action="store_true", help="Generate videos & metadata without uploading")
    parser.add_argument("--live", action="store_true", help="Force live publishing (overrides DRY_RUN)")
    parser.add_argument("--test-one-each", action="store_true", help="Run 1 video per format instead of full daily quota")
    parser.add_argument("--check-schedule", action="store_true", help="Only run platforms whose schedule_time (IST) matches now")
    parser.add_argument(
        "--platforms",
        type=str,
        default="",
        help="Comma-separated platforms to run (e.g. youtube,kick). Defaults to all.",
    )
    args = parser.parse_args()

    dry_override = True if args.dry_run else (False if args.live else None)
    platforms = {p.strip().lower() for p in args.platforms.split(",") if p.strip()} or None
    if args.check_schedule and not platforms:
        due = _platforms_due_now(get_settings().root_dir)
        if not due:
            print("No platforms scheduled for this time window.")
            return
        platforms = due
    run_pipeline(dry_run_override=dry_override, single_test=args.test_one_each, platforms=platforms)


if __name__ == "__main__":
    main()
