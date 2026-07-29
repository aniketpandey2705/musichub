from datetime import datetime, timedelta, timezone
import bcrypt
import jwt
from app.config import settings

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))
    except ValueError:
        return False

def get_password_hash(password: str) -> str:
    # bcrypt limits password to 72 bytes, so we can optionally truncate or just let it raise ValueError
    salt = bcrypt.gensalt()
    pwd_bytes = password.encode('utf-8')
    # If the user password is too long, we hash a sha256 of it, but for simplicity we'll just let bcrypt truncate or we truncate manually to 72 bytes.
    # To be perfectly safe, we truncate to 72 bytes.
    if len(pwd_bytes) > 72:
        pwd_bytes = pwd_bytes[:72]
    return bcrypt.hashpw(pwd_bytes, salt).decode('utf-8')

def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(days=settings.ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt
