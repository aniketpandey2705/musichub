from pydantic import BaseModel, EmailStr
from datetime import datetime


class UserCreate(BaseModel):
    email: EmailStr
    password: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: int
    email: str
    created_at: datetime

    class Config:
        from_attributes = True


class UserResponseWithToken(BaseModel):
    """
    Extended response for login/signup: includes the JWT in the body so that
    non-cookie clients (e.g. the React Native mobile app) can store it securely
    using expo-secure-store and send it as `Authorization: Bearer <token>`.

    The web app's existing httpOnly cookie is still set on the response as well —
    this change is purely additive.
    """
    id: int
    email: str
    token: str
