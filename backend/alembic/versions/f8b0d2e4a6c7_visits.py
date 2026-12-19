from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'f8b0d2e4a6c7'
down_revision: Union[str, Sequence[str], None] = 'e6a8c0d2f4b5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'visits',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('treatment_id', sa.Integer(), nullable=False),
        sa.Column('scheduled_at', sa.DateTime(), nullable=False),
        sa.Column('status', sa.String(length=10), nullable=False),
        sa.Column('acne_grade', sa.Integer(), nullable=True),
        sa.Column('doctor_note', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['treatment_id'], ['treatments.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_visits_treatment_id'), 'visits', ['treatment_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_visits_treatment_id'), table_name='visits')
    op.drop_table('visits')
