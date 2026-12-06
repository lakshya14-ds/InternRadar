"""User profile, preferences, and bookmark routes."""

import logging

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, Header, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorCollection

from app.database import mongo
from app.models.internship import InternshipInDB
from app.models.user import UserPublic, UserUpdate
from app.routers.auth import decode_token
from app.services.user_service import UserService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/users", tags=["users"])


def get_user_collection() -> AsyncIOMotorCollection:
    return mongo.get_collection("users")


def get_bookmark_collection() -> AsyncIOMotorCollection:
    return mongo.get_collection("bookmarks")


def get_internship_collection() -> AsyncIOMotorCollection:
    return mongo.get_collection("internships")


async def current_user_id(authorization: str | None = Header(default=None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.removeprefix("Bearer ")
    data = decode_token(token)
    if not data.user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    return data.user_id


@router.get("/me", response_model=UserPublic)
async def get_profile(
    user_id: str = Depends(current_user_id),
    collection: AsyncIOMotorCollection = Depends(get_user_collection),
) -> UserPublic:
    svc = UserService(collection)
    user = await svc.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return svc.to_public(user)


@router.put("/me", response_model=UserPublic)
async def update_profile(
    data: UserUpdate,
    user_id: str = Depends(current_user_id),
    collection: AsyncIOMotorCollection = Depends(get_user_collection),
) -> UserPublic:
    svc = UserService(collection)
    user = await svc.update(user_id, data)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return svc.to_public(user)


@router.get("/me/bookmarks", response_model=list[InternshipInDB])
async def list_bookmarks(
    user_id: str = Depends(current_user_id),
    bookmark_col: AsyncIOMotorCollection = Depends(get_bookmark_collection),
    intern_col: AsyncIOMotorCollection = Depends(get_internship_collection),
) -> list[InternshipInDB]:
    cursor = bookmark_col.find({"user_id": user_id})
    bookmarks = [doc async for doc in cursor]
    internship_ids = []
    for b in bookmarks:
        try:
            internship_ids.append(ObjectId(b["internship_id"]))
        except (InvalidId, KeyError):
            pass
    if not internship_ids:
        return []
    cursor2 = intern_col.find({"_id": {"$in": internship_ids}})
    return [InternshipInDB.model_validate(doc) async for doc in cursor2]


@router.post("/me/bookmarks/{internship_id}", status_code=201)
async def add_bookmark(
    internship_id: str,
    user_id: str = Depends(current_user_id),
    bookmark_col: AsyncIOMotorCollection = Depends(get_bookmark_collection),
) -> dict:
    existing = await bookmark_col.find_one({"user_id": user_id, "internship_id": internship_id})
    if existing:
        return {"saved": True}
    await bookmark_col.insert_one({"user_id": user_id, "internship_id": internship_id})
    return {"saved": True}


@router.delete("/me/bookmarks/{internship_id}")
async def remove_bookmark(
    internship_id: str,
    user_id: str = Depends(current_user_id),
    bookmark_col: AsyncIOMotorCollection = Depends(get_bookmark_collection),
) -> dict:
    await bookmark_col.delete_one({"user_id": user_id, "internship_id": internship_id})
    return {"removed": True}


@router.get("/me/bookmarks/ids")
async def bookmark_ids(
    user_id: str = Depends(current_user_id),
    bookmark_col: AsyncIOMotorCollection = Depends(get_bookmark_collection),
) -> list[str]:
    cursor = bookmark_col.find({"user_id": user_id}, {"internship_id": 1})
    return [doc["internship_id"] async for doc in cursor]


@router.get("/me/recommendations", response_model=list[InternshipInDB])
async def get_user_recommendations(
    user_id: str = Depends(current_user_id),
) -> list[InternshipInDB]:
    from app.services.recommendation_service import RecommendationService
    assert mongo.db is not None
    return await RecommendationService(mongo.db).get_recommendations(user_id)


from typing import Any
from pydantic import BaseModel

class SaveSearchRequest(BaseModel):
    name: str
    query_params: dict[str, Any]
    frequency: str = "daily"

@router.get("/me/saved-searches")
async def list_saved_searches(
    user_id: str = Depends(current_user_id),
) -> list[dict]:
    from app.services.saved_search_service import SavedSearchService
    from app.config import get_settings
    assert mongo.db is not None
    return await SavedSearchService(mongo.db, get_settings()).list_saved_searches(user_id)

@router.post("/me/saved-searches", status_code=201)
async def create_saved_search(
    data: SaveSearchRequest,
    user_id: str = Depends(current_user_id),
) -> dict:
    from app.services.saved_search_service import SavedSearchService
    from app.config import get_settings
    assert mongo.db is not None
    result = await SavedSearchService(mongo.db, get_settings()).save_search(
        user_id=user_id,
        name=data.name,
        query_params=data.query_params,
        frequency=data.frequency,
    )
    return {"success": True, "saved_search": result}

@router.delete("/me/saved-searches/{search_id}")
async def delete_saved_search(
    search_id: str,
    user_id: str = Depends(current_user_id),
) -> dict:
    from app.services.saved_search_service import SavedSearchService
    from app.config import get_settings
    assert mongo.db is not None
    success = await SavedSearchService(mongo.db, get_settings()).delete_saved_search(user_id, search_id)
    if not success:
        raise HTTPException(status_code=404, detail="Saved search not found")
    return {"success": True}


class TelegramNotificationsRequest(BaseModel):
    enabled: bool


@router.post("/me/telegram/connect-token")
async def get_telegram_connect_token(
    user_id: str = Depends(current_user_id),
    collection: AsyncIOMotorCollection = Depends(get_user_collection),
) -> dict:
    from datetime import UTC, datetime, timedelta
    import secrets
    
    token = secrets.token_urlsafe(16)
    expires_at = datetime.now(UTC) + timedelta(minutes=10)
    
    from bson import ObjectId
    await collection.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {
            "telegram_connect_token": token,
            "telegram_connect_token_expires_at": expires_at
        }}
    )
    
    from app.config import get_settings
    from app.notifications.bot import get_bot_username
    
    settings = get_settings()
    bot_username = await get_bot_username() or "InternRadarAlertsBot"
    bot_url = f"https://t.me/{bot_username}?start={token}"
    
    return {"token": token, "bot_url": bot_url}


@router.delete("/me/telegram", response_model=UserPublic)
async def disconnect_telegram(
    user_id: str = Depends(current_user_id),
    collection: AsyncIOMotorCollection = Depends(get_user_collection),
) -> UserPublic:
    from bson import ObjectId
    svc = UserService(collection)
    
    await collection.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {
            "telegram_chat_id": None,
            "telegram_user_id": None,
            "telegram_username": None,
            "telegram_connected": False,
        }}
    )
    
    user = await svc.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    logger.info("User %s disconnected Telegram", user.email)
    return svc.to_public(user)


@router.put("/me/telegram/notifications", response_model=UserPublic)
async def update_telegram_notifications(
    data: TelegramNotificationsRequest,
    user_id: str = Depends(current_user_id),
    collection: AsyncIOMotorCollection = Depends(get_user_collection),
) -> UserPublic:
    from bson import ObjectId
    svc = UserService(collection)
    
    await collection.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {
            "telegram_notifications": data.enabled
        }}
    )
    
    user = await svc.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return svc.to_public(user)


@router.post("/me/telegram/test")
async def send_telegram_test_notification(
    user_id: str = Depends(current_user_id),
    collection: AsyncIOMotorCollection = Depends(get_user_collection),
) -> dict:
    svc = UserService(collection)
    user = await svc.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.telegram_connected or not user.telegram_chat_id:
        raise HTTPException(status_code=400, detail="Telegram is not connected")
    
    from app.notifications.providers.telegram_provider import TelegramProvider
    from app.models.internship import InternshipInDB
    from app.config import get_settings
    
    test_internship = InternshipInDB(
        external_id="test_id",
        source="manual",
        company="InternRadar",
        title="Demo Software Engineer Intern",
        location="Bangalore (Remote)",
        remote=True,
        url="https://intern-radar-tau.vercel.app",
        fingerprint="test_fingerprint",
        skills=["Python", "FastAPI", "React"],
        quality_score=95
    )
    
    settings = get_settings()
    provider = TelegramProvider(settings.bot_token)
    try:
        await provider.send(user.telegram_chat_id, test_internship)
        logger.info("Test Telegram notification sent to user %s (chat: %s)", user.email, user.telegram_chat_id)
        return {"success": True, "message": "Test notification sent successfully"}
    except Exception as exc:
        logger.error("Failed to send test notification to user %s: %s", user.email, exc)
        raise HTTPException(status_code=500, detail=f"Failed to send notification: {exc}")



