from __future__ import annotations

import logging
import subprocess
from pathlib import Path

import requests

from src.config import Settings
from src.metadata import VideoPlan
from src.video_builder import BuiltAssets

logger = logging.getLogger(__name__)

YOUTUBE_SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.force-ssl",
]


def _sanitize_handle(handle: str) -> str:
    return "".join(ch if ch.isalnum() else "_" for ch in handle.lower().lstrip("@")).strip("_") or "default"


def _get_youtube_service(settings: Settings, target_handle: str = ""):
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from google_auth_oauthlib.flow import InstalledAppFlow
    from googleapiclient.discovery import build

    safe = _sanitize_handle(target_handle) if target_handle else ""
    per_channel_token = settings.credentials_dir / f"youtube_token_{safe}.json" if safe else None
    default_token = settings.root_dir / settings.youtube_token_file
    token_path = per_channel_token if (per_channel_token and per_channel_token.exists()) else default_token
    secrets_path = settings.root_dir / settings.youtube_client_secrets_file

    creds = None
    if token_path.exists():
        creds = Credentials.from_authorized_user_file(str(token_path), YOUTUBE_SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            if creds.client_secret:
                creds.refresh(Request())
            else:
                proxy_url = "https://autovideo-oauth-proxy.mrs-stock.workers.dev/google/refresh"
                r = requests.post(proxy_url, json={"refresh_token": creds.refresh_token}, timeout=30)
                r.raise_for_status()
                refreshed = r.json()
                if "access_token" not in refreshed:
                    raise RuntimeError(f"OAuth proxy refresh failed: {refreshed}")
                creds.token = refreshed["access_token"]
        else:
            if not secrets_path.exists():
                raise FileNotFoundError(f"YouTube client secrets not found at {secrets_path}")
            flow = InstalledAppFlow.from_client_secrets_file(str(secrets_path), YOUTUBE_SCOPES)
            creds = flow.run_local_server(port=0)
            if per_channel_token:
                token_path = per_channel_token
        token_path.parent.mkdir(parents=True, exist_ok=True)
        token_path.write_text(creds.to_json(), encoding="utf-8")

    return build("youtube", "v3", credentials=creds)


def _load_platform_target(root_dir: Path, platform: str, default_id: str) -> str:
    import json

    cfg = root_dir / "config" / "platform_targets.json"
    if cfg.exists():
        try:
            data = json.loads(cfg.read_text(encoding="utf-8"))
            val = (data.get(platform) or {}).get("identifier", "").strip()
            if val:
                return val
        except Exception:
            pass
    return default_id


def publish_youtube(plan: VideoPlan, assets: BuiltAssets, settings: Settings) -> str:
    if settings.dry_run:
        logger.info(
            "[DRY RUN] Would upload to YouTube (%s): title='%s', file='%s', thumb='%s'",
            settings.youtube_channel_handle,
            plan.title,
            assets.video_path,
            assets.thumbnail_path,
        )
        return "dry-run-youtube-id"

    from googleapiclient.http import MediaFileUpload

    target_handle = _load_platform_target(settings.root_dir, "youtube", settings.youtube_channel_handle).lower()
    youtube = _get_youtube_service(settings, target_handle=target_handle)
    ch_res = youtube.channels().list(part="snippet", mine=True).execute()
    channels = ch_res.get("items", [])
    if channels:
        actual_id = channels[0]["id"]
        actual_title = channels[0]["snippet"].get("title", "")
        actual_handle = (channels[0]["snippet"].get("customUrl") or "").lower()
        logger.info("YouTube OAuth authorized channel: '%s' (%s / %s), target: %s", actual_title, actual_handle, actual_id, target_handle)
        if target_handle.startswith("@") and actual_handle and actual_handle != target_handle:
            raise RuntimeError(
                f"Target is {target_handle}, but active OAuth token belongs to '{actual_title}' ({actual_handle}). "
                f"Authorize {target_handle} via `python -m src.publishers --auth {target_handle}` and save its token."
            )
    is_short = plan.target_format == "youtube_short"
    title = plan.title if not is_short or "#Shorts" in plan.title else f"{plan.title[:88]} #Shorts"
    description = f"{plan.description}\n\n{' '.join(plan.hashtags)}"

    body = {
        "snippet": {
            "title": title[:100],
            "description": description[:4900],
            "tags": plan.tags[:15],
            "categoryId": "22",
        },
        "status": {
            "privacyStatus": settings.youtube_privacy_status,
            "selfDeclaredMadeForKids": False,
        },
    }

    media = MediaFileUpload(str(assets.video_path), chunksize=-1, resumable=True, mimetype="video/mp4")
    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)
    response = request.execute()
    video_id = response["id"]
    logger.info("Uploaded YouTube video %s (%s)", video_id, title)

    try:
        thumb_media = MediaFileUpload(str(assets.thumbnail_path), mimetype="image/jpeg")
        youtube.thumbnails().set(videoId=video_id, media_body=thumb_media).execute()
    except Exception as exc:
        logger.warning("Could not set YouTube thumbnail for %s: %s", video_id, exc)

    return video_id


def publish_facebook_reel(plan: VideoPlan, assets: BuiltAssets, settings: Settings) -> str:
    if settings.dry_run:
        logger.info(
            "[DRY RUN] Would upload Facebook Reel to Page ID %s: title='%s', file='%s'",
            settings.facebook_page_id,
            plan.title,
            assets.video_path,
        )
        return "dry-run-facebook-id"

    if not settings.facebook_page_access_token:
        raise ValueError("FACEBOOK_PAGE_ACCESS_TOKEN is missing in .env")

    target_page_id = _load_platform_target(settings.root_dir, "facebook", settings.facebook_page_id)
    base = f"https://graph.facebook.com/{settings.facebook_graph_version}/{target_page_id}/video_reels"
    # Step 1: Initialize upload session
    init_res = requests.post(
        base,
        data={"upload_phase": "start", "access_token": settings.facebook_page_access_token},
        timeout=30,
    )
    init_res.raise_for_status()
    init_data = init_res.json()
    video_id = init_data["video_id"]
    upload_url = init_data["upload_url"]

    # Step 2: Upload video bytes
    file_size = assets.video_path.stat().st_size
    with assets.video_path.open("rb") as fh:
        up_res = requests.post(
            upload_url,
            headers={
                "Authorization": f"OAuth {settings.facebook_page_access_token}",
                "offset": "0",
                "file_size": str(file_size),
            },
            data=fh.read(),
            timeout=300,
        )
        up_res.raise_for_status()

    # Step 3: Finish and publish
    caption = f"{plan.title}\n\n{plan.description}\n\n{' '.join(plan.hashtags)}"
    fin_res = requests.post(
        base,
        data={
            "upload_phase": "finish",
            "video_id": video_id,
            "video_state": "PUBLISHED",
            "description": caption[:2200],
            "access_token": settings.facebook_page_access_token,
        },
        timeout=30,
    )
    fin_res.raise_for_status()
    logger.info("Published Facebook Reel %s", video_id)
    return str(video_id)


def publish_kick_rtmp(plan: VideoPlan, assets: BuiltAssets, settings: Settings) -> str:
    if settings.dry_run:
        logger.info(
            "[DRY RUN] Would stream 5-min video to Kick RTMP (%s): title='%s', file='%s'",
            settings.kick_rtmp_url,
            plan.title,
            assets.video_path,
        )
        return "dry-run-kick-vod"

    if not settings.kick_stream_key:
        raise ValueError("KICK_STREAM_KEY is missing in .env")

    rtmp_target = f"{settings.kick_rtmp_url.rstrip('/')}/{settings.kick_stream_key}"
    cmd = [
        "ffmpeg",
        "-re",
        "-i",
        str(assets.video_path),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-b:v",
        "4500k",
        "-maxrate",
        "4500k",
        "-bufsize",
        "9000k",
        "-pix_fmt",
        "yuv420p",
        "-g",
        "60",
        "-c:a",
        "aac",
        "-b:a",
        "160k",
        "-f",
        "flv",
        rtmp_target,
    ]
    subprocess.run(cmd, check=True)
    logger.info("Finished Kick RTMP stream for '%s'", plan.title)
    return "kick-streamed-vod"


def exchange_youtube_code(code_or_url: str, target_handle: str, settings: Settings) -> str:
    """Exchange a pasted Google OAuth code or localhost redirect URL for a refreshable YouTube token."""
    from urllib.parse import parse_qs, urlparse
    from google_auth_oauthlib.flow import InstalledAppFlow

    code = code_or_url.strip()
    if code.startswith("http"):
        qs = parse_qs(urlparse(code).query)
        code = (qs.get("code") or [""])[0]
    if not code:
        raise ValueError("No authorization code found in pasted input.")

    secrets_path = settings.root_dir / settings.youtube_client_secrets_file
    flow = InstalledAppFlow.from_client_secrets_file(str(secrets_path), YOUTUBE_SCOPES, redirect_uri="http://localhost")
    flow.fetch_token(code=code)
    creds = flow.credentials

    safe = _sanitize_handle(target_handle)
    token_path = settings.credentials_dir / f"youtube_token_{safe}.json"
    token_path.parent.mkdir(parents=True, exist_ok=True)
    token_path.write_text(creds.to_json(), encoding="utf-8")

    # Also update default token_file so cloud runs pick it up immediately
    default_path = settings.root_dir / settings.youtube_token_file
    default_path.write_text(creds.to_json(), encoding="utf-8")
    return str(token_path)


def publish_instagram_reel(video_url: str, caption: str, ig_account_id: str, access_token: str) -> dict:
    """Phase 2: Official Instagram Graph API Reels publishing (requires public video_url)."""
    import requests

    create_res = requests.post(
        f"https://graph.facebook.com/v21.0/{ig_account_id}/media",
        data={
            "media_type": "REELS",
            "video_url": video_url,
            "caption": caption,
            "access_token": access_token,
        },
        timeout=60,
    ).json()
    creation_id = create_res.get("id")
    if not creation_id:
        raise RuntimeError(f"Instagram media container failed: {create_res}")

    pub_res = requests.post(
        f"https://graph.facebook.com/v21.0/{ig_account_id}/media_publish",
        data={"creation_id": creation_id, "access_token": access_token},
        timeout=60,
    ).json()
    return pub_res


def publish_threads_video(video_url: str, text: str, threads_user_id: str, access_token: str) -> dict:
    """Phase 3: Official Meta Threads API video publishing."""
    import requests

    create_res = requests.post(
        f"https://graph.threads.net/v1.0/{threads_user_id}/threads",
        data={
            "media_type": "VIDEO",
            "video_url": video_url,
            "text": text,
            "access_token": access_token,
        },
        timeout=60,
    ).json()
    creation_id = create_res.get("id")
    if not creation_id:
        raise RuntimeError(f"Threads media container failed: {create_res}")

    pub_res = requests.post(
        f"https://graph.threads.net/v1.0/{threads_user_id}/threads_publish",
        data={"creation_id": creation_id, "access_token": access_token},
        timeout=60,
    ).json()
    return pub_res


def publish_x_post(text: str, access_token: str, media_id: str | None = None) -> dict:
    """Phase 3: Official X API v2 post creation."""
    import requests

    payload: dict = {"text": text}
    if media_id:
        payload["media"] = {"media_ids": [media_id]}
    res = requests.post(
        "https://api.twitter.com/2/tweets",
        headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
        json=payload,
        timeout=30,
    )
    if not res.ok:
        raise RuntimeError(f"X API v2 post failed ({res.status_code}): {res.text}")
    return res.json()


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Authorize any YouTube channel token")
    parser.add_argument("--auth", type=str, help="Target YouTube @handle to authorize (e.g. @ateetnama-yt)")
    parser.add_argument("--exchange-code", type=str, help="Google OAuth code or http://localhost/?code=... URL")
    args = parser.parse_args()
    s = get_settings()
    if args.exchange_code:
        saved = exchange_youtube_code(args.exchange_code, args.auth or "default", s)
        print("Saved token:", saved)
    elif args.auth:
        yt = _get_youtube_service(s, target_handle=args.auth)
        info = yt.channels().list(part="snippet", mine=True).execute()["items"][0]
        print("Authorized:", info["snippet"]["title"], info["snippet"].get("customUrl", ""), info["id"])
