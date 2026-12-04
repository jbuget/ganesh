"""Remember which mission a merged one went into.

The absorbed mission stays, archived, so that every address naming it still
leads to the one that took its place.

Revision ID: 1d9e91654b49
Revises: 217fd243b827
Create Date: 2026-12-04 15:04:25.808090

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "1d9e91654b49"
down_revision: str | None = "217fd243b827"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("merged_into_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_projects_merged_into_id_projects", "projects", "projects", ["merged_into_id"], ["id"], ondelete="SET NULL"
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_projects_merged_into_id_projects", "projects", type_="foreignkey")
    op.drop_column("projects", "merged_into_id")
