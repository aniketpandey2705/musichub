import asyncio
from fastapi import APIRouter, Depends, HTTPException, Request, status, Response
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

def _set_session_cookies(response: Response, token: str, refresh_token: str | None = None) -> None:
    one_year = 365 * 24 * 60 * 60
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=one_year,
    )
    if refresh_token:
        response.set_cookie(
            key="refresh_token",
            value=refresh_token,
            httponly=True,
            secure=True,
            samesite="none",
            max_age=one_year,
        )

class UserAuthRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    name: str | None = Field(default=None, max_length=80)
    username: str | None = Field(default=None, max_length=40)

class RefreshTokenRequest(BaseModel):
    refresh_token: str | None = None

class ProfileUpdateRequest(BaseModel):
    name: str | None = Field(default=None, max_length=80)
    username: str | None = Field(default=None, max_length=40)
    bio: str | None = Field(default=None, max_length=300)

class UserResponseWithToken(BaseModel):
    id: str
    email: str
    name: str | None = None
    username: str | None = None
    token: str
    refresh_token: str | None = None


def _extract_user_meta(user_obj) -> tuple[str | None, str | None]:
    meta = getattr(user_obj, "user_metadata", None) or {}
    if not isinstance(meta, dict):
        return None, None
    name = meta.get("name")
    username = meta.get("username")
    return (str(name).strip() if name else None), (str(username).strip() if username else None)

@router.post("/signup", response_model=UserResponseWithToken, dependencies=[Depends(rate_limit("auth_signup", limit=10, window_seconds=60))])
async def signup(user_in: UserAuthRequest, response: Response):
    logger.info(f"[AUTH] Signup attempt for email: {user_in.email}")
    supabase = get_supabase()
    clean_name = user_in.name.strip() if user_in.name else None
    clean_username = user_in.username.strip().lstrip("@") if user_in.username else None
    signup_payload: dict = {"email": user_in.email, "password": user_in.password}
    if clean_name or clean_username:
        signup_payload["options"] = {
            "data": {
                k: v for k, v in {"name": clean_name, "username": clean_username}.items() if v
            }
        }
    try:
        res = await asyncio.wait_for(
            asyncio.to_thread(
                supabase.auth.sign_up,
                signup_payload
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
    refresh_token = res.session.refresh_token
    meta_name, meta_username = _extract_user_meta(res.user)
    _set_session_cookies(response, token, refresh_token)
    logger.info(f"[AUTH] Signup successful for {user_in.email}")
    return UserResponseWithToken(
        id=res.user.id,
        email=res.user.email or user_in.email,
        name=meta_name or clean_name,
        username=meta_username or clean_username,
        token=token,
        refresh_token=refresh_token,
    )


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
    refresh_token = res.session.refresh_token
    meta_name, meta_username = _extract_user_meta(res.user)
    _set_session_cookies(response, token, refresh_token)
    logger.info(f"[AUTH] Login successful for {user_in.email}")
    return UserResponseWithToken(
        id=res.user.id,
        email=res.user.email or user_in.email,
        name=meta_name,
        username=meta_username,
        token=token,
        refresh_token=refresh_token,
    )


@router.post("/refresh", response_model=UserResponseWithToken, dependencies=[Depends(rate_limit("auth_refresh", limit=30, window_seconds=60))])
async def refresh_session(
    request: Request,
    response: Response,
    body: RefreshTokenRequest | None = None,
):
    refresh_tok = (body.refresh_token if body else None) or request.cookies.get("refresh_token")
    if not refresh_tok:
        raise HTTPException(status_code=401, detail="No refresh token provided")

    supabase = get_supabase()
    try:
        res = await asyncio.wait_for(
            asyncio.to_thread(supabase.auth.refresh_session, refresh_tok),
            timeout=10.0,
        )
    except asyncio.TimeoutError:
        logger.error("[AUTH] Supabase refresh_session timed out")
        raise HTTPException(status_code=504, detail="Authentication server timed out")
    except Exception as e:
        msg = str(e).lower()
        logger.warning(f"[AUTH] Supabase refresh_session failed: {e}")
        is_invalid_token = any(
            k in msg
            for k in ("invalid refresh token", "refresh_token_not_found", "invalid_grant", "already used", "expired")
        )
        if is_invalid_token:
            raise HTTPException(status_code=401, detail="Session expired or invalid refresh token")
        raise HTTPException(status_code=503, detail="Authentication service temporarily unavailable")

    if not res or not res.user or not res.session:
        raise HTTPException(status_code=401, detail="Session refresh failed")

    token = res.session.access_token
    new_refresh_token = res.session.refresh_token
    meta_name, meta_username = _extract_user_meta(res.user)
    _set_session_cookies(response, token, new_refresh_token)
    return UserResponseWithToken(
        id=res.user.id,
        email=res.user.email or "user@supabase",
        name=meta_name,
        username=meta_username,
        token=token,
        refresh_token=new_refresh_token,
    )


@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie("session_token", secure=True, samesite="none")
    response.delete_cookie("refresh_token", secure=True, samesite="none")
    return {"message": "Logged out successfully"}


@router.get("/me")
async def get_me(user: User = Depends(get_current_user)):
    name: str | None = None
    username: str | None = None
    bio: str | None = None
    email: str = "user@supabase"
    if settings.SUPABASE_SERVICE_ROLE_KEY and settings.SUPABASE_URL:
        try:
            admin_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
            res = await asyncio.wait_for(
                asyncio.to_thread(admin_client.auth.admin.get_user_by_id, str(user.id)),
                timeout=5.0,
            )
            if res and res.user:
                email = res.user.email or email
                name, username = _extract_user_meta(res.user)
                meta = getattr(res.user, "user_metadata", None) or {}
                if isinstance(meta, dict) and meta.get("bio"):
                    bio = str(meta["bio"]).strip()
        except Exception as e:
            logger.debug(f"[AUTH] Failed to fetch profile metadata for {user.id}: {e}")
    return {"id": str(user.id), "email": email, "name": name, "username": username, "bio": bio}


@router.patch("/me/profile")
async def update_profile(
    payload: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
):
    clean_name = payload.name.strip() if payload.name is not None else None
    clean_username = payload.username.strip().lstrip("@") if payload.username is not None else None
    clean_bio = payload.bio.strip() if payload.bio is not None else None

    updates: dict[str, str] = {}
    if clean_name is not None:
        updates["name"] = clean_name
    if clean_username is not None:
        updates["username"] = clean_username
    if clean_bio is not None:
        updates["bio"] = clean_bio

    if updates and settings.SUPABASE_SERVICE_ROLE_KEY and settings.SUPABASE_URL:
        try:
            admin_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
            existing_res = await asyncio.wait_for(
                asyncio.to_thread(admin_client.auth.admin.get_user_by_id, str(user.id)),
                timeout=5.0,
            )
            existing_meta = dict(getattr(existing_res.user, "user_metadata", None) or {}) if existing_res and existing_res.user else {}
            merged_meta = {**existing_meta, **updates}
            await asyncio.wait_for(
                asyncio.to_thread(
                    admin_client.auth.admin.update_user_by_id,
                    str(user.id),
                    {"user_metadata": merged_meta},
                ),
                timeout=5.0,
            )
        except Exception as e:
            logger.warning(f"[AUTH] Failed to sync profile metadata to Supabase for {user.id}: {e}")

    return {
        "id": str(user.id),
        "name": clean_name,
        "username": clean_username,
        "bio": clean_bio,
    }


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

    # 3. Clear session cookies
    response.delete_cookie("session_token", secure=True, samesite="none")
    response.delete_cookie("refresh_token", secure=True, samesite="none")
    return {"message": "Account deleted successfully"}
