from typing import Sequence, Union

from alembic import op


revision: str = 'c4e8a1f7b2d3'
down_revision: Union[str, Sequence[str], None] = 'b7c2d9e41f05'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("""
        UPDATE users AS u SET email = lower(u.email)
        WHERE u.email <> lower(u.email)
          AND NOT EXISTS (SELECT 1 FROM users v WHERE v.email = lower(u.email))
    """)


def downgrade() -> None:
    pass
