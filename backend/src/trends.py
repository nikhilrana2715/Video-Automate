from __future__ import annotations

import json
import logging
from datetime import datetime
from pathlib import Path
from typing import List

import feedparser
import requests

logger = logging.getLogger(__name__)

AUTOMATION_JOURNEY_DEC_25_31 = {
    "2026-12-25": "Automation Journey Day 1: How We Automated YouTube, WhatsApp & Facebook from Zero",
    "2026-12-26": "Automation Journey Day 2: How AI Writes Hindi Scripts & 3D Videos Automatically",
    "2026-12-27": "Automation Journey Day 3: How We Connected Cloud Cron at 7:30 AM (PC Off Automation)",
    "2026-12-28": "Automation Journey Day 4: Automating WhatsApp Alerts & Mobile App Control",
    "2026-12-29": "Automation Journey Day 5: Automating YouTube Shorts & Long Videos Without Editing",
    "2026-12-30": "Automation Journey Day 6: Automating Facebook Reels & Multi-Platform Publishing",
    "2026-12-31": "Automation Journey Day 7: Full 24/7 AI Media Empire Review & 2027 Roadmap",
}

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


PLATFORM_TOPIC_POOLS = {
    "youtube": [
        "Top 5 AI Tools Changing Daily Life in 2026",
        "Motivational Story: How One Habit Can Transform Your Entire Year",
        "Funny AI & Tech Fails That Will Make You Laugh Out Loud",
        "Space Discoveries Beyond Our Solar System Explained",
        "How Quantum Computers Will Change Internet Security",
        "Funny Daily Life Moments Every Indian Relates To",
        "Powerful Morning Motivation for Creators and Hustlers",
        "Future of Humanoid Robots in Everyday Homes",
        "Ancient Engineering Mysteries Science Just Solved",
    ],
    "kick": [
        "Unsolved Deep Ocean Mysteries That Shocked Scientists",
        "How Pro Gamers & Streamers Optimize 24/7 Setup",
        "The Untold Story Behind Viral Internet Legends",
        "5-Min Deep Dive: Future of Virtual Reality & Gaming",
        "Hidden History Secrets That Changed the Modern World",
    ],
    "instagram": [
        "3 Hidden Smartphone Settings That Double Your Speed",
        "Daily Productivity Habits of Top Creators",
        "Mind-Blowing Psychology Facts About Human Focus",
    ],
}


def fetch_topic_for_platform(platform: str, history_file: Path | None = None, used_in_run: set[str] | None = None) -> str:
    """Return a unique topic tailored specifically to the given platform."""
    today_key = datetime.now().strftime("%Y-%m-%d")
    recent = _load_recent_topics(history_file) if history_file else set()
    used = used_in_run if used_in_run is not None else set()

    if platform == "facebook" and today_key in AUTOMATION_JOURNEY_DEC_25_31:
        candidate = AUTOMATION_JOURNEY_DEC_25_31[today_key]
        if candidate.lower() not in used:
            used.add(candidate.lower())
            return candidate
        for t in AUTOMATION_JOURNEY_DEC_25_31.values():
            if t.lower() not in used:
                used.add(t.lower())
                return t

    pool = PLATFORM_TOPIC_POOLS.get(platform, FALLBACK_TOPICS)
    for t in pool:
        if t.lower() not in recent and t.lower() not in used:
            used.add(t.lower())
            return t
    for t in pool:
        if t.lower() not in used:
            used.add(t.lower())
            return t
    return pool[0]


def fetch_trending_topics(count: int = 12, history_file: Path | None = None, geos: tuple[str, ...] = ("IN", "US")) -> List[str]:
    """Fetch trending topics from Google Trends RSS, prioritizing the Dec 25-31 Automation Journey series."""
    today_key = datetime.now().strftime("%Y-%m-%d")
    recent = _load_recent_topics(history_file) if history_file else set()
    candidates: List[str] = []

    if today_key in AUTOMATION_JOURNEY_DEC_25_31:
        journey_topic = AUTOMATION_JOURNEY_DEC_25_31[today_key]
        candidates.append(journey_topic)
        for day_topic in AUTOMATION_JOURNEY_DEC_25_31.values():
            if day_topic not in candidates:
                candidates.append(day_topic)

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
