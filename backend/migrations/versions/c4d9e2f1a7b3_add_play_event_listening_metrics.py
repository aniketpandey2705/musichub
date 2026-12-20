"""add_play_event_listening_metrics

Revision ID: c4d9e2f1a7b3
Revises: a8c109a30fdb
Create Date: 2026-12-20 22:47:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c4d9e2f1a7b3'
down_revision: Union[str, None] = 'a8c109a30fdb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('play_events', sa.Column('listened_seconds', sa.Integer(), server_default='0', nullable=False))
    op.add_column('play_events', sa.Column('completed', sa.Boolean(), server_default='false', nullable=False))
    op.add_column('play_events', sa.Column('skipped', sa.Boolean(), server_default='false', nullable=False))
    op.add_column('play_events', sa.Column('tz_offset_min', sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column('play_events', 'tz_offset_min')
    op.drop_column('play_events', 'skipped')
    op.drop_column('play_events', 'completed')
    op.drop_column('play_events', 'listened_seconds')
