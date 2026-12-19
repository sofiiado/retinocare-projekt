from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'a3c5e7f9b1d4'
down_revision: Union[str, Sequence[str], None] = 'f1b3d5e7a9c2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('treatments', sa.Column('lab_interval_days', sa.Integer(), server_default='28', nullable=False))


def downgrade() -> None:
    op.drop_column('treatments', 'lab_interval_days')
