import asyncio
import logging
from datetime import UTC, datetime

from app.config import Settings
from app.models.internship import InternshipInDB
from app.notifications.providers.discord_provider import DiscordProvider
from app.notifications.providers.email_provider import EmailProvider
from app.notifications.providers.telegram_provider import TelegramProvider
from app.notifications.providers.whatsapp_provider import WhatsAppProvider

logger = logging.getLogger(__name__)


class NotificationEngine:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.telegram_provider = TelegramProvider(settings.bot_token)
        self.other_providers = [
            EmailProvider(
                settings.smtp_host, settings.smtp_port,
                settings.smtp_username, settings.smtp_password,
                settings.email_from, settings.email_to,
            ),
            DiscordProvider(settings.discord_webhook_url),
            WhatsAppProvider(
                settings.twilio_account_sid, settings.twilio_auth_token,
                settings.twilio_whatsapp_from, settings.twilio_whatsapp_to,
            ),
        ]

    async def send_new_internship_alert(self, internship: InternshipInDB) -> None:
        # 1. Send to other providers
        async def send_other(provider) -> None:
            try:
                await provider.send(internship)
            except Exception:
                logger.exception("%s provider failed", provider.__class__.__name__)

        other_tasks = [send_other(p) for p in self.other_providers]

        # 2. Send to Telegram multi-user recipients
        telegram_task = self.send_telegram_alerts(internship)

        await asyncio.gather(
            *other_tasks,
            telegram_task,
            return_exceptions=True,
        )

    async def send_telegram_alerts(self, internship: InternshipInDB) -> None:
        if not self.settings.bot_token:
            logger.info("Telegram bot_token is not configured; skipping Telegram notifications")
            return

        from bson import ObjectId
        from app.database import mongo
        from app.models.user import UserInDB
        from telegram.error import TelegramError

        users_col = mongo.get_collection("users")
        notifications_col = mongo.get_collection("notifications")

        # Find eligible users
        cursor = users_col.find({
            "telegram_connected": True,
            "telegram_notifications": True,
            "telegram_chat_id": {"$ne": None}
        })
        eligible_users = []
        async for doc in cursor:
            try:
                eligible_users.append(UserInDB.model_validate(doc))
            except Exception as exc:
                logger.error("Failed to parse user document: %s", exc)

        if not eligible_users:
            logger.info("No Telegram-connected users found for notifications")
            return

        # Deduplication check in bulk (avoid N+1 queries)
        user_ids = [user.id for user in eligible_users if user.id]
        internship_id_str = str(internship.id)

        sent_docs = await notifications_col.find({
            "internship_id": internship_id_str,
            "user_id": {"$in": user_ids}
        }).to_list(None)
        already_sent_user_ids = {doc["user_id"] for doc in sent_docs}

        recipients = [u for u in eligible_users if u.id not in already_sent_user_ids]

        if not recipients:
            logger.info("All eligible Telegram users have already received internship %s", internship_id_str)
            return

        logger.info("Sending Telegram notification for internship %s to %s users", internship_id_str, len(recipients))
        success_count = 0
        failure_count = 0

        for user in recipients:
            if not user.telegram_chat_id or not user.id:
                continue
            try:
                # Send individually
                await self.telegram_provider.send(user.telegram_chat_id, internship)
                success_count += 1

                # Store notification history
                await notifications_col.insert_one({
                    "user_id": user.id,
                    "internship_id": internship_id_str,
                    "created_at": datetime.now(UTC),
                })

                # Update user record
                await users_col.update_one(
                    {"_id": ObjectId(user.id)},
                    {"$set": {"last_notification_sent": datetime.now(UTC)}}
                )
            except TelegramError as terr:
                failure_count += 1
                logger.error("Telegram API error sending to user %s (chat %s): %s", user.email, user.telegram_chat_id, terr)

                # Auto-disconnect if bot was blocked or chat deactivated
                err_str = str(terr).lower()
                if any(phrase in err_str for phrase in ["blocked", "chat not found", "kicked", "deactivated", "chat_write_forbidden"]):
                    logger.warning("Telegram bot blocked or chat invalid for user %s. Disconnecting Telegram alerts.", user.email)
                    await users_col.update_one(
                        {"_id": ObjectId(user.id)},
                        {"$set": {
                            "telegram_connected": False,
                            "telegram_chat_id": None,
                            "telegram_user_id": None,
                            "telegram_username": None
                        }}
                    )
            except Exception as exc:
                failure_count += 1
                logger.error("Unexpected error sending Telegram notification to user %s: %s", user.email, exc)

        logger.info(
            "Telegram notification stats for internship %s: total=%s sent=%s success=%s failure=%s",
            internship_id_str, len(recipients), success_count + failure_count, success_count, failure_count
        )

