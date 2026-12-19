from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b7c2d9e41f05'
down_revision: Union[str, Sequence[str], None] = 'e6d28d7b0696'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('skin_photos',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('treatment_id', sa.Integer(), nullable=False),
    sa.Column('uploaded_by', sa.Integer(), nullable=False),
    sa.Column('taken_date', sa.Date(), nullable=False),
    sa.Column('body_area', sa.String(length=50), nullable=False),
    sa.Column('note', sa.Text(), nullable=True),
    sa.Column('filename', sa.String(length=100), nullable=False),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['treatment_id'], ['treatments.id'], ),
    sa.ForeignKeyConstraint(['uploaded_by'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_skin_photos_treatment_id'), 'skin_photos', ['treatment_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_skin_photos_treatment_id'), table_name='skin_photos')
    op.drop_table('skin_photos')
