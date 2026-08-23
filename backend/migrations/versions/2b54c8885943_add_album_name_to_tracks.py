"""add_album_name_to_tracks

Revision ID: 2b54c8885943
Revises: 1a43a9974942
Create Date: 2026-08-24 02:15:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2b54c8885943'
down_revision: Union[str, None] = 'f4e87e85754d'
branch_labels: Union[str, Sequence[str], None] = None

depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('tracks', sa.Column('album_name', sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column('tracks', 'album_name')
