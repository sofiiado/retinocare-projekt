from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd6f8b0c2e4a5'
down_revision: Union[str, Sequence[str], None] = 'c5e7a9b1d3f4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'substitutions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('doctor_id', sa.Integer(), nullable=False),
        sa.Column('substitute_id', sa.Integer(), nullable=False),
        sa.Column('start_date', sa.Date(), nullable=False),
        sa.Column('end_date', sa.Date(), nullable=False),
        sa.Column('note', sa.String(length=200), nullable=True),
        sa.Column('created_by', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('cancelled_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['doctor_id'], ['users.id']),
        sa.ForeignKeyConstraint(['substitute_id'], ['users.id']),
        sa.ForeignKeyConstraint(['created_by'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_substitutions_doctor_id'), 'substitutions', ['doctor_id'], unique=False)
    op.create_index(op.f('ix_substitutions_substitute_id'), 'substitutions', ['substitute_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_substitutions_substitute_id'), table_name='substitutions')
    op.drop_index(op.f('ix_substitutions_doctor_id'), table_name='substitutions')
    op.drop_table('substitutions')
