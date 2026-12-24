from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import List

import feedparser
import requests

logger = logging.getLogger(__name__)

FALLBACK_TOPICS = [
    "AI Breakthroughs Transforming Everyday Life in 2026",
    "Top Hidden Smartphone Features You Should Enable Today",
    "Space Exploration: New Discoveries Beyond Our Solar System",
    "How Quantum Computing Will Change Cybersecurity Forever",
    "The Science Behind Viral Productivity Habits",
    "Electric Vehicles vs Hydrogen: The Future of Clean Transport",
    "5 Ancient Mysteries Modern Science Finally Explained",
    "How Creators Are Building Automated Media Empires with AI",
    "Deep Ocean Discoveries That Shocked Marine Biologists",
    "The Next Big Leap in Robotics and Humanoid Assistants",
]


def _load_recent_topics(history_file: Path, limit: int = 50) -> set[str]:
    if not history_file.exists():
        return set()
    try:
        data = json.loads(history_file.read_text(encoding="utf-8"))
        return {item.get("topic", "").lower() for item in data[-limit:]}
    except Exception:
        return set()


def record_topic(history_file: Path, topic: str, platform: str) -> None:
    history_file.parent.mkdir(parents=True, exist_ok=True)
    items = []
    if history_file.exists():
        try:
            items = json.loads(history_file.read_text(encoding="utf-8"))
        except Exception:
            items = []
    items.append({"topic": topic, "platform": platform})
    history_file.write_text(json.dumps(items[-200:], indent=2), encoding="utf-8")


def fetch_trending_topics(count: int = 12, history_file: Path | None = None, geos: tuple[str, ...] = ("IN", "US")) -> List[str]:
    """Fetch trending topics from Google Trends RSS, deduplicated against recent history."""
    recent = _load_recent_topics(history_file) if history_file else set()
    candidates: List[str] = []

    for geo in geos:
        url = f"https://trends.google.com/trending/rss?geo={geo}"
        try:
            resp = requests.get(url, timeout=10, headers={"User-Agent": "Mozilla/5.0"})
            resp.raise_for_status()
            feed = feedparser.parse(resp.text)
            for entry in feed.entries:
                title = (entry.get("title") or "").strip()
                if title and title.lower() not in recent and title not in candidates:
                    candidates.append(title)
        except Exception as exc:
            logger.warning("Could not fetch Google Trends RSS for geo=%s: %s", geo, exc)

    for fallback in FALLBACK_TOPICS:
        if len(candidates) >= count:
            break
        if fallback.lower() not in recent and fallback not in candidates:
            candidates.append(fallback)

    # If still short (e.g. history exhausted), cycle fallback topics
    idx = 0
    while len(candidates) < count:
        candidates.append(FALLBACK_TOPICS[idx % len(FALLBACK_TOPICS)])
        idx += 1

    return candidates[:count]
