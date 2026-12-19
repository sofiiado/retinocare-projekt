from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c5e7a9b1d3f4'
down_revision: Union[str, Sequence[str], None] = 'b2d4f6a8c0e1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('messages', sa.Column('attachment_name', sa.String(length=255), nullable=True))
    op.add_column('messages', sa.Column('attachment_file', sa.String(length=100), nullable=True))
    op.add_column('messages', sa.Column('attachment_type', sa.String(length=50), nullable=True))
    op.add_column('messages', sa.Column('attachment_size', sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column('messages', 'attachment_size')
    op.drop_column('messages', 'attachment_type')
    op.drop_column('messages', 'attachment_file')
    op.drop_column('messages', 'attachment_name')
