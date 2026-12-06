"""Scraper control and status endpoints."""

from fastapi import APIRouter, HTTPException, Request
from app.scheduler.scheduler import ScraperStatus

router = APIRouter(prefix="/api/scraper", tags=["scraper"])


@router.get("/status", response_model=ScraperStatus)
async def get_scraper_status(request: Request) -> ScraperStatus:
    """Get current scraper status and progress."""
    scheduler = getattr(request.app.state, "scheduler", None)
    if scheduler is None:
        raise HTTPException(status_code=503, detail="Scraper scheduler is not ready")
    return scheduler.get_status()


@router.post("/trigger")
async def trigger_scraper() -> dict:
    """Legacy ingestion is disabled. Refresh the public snapshot in its worker."""
    raise HTTPException(status_code=410, detail="Legacy ingestion has been retired")
