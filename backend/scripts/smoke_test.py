import asyncio
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy import select
from app.config import settings
from app.models.models import Track, UserTrackInteraction, PlayEvent
from app.services.track_service import upsert_track, upsert_user_track_interaction
import datetime
from supabase import create_client, Client
import uuid

async def run_smoke_test():
    # 1. Setup Supabase Client
    supabase: Client = create_client(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)
    
    # 2. Setup Database
    db_url = settings.DATABASE_URL
    if db_url.startswith("postgresql://"):
        db_url = db_url.replace("postgresql://", "postgresql+asyncpg://", 1)
    
    print(f"Connecting to {db_url}")
    engine = create_async_engine(db_url, echo=False)
    AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)

    print("1. Creating test user via Supabase Auth")
    test_email = "smoke2@test.com"
    test_password = "password123"
    
    # Attempt to sign in first
    try:
        res = supabase.auth.sign_in_with_password({"email": test_email, "password": test_password})
        print("Logged in existing test user")
    except Exception:
        # Sign up if it fails
        res = supabase.auth.sign_up({"email": test_email, "password": test_password})
        print("Signed up new test user")

    user_id_str = res.user.id
    user_id = uuid.UUID(user_id_str)
    print(f"User ID (UUID): {user_id}")

    async with AsyncSessionLocal() as db:
        print("2. Upserting track metadata")
        track_data = {
            "video_id": "test_video_1234",
            "title": "Smoke Test Track 2",
            "channel": "Smoke Channel 2",
            "thumbnail_url": "http://example.com/thumb2.jpg",
            "duration": 300
        }
        await upsert_track(db, track_data)

        print("3. Logging play event")
        play_event = PlayEvent(user_id=user_id, track_id=track_data["video_id"], context="smoke")
        db.add(play_event)
        
        print("4. Upserting user interaction (liked + played_at)")
        await upsert_user_track_interaction(
            db, 
            user_id, 
            track_data["video_id"], 
            is_liked=True,
            last_played_at=datetime.datetime.now(datetime.UTC).replace(tzinfo=None)
        )
        
        await db.commit()

        print("5. Querying state to verify")
        interaction = (await db.execute(
            select(UserTrackInteraction).where(
                UserTrackInteraction.user_id == user_id, 
                UserTrackInteraction.track_id == track_data["video_id"]
            )
        )).scalar_one_or_none()

        assert interaction is not None, "Interaction not found!"
        assert interaction.is_liked is True, "Track not liked!"
        assert interaction.last_played_at is not None, "Last played not set!"
        
        track = (await db.execute(
            select(Track).where(Track.id == track_data["video_id"])
        )).scalar_one_or_none()
        
        assert track is not None, "Track not found!"
        assert track.title == "Smoke Test Track 2", "Track title mismatch!"

        plays = (await db.execute(
            select(PlayEvent).where(PlayEvent.user_id == user_id)
        )).scalars().all()
        
        assert len(plays) >= 1, "Play event not found!"

        print("Smoke test passed successfully! Supabase Auth and UUID mapping verified.")

if __name__ == "__main__":
    asyncio.run(run_smoke_test())
