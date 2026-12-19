from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd5f9b3c2e8a1'
down_revision: Union[str, Sequence[str], None] = 'c4e8a1f7b2d3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('treatments', sa.Column('weight_kg', sa.Float(), nullable=True))
    op.add_column('treatments', sa.Column('target_mg_per_kg', sa.Float(), server_default='120', nullable=False))
    op.create_table('dose_changes',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('treatment_id', sa.Integer(), nullable=False),
    sa.Column('start_date', sa.Date(), nullable=False),
    sa.Column('daily_dose_mg', sa.Float(), nullable=False),
    sa.ForeignKeyConstraint(['treatment_id'], ['treatments.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_dose_changes_treatment_id'), 'dose_changes', ['treatment_id'], unique=False)
    op.execute("""
        INSERT INTO dose_changes (treatment_id, start_date, daily_dose_mg)
        SELECT id, start_date, daily_dose_mg FROM treatments
    """)


def downgrade() -> None:
    op.drop_index(op.f('ix_dose_changes_treatment_id'), table_name='dose_changes')
    op.drop_table('dose_changes')
    op.drop_column('treatments', 'target_mg_per_kg')
    op.drop_column('treatments', 'weight_kg')
