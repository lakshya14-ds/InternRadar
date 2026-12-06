"""Telegram Bot and Webhook orchestration."""

import logging
from datetime import UTC, datetime
from fastapi import APIRouter, Request, Response
from telegram import Update
from telegram.ext import Application, CommandHandler, ContextTypes

from app.config import get_settings
from app.database import mongo

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/telegram", tags=["telegram"])

# Global application instance
telegram_app: Application | None = None
_bot_username: str | None = None


async def get_bot_username() -> str | None:
    """Retrieve and cache the bot username dynamically from Telegram API."""
    global _bot_username, telegram_app
    if _bot_username:
        return _bot_username
    if telegram_app and telegram_app.bot:
        try:
            bot_info = await telegram_app.bot.get_me()
            _bot_username = bot_info.username
            return _bot_username
        except Exception as exc:
            logger.error("Failed to fetch bot username dynamically: %s", exc)
    return None


async def start_command_handler(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle the Telegram /start command with optional connection tokens."""
    if not update.message or not update.effective_chat or not update.effective_user:
        return

    chat_id = str(update.effective_chat.id)
    telegram_user_id = str(update.effective_user.id)
    username = update.effective_user.username or update.effective_user.first_name

    # If start contains a token (e.g. /start <token>)
    if context.args:
        token = context.args[0]
        users_col = mongo.get_collection("users")
        
        # Check database for non-expired token
        user_doc = await users_col.find_one({
            "telegram_connect_token": token,
            "telegram_connect_token_expires_at": {"$gt": datetime.now(UTC)}
        })

        if user_doc:
            # Link the account
            await users_col.update_one(
                {"_id": user_doc["_id"]},
                {"$set": {
                    "telegram_chat_id": chat_id,
                    "telegram_user_id": telegram_user_id,
                    "telegram_username": username,
                    "telegram_connected": True,
                    "telegram_connect_token": None,
                    "telegram_connect_token_expires_at": None,
                    "updated_at": datetime.now(UTC),
                }}
            )
            
            logger.info("User %s linked Telegram account @%s (chat: %s)", user_doc.get("email"), username, chat_id)
            
            welcome_back = (
                "🎉 *Telegram Connected\\!*\n\n"
                "Your account is successfully linked to InternRadar\\. "
                "You will now receive alerts for new India internships here\\.\n\n"
                "To customize your preferences or disconnect, visit the InternRadar Profile Dashboard\\."
            )
            await update.message.reply_text(text=welcome_back, parse_mode="MarkdownV2")
        else:
            logger.warning("Failed Telegram linking attempt: invalid or expired token %s", token)
            fail_msg = (
                "❌ *Link Failed\\!*\n\n"
                "The connection link is invalid or has expired\\.\n"
                "Please go back to your InternRadar Profile Dashboard, generate a new link, and try again\\."
            )
            await update.message.reply_text(text=fail_msg, parse_mode="MarkdownV2")
    else:
        # Standard welcome message
        welcome_msg = (
            "👋 *Welcome to InternRadar Alerts Bot\\!*\n\n"
            "This bot sends you real-time internship alerts curated based on your preferences\\.\n\n"
            "To connect this bot to your account, please log in to the "
            "[InternRadar Dashboard](https://intern-radar-tau.vercel.app/profile) and click **Connect Telegram**\\."
        )
        await update.message.reply_text(text=welcome_msg, parse_mode="MarkdownV2", disable_web_page_preview=True)


def init_telegram_bot(token: str) -> Application:
    """Configure python-telegram-bot application and handlers."""
    global telegram_app
    app = Application.builder().token(token).build()
    app.add_handler(CommandHandler("start", start_command_handler))
    telegram_app = app
    return app


@router.post("/webhook")
async def telegram_webhook(request: Request) -> Response:
    """Endpoint to receive updates from Telegram webhook."""
    global telegram_app
    if not telegram_app:
        return Response(status_code=503, content="Telegram bot is not initialized")
    
    try:
        data = await request.json()
        update = Update.de_json(data, telegram_app.bot)
        await telegram_app.process_update(update)
    except Exception as exc:
        logger.error("Error processing Telegram update in webhook: %s", exc)
        return Response(status_code=500, content="Error processing update")
        
    return Response(status_code=200, content="OK")
