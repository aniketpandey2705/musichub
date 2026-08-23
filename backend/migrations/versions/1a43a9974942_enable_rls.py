"""enable_rls

Revision ID: 1a43a9974942
Revises: 1fb5890aa6c4
Create Date: 2026-08-23 12:39:06.708865

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1a43a9974942'
down_revision: Union[str, None] = '1fb5890aa6c4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Enable RLS on all tables
    tables = [
        "users",
        "tracks",
        "user_track_interactions",
        "play_events",
        "playlists",
        "playlist_tracks",
        "search_history"
    ]
    for table in tables:
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;")

def downgrade() -> None:
    # Disable RLS on all tables
    tables = [
        "users",
        "tracks",
        "user_track_interactions",
        "play_events",
        "playlists",
        "playlist_tracks",
        "search_history"
    ]
    for table in tables:
        op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY;")
