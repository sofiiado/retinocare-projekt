from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e7a2c4d6f8b0'
down_revision: Union[str, Sequence[str], None] = 'd5f9b3c2e8a1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('mood_checks',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('treatment_id', sa.Integer(), nullable=False),
    sa.Column('check_date', sa.Date(), nullable=False),
    sa.Column('interest', sa.Integer(), nullable=False),
    sa.Column('mood', sa.Integer(), nullable=False),
    sa.Column('score', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['treatment_id'], ['treatments.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_mood_checks_treatment_id'), 'mood_checks', ['treatment_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_mood_checks_treatment_id'), table_name='mood_checks')
    op.drop_table('mood_checks')
