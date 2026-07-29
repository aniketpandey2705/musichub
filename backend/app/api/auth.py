from fastapi import APIRouter, Depends, HTTPException, status, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import get_db
from app.models.models import User
from app.schemas.auth import UserCreate, UserLogin, UserResponse, UserResponseWithToken
from app.utils.auth import get_password_hash, verify_password, create_access_token
from app.api.deps import get_current_user

router = APIRouter()


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=30 * 24 * 60 * 60,
    )


@router.post("/signup", response_model=UserResponseWithToken)
async def signup(user_in: UserCreate, response: Response, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == user_in.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = get_password_hash(user_in.password)
    user = User(email=user_in.email, password_hash=hashed_password)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    token = create_access_token({"sub": str(user.id)})
    # Set httpOnly cookie for web clients
    _set_session_cookie(response, token)
    # Also return token in body so mobile (non-cookie) clients can store it
    return UserResponseWithToken(id=user.id, email=user.email, token=token)


@router.post("/login", response_model=UserResponseWithToken)
async def login(user_in: UserLogin, response: Response, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == user_in.email))
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(user_in.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_access_token({"sub": str(user.id)})
    # Set httpOnly cookie for web clients
    _set_session_cookie(response, token)
    # Also return token in body so mobile (non-cookie) clients can store it
    return UserResponseWithToken(id=user.id, email=user.email, token=token)


@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie("session_token", secure=True, samesite="none")
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user
