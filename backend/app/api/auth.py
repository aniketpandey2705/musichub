import asyncio
from fastapi import APIRouter, Depends, HTTPException, status, Response
from pydantic import BaseModel, EmailStr, Field
from supabase import create_client, Client
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete

from app.config import settings, DOWNLOADS_PATH
from app.utils.logger import logger
from app.utils.rate_limit import rate_limit
from app.api.deps import get_current_user, get_db
from app.models.models import User, UserTrackInteraction, PlayEvent, Playlist, SearchHistory, TrackHighlight

router = APIRouter()

def get_supabase() -> Client:
    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        raise HTTPException(status_code=500, detail="Supabase not configured properly.")
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)

def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=30 * 24 * 60 * 60,
    )

class UserAuthRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)

class UserResponseWithToken(BaseModel):
    id: str
    email: str
    token: str

@router.post("/signup", response_model=UserResponseWithToken, dependencies=[Depends(rate_limit("auth_signup", limit=10, window_seconds=60))])
async def signup(user_in: UserAuthRequest, response: Response):
    logger.info(f"[AUTH] Signup attempt for email: {user_in.email}")
    supabase = get_supabase()
    try:
        res = await asyncio.wait_for(
            asyncio.to_thread(
                supabase.auth.sign_up,
                {"email": user_in.email, "password": user_in.password}
            ),
            timeout=10.0
        )
    except asyncio.TimeoutError:
        logger.error(f"[AUTH] Supabase signup timed out for {user_in.email}")
        raise HTTPException(status_code=504, detail="Authentication server timed out")
    except Exception as e:
        error_msg = str(e)
        if hasattr(e, "message"):
            error_msg = e.message
        elif hasattr(e, "json"):
            error_msg = e.json().get("message", str(e))
        logger.error(f"[AUTH] Supabase signup error: {error_msg}")
        raise HTTPException(status_code=400, detail=f"Supabase error: {error_msg}")
        
    if not res.user:
        raise HTTPException(status_code=400, detail="Signup failed completely. No user returned.")
        
    if not res.session:
        raise HTTPException(status_code=400, detail="Signup succeeded but email confirmation is required. Please disable 'Confirm Email' in Supabase Auth settings.")
        
    token = res.session.access_token
    _set_session_cookie(response, token)
    logger.info(f"[AUTH] Signup successful for {user_in.email}")
    return UserResponseWithToken(id=res.user.id, email=res.user.email or user_in.email, token=token)


@router.post("/login", response_model=UserResponseWithToken, dependencies=[Depends(rate_limit("auth_login", limit=20, window_seconds=60))])
async def login(user_in: UserAuthRequest, response: Response):
    logger.info(f"[AUTH] Login attempt for email: {user_in.email}")
    supabase = get_supabase()
    try:
        res = await asyncio.wait_for(
            asyncio.to_thread(
                supabase.auth.sign_in_with_password,
                {"email": user_in.email, "password": user_in.password}
            ),
            timeout=10.0
        )
    except asyncio.TimeoutError:
        logger.error(f"[AUTH] Supabase login timed out for {user_in.email}")
        raise HTTPException(status_code=504, detail="Authentication server timed out. Please check network.")
    except Exception as e:
        logger.error(f"[AUTH] Supabase login error: {e}")
        raise HTTPException(status_code=401, detail=f"Invalid email or password ({str(e)})")
        
    if not res.user or not res.session:
        raise HTTPException(status_code=401, detail="Login failed")
        
    token = res.session.access_token
    _set_session_cookie(response, token)
    logger.info(f"[AUTH] Login successful for {user_in.email}")
    return UserResponseWithToken(id=res.user.id, email=res.user.email or user_in.email, token=token)


@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie("session_token", secure=True, samesite="none")
    return {"message": "Logged out successfully"}


@router.get("/me")
async def get_me(user: User = Depends(get_current_user)):
    return {"id": str(user.id), "email": "user@supabase"}


@router.delete("/me/data")
async def reset_user_data(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        await db.execute(delete(UserTrackInteraction).where(UserTrackInteraction.user_id == user.id))
        await db.execute(delete(PlayEvent).where(PlayEvent.user_id == user.id))
        await db.execute(delete(Playlist).where(Playlist.user_id == user.id))
        await db.execute(delete(SearchHistory).where(SearchHistory.user_id == user.id))
        await db.execute(delete(TrackHighlight).where(TrackHighlight.user_id == user.id))
        await db.commit()
        return {"message": "All user data reset successfully"}
    except Exception as e:
        await db.rollback()
        logger.error(f"[AUTH] Failed to reset data for user {user.id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to reset user data")


@router.delete("/me")
async def delete_account(
    response: Response,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # 1. Clean up user data from local database
    try:
        await db.execute(delete(UserTrackInteraction).where(UserTrackInteraction.user_id == user.id))
        await db.execute(delete(PlayEvent).where(PlayEvent.user_id == user.id))
        await db.execute(delete(Playlist).where(Playlist.user_id == user.id))
        await db.execute(delete(SearchHistory).where(SearchHistory.user_id == user.id))
        await db.execute(delete(TrackHighlight).where(TrackHighlight.user_id == user.id))
        await db.commit()
    except Exception as e:
        await db.rollback()
        logger.error(f"[AUTH] Error cleaning up user DB data on account delete: {e}")

    # 2. Delete user from Supabase if admin key configured
    try:
        if settings.SUPABASE_SERVICE_ROLE_KEY and settings.SUPABASE_URL:
            admin_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
            admin_client.auth.admin.delete_user(str(user.id))
    except Exception as e:
        logger.error(f"[AUTH] Failed to delete user from Supabase: {e}")

    # 3. Clear session cookie
    response.delete_cookie("session_token", secure=True, samesite="none")
    return {"message": "Account deleted successfully"}
