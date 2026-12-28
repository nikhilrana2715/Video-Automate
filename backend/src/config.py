from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv
from pydantic import BaseModel, Field

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(ROOT_DIR / ".env")


class PlatformQuota(BaseModel):
    facebook_shorts: int = Field(default_factory=lambda: int(os.getenv("FACEBOOK_DAILY_SHORTS", "3")))
    youtube_long: int = Field(default_factory=lambda: int(os.getenv("YOUTUBE_DAILY_LONG", "3")))
    youtube_shorts: int = Field(default_factory=lambda: int(os.getenv("YOUTUBE_DAILY_SHORTS", "3")))
    kick_videos: int = Field(default_factory=lambda: int(os.getenv("KICK_DAILY_VIDEOS", "3")))


class Settings(BaseModel):
    dry_run: bool = Field(default_factory=lambda: os.getenv("DRY_RUN", "true").lower() == "true")

    # Directories
    root_dir: Path = ROOT_DIR
    output_dir: Path = ROOT_DIR / "output"
    logs_dir: Path = ROOT_DIR / "logs"
    credentials_dir: Path = ROOT_DIR / "credentials"

    # AI & Video generation
    anthropic_api_key: str = Field(default_factory=lambda: os.getenv("ANTHROPIC_API_KEY", ""))
    claude_model: str = Field(default_factory=lambda: os.getenv("CLAUDE_MODEL", "claude-sonnet-4-20250514"))
    gemini_api_key: str = Field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    minimax_api_key: str = Field(default_factory=lambda: os.getenv("MINIMAX_API_KEY", ""))
    hailuo_model: str = Field(default_factory=lambda: os.getenv("HAILUO_MODEL", "MiniMax-Hailuo-02"))
    muse_api_key: str = Field(default_factory=lambda: os.getenv("MUSE_API_KEY", ""))
    muse_api_base_url: str = Field(default_factory=lambda: os.getenv("MUSE_API_BASE_URL", "https://api.mage.space/v1"))
    muse_model: str = Field(default_factory=lambda: os.getenv("MUSE_MODEL", "muse-video-2.0"))
    tts_voice: str = Field(default_factory=lambda: os.getenv("TTS_VOICE", "hi-IN-MadhurNeural"))

    # YouTube
    youtube_client_secrets_file: str = Field(
        default_factory=lambda: os.getenv("YOUTUBE_CLIENT_SECRETS_FILE", "credentials/youtube_client_secret.json")
    )
    youtube_token_file: str = Field(
        default_factory=lambda: os.getenv("YOUTUBE_TOKEN_FILE", "credentials/youtube_token.json")
    )
    youtube_channel_handle: str = Field(default_factory=lambda: os.getenv("YOUTUBE_CHANNEL_HANDLE", "@ran_n_vlogs"))
    youtube_privacy_status: str = Field(default_factory=lambda: os.getenv("YOUTUBE_PRIVACY_STATUS", "public"))

    # Facebook
    facebook_page_id: str = Field(default_factory=lambda: os.getenv("FACEBOOK_PAGE_ID", "61584250497585"))
    facebook_page_access_token: str = Field(default_factory=lambda: os.getenv("FACEBOOK_PAGE_ACCESS_TOKEN", ""))
    facebook_graph_version: str = Field(default_factory=lambda: os.getenv("FACEBOOK_GRAPH_VERSION", "v21.0"))

    # Kick
    kick_rtmp_url: str = Field(
        default_factory=lambda: os.getenv("KICK_RTMP_URL", "rtmps://fa723fc1b171.global-contribute.live-video.net/app/")
    )
    kick_stream_key: str = Field(default_factory=lambda: os.getenv("KICK_STREAM_KEY", ""))

    quotas: PlatformQuota = Field(default_factory=PlatformQuota)

    def ensure_dirs(self) -> None:
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        self.credentials_dir.mkdir(parents=True, exist_ok=True)


def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_dirs()
    return settings
