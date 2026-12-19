from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd4f6b8c0e2a3'
down_revision: Union[str, Sequence[str], None] = 'c3e5a7b9d1f2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'dose_intakes',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('treatment_id', sa.Integer(), nullable=False),
        sa.Column('intake_date', sa.Date(), nullable=False),
        sa.Column('taken', sa.Boolean(), nullable=False),
        sa.Column('dose_mg', sa.Float(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['treatment_id'], ['treatments.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('treatment_id', 'intake_date'),
    )
    op.create_index(op.f('ix_dose_intakes_treatment_id'), 'dose_intakes', ['treatment_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_dose_intakes_treatment_id'), table_name='dose_intakes')
    op.drop_table('dose_intakes')
