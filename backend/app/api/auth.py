import asyncio
import shutil
from fastapi import APIRouter, Depends, HTTPException, status, Response
from pydantic import BaseModel
from supabase import create_client, Client
from app.config import settings, DOWNLOADS_PATH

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
    email: str
    password: str

class UserResponseWithToken(BaseModel):
    id: str
    email: str
    token: str

from app.utils.logger import logger

@router.post("/signup", response_model=UserResponseWithToken)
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
    return UserResponseWithToken(id=res.user.id, email=res.user.email, token=token)


@router.post("/login", response_model=UserResponseWithToken)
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
    return UserResponseWithToken(id=res.user.id, email=res.user.email, token=token)



@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie("session_token", secure=True, samesite="none")
    return {"message": "Logged out successfully"}

from app.api.deps import get_current_user
from app.models.models import User

@router.get("/me")
async def get_me(user: User = Depends(get_current_user)):
    return {"id": str(user.id), "email": "user@supabase"}

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete
from app.api.deps import get_db
from app.models.models import UserTrackInteraction, PlayEvent, Playlist, SearchHistory

@router.delete("/me/data")
async def reset_user_data(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        await db.execute(delete(UserTrackInteraction).where(UserTrackInteraction.user_id == user.id))
        await db.execute(delete(PlayEvent).where(PlayEvent.user_id == user.id))
        await db.execute(delete(Playlist).where(Playlist.user_id == user.id))
        await db.execute(delete(SearchHistory).where(SearchHistory.user_id == user.id))
        await db.commit()
        return {"message": "All user data reset successfully"}
    except Exception as e:
        await db.rollback()
        logger.error(f"[AUTH] Failed to reset data for user {user.id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to reset user data")

@router.delete("/me")
async def delete_account(response: Response, user: User = Depends(get_current_user)):
    try:
        if settings.SUPABASE_SERVICE_ROLE_KEY:
            admin_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
            admin_client.auth.admin.delete_user(str(user.id))
    except Exception as e:
        logger.error(f"[AUTH] Failed to delete user from Supabase: {e}")
        
    try:
        for item in DOWNLOADS_PATH.glob("*"):
            if item.is_file():
                item.unlink(missing_ok=True)
            elif item.is_dir():
                shutil.rmtree(item)
    except Exception as e:
        logger.error(f"[AUTH] Error wiping downloaded files: {e}")
        
    response.delete_cookie("session_token", secure=True, samesite="none")
    return {"message": "Account deleted successfully"}
