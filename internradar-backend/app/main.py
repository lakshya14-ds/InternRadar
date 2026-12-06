"""FastAPI application entry point."""

import sys
import os
import asyncio

if sys.platform == "win32":
    try:
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
    except Exception:
        pass

from collections.abc import AsyncIterator
import logging
from contextlib import asynccontextmanager
from app.routers import auth, users
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import stats
from app.config import get_settings
from app.database import mongo
from app.routers.companies import router as companies_router
from app.routers.health import router as health_router
from app.routers.internships import router as internships_router
from app.routers.scraper import router as scraper_router
from app.notifications.bot import router as telegram_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s - %(message)s",
)

logger = logging.getLogger("app.main")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    import os
    settings = get_settings()
    logger.info("Environment loaded")

    await mongo.connect(settings)
    logger.info("Mongo connected")

    # Initialize Telegram bot
    bot_app = None
    if settings.bot_token:
        from app.notifications.bot import init_telegram_bot
        bot_app = init_telegram_bot(settings.bot_token)
        await bot_app.initialize()
        await bot_app.start()
        
        if settings.telegram_webhook_url:
            webhook_url = f"{settings.telegram_webhook_url.rstrip('/')}/api/telegram/webhook"
            await bot_app.bot.set_webhook(url=webhook_url)
            logger.info("Telegram bot webhook configured: %s", webhook_url)
        else:
            await bot_app.updater.start_polling()
            logger.info("Telegram bot started in polling mode")

    from app.scheduler.scheduler import InternshipScheduler
    scheduler = InternshipScheduler(settings, mongo.get_collection("internships"))
    scheduler.start()
    logger.info("Scheduler started")

    app.state.scheduler = scheduler

    port = os.environ.get("PORT", "8000")
    logger.info("Server started")
    logger.info("Listening on PORT: %s", port)

    try:
        yield
    finally:
        if bot_app:
            if settings.telegram_webhook_url:
                try:
                    await bot_app.bot.delete_webhook()
                except Exception as e:
                    logger.error("Failed to delete webhook on shutdown: %s", e)
            else:
                try:
                    await bot_app.updater.stop()
                except Exception as e:
                    logger.error("Failed to stop updater on shutdown: %s", e)
            await bot_app.stop()
            await bot_app.shutdown()
            logger.info("Telegram bot stopped")

        scheduler.shutdown()
        await mongo.close()


app = FastAPI(title="InternRadar India API", version="0.2.0", lifespan=lifespan)

# Define allowed origins for production Vercel frontend and local development
allowed_origins = [
    "http://localhost:3000",
    "http://localhost:5000",
    "https://intern-radar-tau.vercel.app",
]

# Allow overriding origins via environment variable
extra_origins = os.environ.get("ALLOWED_ORIGINS")
if extra_origins:
    allowed_origins.extend([origin.strip() for origin in extra_origins.split(",") if origin.strip()])

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(health_router)
app.include_router(companies_router)
app.include_router(internships_router)
app.include_router(scraper_router)
app.include_router(stats.router)
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(telegram_router)
