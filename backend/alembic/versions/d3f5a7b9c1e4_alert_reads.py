from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd3f5a7b9c1e4'
down_revision: Union[str, Sequence[str], None] = 'c2e4a6b8d0f1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'alert_reads',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('doctor_id', sa.Integer(), nullable=False),
        sa.Column('treatment_id', sa.Integer(), nullable=False),
        sa.Column('key', sa.String(length=255), nullable=False),
        sa.Column('read_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['doctor_id'], ['users.id']),
        sa.ForeignKeyConstraint(['treatment_id'], ['treatments.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('doctor_id', 'treatment_id', 'key'),
    )
    op.create_index(op.f('ix_alert_reads_doctor_id'), 'alert_reads', ['doctor_id'], unique=False)
    op.create_index(op.f('ix_alert_reads_treatment_id'), 'alert_reads', ['treatment_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_alert_reads_treatment_id'), table_name='alert_reads')
    op.drop_index(op.f('ix_alert_reads_doctor_id'), table_name='alert_reads')
    op.drop_table('alert_reads')
