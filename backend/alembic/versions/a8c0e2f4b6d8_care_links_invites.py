from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'a8c0e2f4b6d8'
down_revision: Union[str, Sequence[str], None] = 'f7b9d1e3a5c6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'care_links',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('doctor_id', sa.Integer(), nullable=False),
        sa.Column('patient_id', sa.Integer(), nullable=False),
        sa.Column('source', sa.String(length=20), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['doctor_id'], ['users.id']),
        sa.ForeignKeyConstraint(['patient_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('doctor_id', 'patient_id'),
    )
    op.create_index(op.f('ix_care_links_doctor_id'), 'care_links', ['doctor_id'], unique=False)
    op.create_index(op.f('ix_care_links_patient_id'), 'care_links', ['patient_id'], unique=False)
    op.create_table(
        'invite_codes',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('code', sa.String(length=16), nullable=False),
        sa.Column('doctor_id', sa.Integer(), nullable=False),
        sa.Column('note', sa.String(length=100), nullable=True),
        sa.Column('email', sa.String(length=255), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
        sa.Column('used_by', sa.Integer(), nullable=True),
        sa.Column('used_at', sa.DateTime(), nullable=True),
        sa.Column('revoked', sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.ForeignKeyConstraint(['doctor_id'], ['users.id']),
        sa.ForeignKeyConstraint(['used_by'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_invite_codes_code'), 'invite_codes', ['code'], unique=True)
    op.create_index(op.f('ix_invite_codes_doctor_id'), 'invite_codes', ['doctor_id'], unique=False)
    op.execute(
        "INSERT INTO care_links (doctor_id, patient_id, source) "
        "SELECT DISTINCT doctor_id, patient_id, 'treatment' FROM treatments"
    )


def downgrade() -> None:
    op.drop_index(op.f('ix_invite_codes_doctor_id'), table_name='invite_codes')
    op.drop_index(op.f('ix_invite_codes_code'), table_name='invite_codes')
    op.drop_table('invite_codes')
    op.drop_index(op.f('ix_care_links_patient_id'), table_name='care_links')
    op.drop_index(op.f('ix_care_links_doctor_id'), table_name='care_links')
    op.drop_table('care_links')
