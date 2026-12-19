from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'f1b3d5e7a9c2'
down_revision: Union[str, Sequence[str], None] = 'e7a2c4d6f8b0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('treatments', sa.Column('pregnancy_prevention', sa.Boolean(), server_default=sa.false(), nullable=False))
    op.create_table('pregnancy_checks',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('treatment_id', sa.Integer(), nullable=False),
    sa.Column('check_date', sa.Date(), nullable=False),
    sa.Column('test_negative', sa.Boolean(), nullable=False),
    sa.Column('contraception', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['treatment_id'], ['treatments.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_pregnancy_checks_treatment_id'), 'pregnancy_checks', ['treatment_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_pregnancy_checks_treatment_id'), table_name='pregnancy_checks')
    op.drop_table('pregnancy_checks')
    op.drop_column('treatments', 'pregnancy_prevention')
