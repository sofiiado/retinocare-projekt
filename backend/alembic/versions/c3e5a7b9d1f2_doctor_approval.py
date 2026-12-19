from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c3e5a7b9d1f2'
down_revision: Union[str, Sequence[str], None] = 'b1d3f5a7c9e0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column('approval_status', sa.String(length=10), server_default='approved', nullable=False))
    op.add_column('users', sa.Column('license_number', sa.String(length=20), nullable=True))


def downgrade() -> None:
    op.drop_column('users', 'license_number')
    op.drop_column('users', 'approval_status')
