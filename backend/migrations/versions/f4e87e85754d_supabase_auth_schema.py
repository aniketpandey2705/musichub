"""supabase_auth_schema

Revision ID: f4e87e85754d
Revises: 1a43a9974942
Create Date: 2026-08-23 12:49:14.068072

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'f4e87e85754d'
down_revision: Union[str, None] = '1a43a9974942'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Truncate tables to allow changing user_id from Integer to UUID
    op.execute("TRUNCATE TABLE play_events, playlists, playlist_tracks, search_history, user_track_interactions CASCADE;")
    
    # 1. Drop constraints FIRST
    op.drop_constraint('play_events_user_id_fkey', 'play_events', type_='foreignkey')
    op.drop_constraint('playlists_user_id_fkey', 'playlists', type_='foreignkey')
    op.drop_constraint('search_history_user_id_fkey', 'search_history', type_='foreignkey')
    op.drop_constraint('user_track_interactions_user_id_fkey', 'user_track_interactions', type_='foreignkey')

    # 2. Drop index and local users table
    op.drop_index('ix_users_email', table_name='users')
    op.drop_table('users')

    # 3. Alter columns
    op.alter_column('play_events', 'user_id', existing_type=sa.INTEGER(), type_=sa.UUID(), existing_nullable=False, postgresql_using='user_id::text::uuid')
    op.alter_column('playlists', 'user_id', existing_type=sa.INTEGER(), type_=sa.UUID(), existing_nullable=False, postgresql_using='user_id::text::uuid')
    op.alter_column('search_history', 'user_id', existing_type=sa.INTEGER(), type_=sa.UUID(), existing_nullable=False, postgresql_using='user_id::text::uuid')
    op.alter_column('user_track_interactions', 'user_id', existing_type=sa.INTEGER(), type_=sa.UUID(), existing_nullable=False, postgresql_using='user_id::text::uuid')

    # 4. Create new foreign keys to auth.users
    op.create_foreign_key(None, 'play_events', 'users', ['user_id'], ['id'], referent_schema='auth', ondelete='CASCADE')
    op.create_foreign_key(None, 'playlists', 'users', ['user_id'], ['id'], referent_schema='auth', ondelete='CASCADE')
    op.create_foreign_key(None, 'search_history', 'users', ['user_id'], ['id'], referent_schema='auth', ondelete='CASCADE')
    op.create_foreign_key(None, 'user_track_interactions', 'users', ['user_id'], ['id'], referent_schema='auth', ondelete='CASCADE')


def downgrade() -> None:
    op.drop_constraint(None, 'user_track_interactions', type_='foreignkey')
    op.drop_constraint(None, 'search_history', type_='foreignkey')
    op.drop_constraint(None, 'playlists', type_='foreignkey')
    op.drop_constraint(None, 'play_events', type_='foreignkey')

    op.create_table('users',
    sa.Column('id', sa.INTEGER(), autoincrement=True, nullable=False),
    sa.Column('email', sa.VARCHAR(), autoincrement=False, nullable=False),
    sa.Column('password_hash', sa.VARCHAR(), autoincrement=False, nullable=False),
    sa.Column('created_at', postgresql.TIMESTAMP(), server_default=sa.text('now()'), autoincrement=False, nullable=False),
    sa.PrimaryKeyConstraint('id', name='users_pkey')
    )
    op.create_index('ix_users_email', 'users', ['email'], unique=True)

    op.alter_column('user_track_interactions', 'user_id', existing_type=sa.UUID(), type_=sa.INTEGER(), existing_nullable=False)
    op.alter_column('search_history', 'user_id', existing_type=sa.UUID(), type_=sa.INTEGER(), existing_nullable=False)
    op.alter_column('playlists', 'user_id', existing_type=sa.UUID(), type_=sa.INTEGER(), existing_nullable=False)
    op.alter_column('play_events', 'user_id', existing_type=sa.UUID(), type_=sa.INTEGER(), existing_nullable=False)

    op.create_foreign_key('user_track_interactions_user_id_fkey', 'user_track_interactions', 'users', ['user_id'], ['id'], ondelete='CASCADE')
    op.create_foreign_key('search_history_user_id_fkey', 'search_history', 'users', ['user_id'], ['id'], ondelete='CASCADE')
    op.create_foreign_key('playlists_user_id_fkey', 'playlists', 'users', ['user_id'], ['id'], ondelete='CASCADE')
    op.create_foreign_key('play_events_user_id_fkey', 'play_events', 'users', ['user_id'], ['id'], ondelete='CASCADE')
