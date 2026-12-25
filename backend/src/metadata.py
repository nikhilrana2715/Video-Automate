from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from typing import List, Literal

from pydantic import BaseModel

logger = logging.getLogger(__name__)

TargetFormat = Literal["facebook_short", "youtube_short", "youtube_long", "kick_video"]


@dataclass(frozen=True)
class FormatSpec:
    name: TargetFormat
    aspect_ratio: str
    width: int
    height: int
    min_seconds: int
    max_seconds: int
    target_seconds: int
    scene_count: int


FORMAT_SPECS: dict[TargetFormat, FormatSpec] = {
    # Facebook Short (Reels): 1 to 1.5 minutes (60-90s), vertical 9:16
    "facebook_short": FormatSpec("facebook_short", "9:16", 1080, 1920, 60, 90, 75, 6),
    # YouTube Short: under 60s, vertical 9:16
    "youtube_short": FormatSpec("youtube_short", "9:16", 1080, 1920, 45, 58, 52, 5),
    # YouTube Long: 2 to 3 minutes (120-180s), widescreen 16:9
    "youtube_long": FormatSpec("youtube_long", "16:9", 1920, 1080, 120, 180, 150, 10),
    # Kick Video (streamed to VOD): ~5 minutes (300s), widescreen 16:9
    "kick_video": FormatSpec("kick_video", "16:9", 1920, 1080, 285, 315, 300, 15),
}


class VideoPlan(BaseModel):
    topic: str
    target_format: TargetFormat
    title: str
    description: str
    hashtags: List[str]
    tags: List[str]
    thumbnail_headline: str
    narration_script: str
    visual_prompts: List[str]


def _build_fallback_plan(topic: str, spec: FormatSpec) -> VideoPlan:
    target_words = int((spec.target_seconds / 60.0) * 145)
    base_paragraph = (
        f"Today we are diving into one of the biggest trending stories right now: {topic}. "
        f"Everywhere you look, people are talking about how {topic} is changing the conversation, "
        f"sparking debates, and opening up new possibilities. Let us break down what is actually happening, "
        f"why it matters right now, and what you need to watch out for next. "
        f"First, look at the momentum behind {topic}. Analysts and creators alike are noticing a massive "
        f"shift in how audiences respond to this trend. Whether you follow tech, culture, or daily news, "
        f"understanding the core drivers behind {topic} gives you a huge advantage. "
    )
    words = []
    while len(words) < target_words:
        words.extend(base_paragraph.split())
    narration = " ".join(words[:target_words]).rstrip(".,") + ". Thanks for watching, and subscribe for daily updates!"

    clean_tag = "".join(ch for ch in topic.title() if ch.isalnum())[:24] or "TrendingNow"
    hashtags = [f"#{clean_tag}", "#Trending", "#Viral", "#AI", "#DailyUpdate"]
    if "short" in spec.name:
        hashtags.append("#Shorts")

    visual_prompts = [
        f"Cinematic dynamic scene illustrating {topic}, vibrant lighting, ultra detailed, scene {i + 1}"
        for i in range(spec.scene_count)
    ]

    return VideoPlan(
        topic=topic,
        target_format=spec.name,
        title=f"{topic[:75]} | Must Watch Update",
        description=f"{topic}\n\nEverything you need to know about {topic} today.\n\n{' '.join(hashtags)}",
        hashtags=hashtags,
        tags=[topic, "trending", "ai video", "daily news", "ran_n_vlogs"],
        thumbnail_headline=topic[:28].upper(),
        narration_script=narration,
        visual_prompts=visual_prompts,
    )


def _load_platform_instruction(target_format: TargetFormat) -> str:
    from pathlib import Path
    platform = "facebook" if "facebook" in target_format else ("youtube" if "youtube" in target_format else "kick")
    cfg_path = Path(__file__).resolve().parent.parent / "config" / "platform_prompts.json"
    if not cfg_path.exists():
        return ""
    try:
        data = json.loads(cfg_path.read_text(encoding="utf-8"))
        return data.get(platform, {}).get("system_instruction", "")
    except Exception:
        return ""


def generate_video_plan(topic: str, target_format: TargetFormat, gemini_api_key: str = "") -> VideoPlan:
    """Generate script, title, description, hashtags, thumbnail headline, and scene prompts."""
    spec = FORMAT_SPECS[target_format]
    if not gemini_api_key:
        logger.info("GEMINI_API_KEY not set; using deterministic template for '%s' (%s)", topic, target_format)
        return _build_fallback_plan(topic, spec)

    custom_instruction = _load_platform_instruction(target_format)
    try:
        from google import genai

        client = genai.Client(api_key=gemini_api_key)
        target_words = int((spec.target_seconds / 60.0) * 145)
        prompt = f"""
Create a complete Hindi/Hinglish storytelling video production plan in valid JSON for this trending topic: "{topic}".
Target format: {spec.name} ({spec.aspect_ratio}, target duration {spec.target_seconds} seconds).
Creator custom instructions for this platform: {custom_instruction}
Reference style pillars (from user's 7 reference videos):
- Motivational & mindset punchlines, OR comedy/funny banter, OR latest technology & pop-culture updates, OR 2D/3D illustrated historical/mystery storytelling.
- Fast hook in the first 3 seconds, crisp 2D/3D CGI animated scenes, and natural pure Hindi narration.

CRITICAL LANGUAGE RULE for "narration_script":
- Write the ENTIRE spoken narration in 100% pure, natural spoken Hindi using Devanagari script ONLY (even English words/names must be written phonetically in Devanagari, e.g., "एआई", "टेक्नोलॉजी", "हॉकिन्स", "स्ट्रेंजर थिंग्स", "वीडियो") so the Hindi neural voice pronounces every single word smoothly and naturally with zero accent glitches.
- NEVER write Latin/English letters inside "narration_script", and NEVER use Bengali, Tamil, or Telugu.
- Do NOT include stage directions, markdown, or speaker labels.

Return ONLY a JSON object with these exact keys:
- "title": catchy Hinglish/English SEO title under 90 characters
- "description": engaging 2-3 paragraph Hinglish description with call to action and hashtags at the end
- "hashtags": list of 6 relevant hashtags starting with #
- "tags": list of 8-12 SEO keywords
- "thumbnail_headline": 3 to 5 punchy uppercase Hinglish words for the top hook banner (e.g. "2026 MEIN YEH KYA HUA?")
- "narration_script": natural spoken-word Hinglish script of approximately {target_words} words following the critical language rule above
- "visual_prompts": list of exactly {spec.scene_count} vivid 3D Pixar-style / 3D stylized CGI scene descriptions (no text overlays, copyright-free) matching the narration progression
"""
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config={"response_mime_type": "application/json"},
        )
        raw = json.loads(response.text)
        return VideoPlan(
            topic=topic,
            target_format=target_format,
            title=raw["title"][:95],
            description=raw["description"],
            hashtags=raw["hashtags"],
            tags=raw["tags"],
            thumbnail_headline=raw["thumbnail_headline"],
            narration_script=raw["narration_script"],
            visual_prompts=raw["visual_prompts"][: spec.scene_count],
        )
    except Exception as exc:
        logger.warning("Gemini metadata generation failed (%s); falling back to template.", exc)
        return _build_fallback_plan(topic, spec)
