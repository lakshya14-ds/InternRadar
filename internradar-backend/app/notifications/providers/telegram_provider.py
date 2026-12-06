"""Telegram notification provider."""

import logging
import re
from telegram import Bot
from telegram.error import TelegramError

from app.models.internship import InternshipInDB
from app.notifications.providers.base import NotificationProvider

logger = logging.getLogger(__name__)


def escape_markdown_v2(text: str) -> str:
    """Escapes characters that have special meaning in Telegram's MarkdownV2 format."""
    if not text:
        return ""
    # Special characters in MarkdownV2 that must be escaped
    escape_chars = r'_*[]()~`>#+-=|{}.!'
    return re.sub(r'([%s])' % re.escape(escape_chars), r'\\\1', text)


def escape_markdown_v2_url(text: str) -> str:
    """Escapes only the essential URL special characters inside MarkdownV2 link markup."""
    if not text:
        return ""
    return text.replace(")", "\\)").replace("\\", "\\\\")


class TelegramProvider(NotificationProvider):
    def __init__(self, bot_token: str | None) -> None:
        self.bot = Bot(token=bot_token) if bot_token else None

    async def send(self, chat_id: str, internship: InternshipInDB) -> None:
        if self.bot is None or not chat_id:
            logger.info("Telegram is not configured or no chat ID provided; skipping")
            return

        company = escape_markdown_v2(internship.company)
        title = escape_markdown_v2(internship.title)
        location = escape_markdown_v2(internship.location)
        remote_str = "Yes" if internship.remote else "No"
        
        # Format skills
        skills_list = internship.skills or []
        skills_str = " • ".join(skills_list) if skills_list else "None"
        skills_escaped = escape_markdown_v2(skills_str)

        # Posted date formatting
        posted = "Today"
        if internship.posted_at:
            # If posted_at is datetime or string
            if hasattr(internship.posted_at, "strftime"):
                posted = internship.posted_at.strftime("%Y-%m-%d")
            else:
                posted = str(internship.posted_at)
        posted_escaped = escape_markdown_v2(posted)

        url_escaped = escape_markdown_v2_url(internship.url)

        message = (
            "🚀 *New Internship Found*\n\n"
            "🏢 *Company*\n"
            f"{company}\n\n"
            "💼 *Role*\n"
            f"{title}\n\n"
            "📍 *Location*\n"
            f"{location}\n\n"
            "🏠 *Remote*\n"
            f"{remote_str}\n\n"
            "🧠 *Skills*\n"
            f"{skills_escaped}\n\n"
            "📅 *Posted*\n"
            f"{posted_escaped}\n\n"
            "🔗 *Apply*\n"
            f"[Click Here to Apply]({url_escaped})\n\n"
            "━━━━━━━━━━━━━━\n\n"
            "Powered by InternRadar"
        )

        try:
            await self.bot.send_message(chat_id=chat_id, text=message, parse_mode="MarkdownV2")
        except TelegramError as err:
            logger.error("Telegram notification failed for chat %s: %s", chat_id, err)
            raise err

