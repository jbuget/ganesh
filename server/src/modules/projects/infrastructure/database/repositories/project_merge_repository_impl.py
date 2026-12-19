"""SQL implementation of the ProjectMergeRepository port.

Written in plain statements rather than through the ORM: every one of them
moves a set of rows in one go, and loading a mission's year of entries into
memory to change one column on each would be the slow way to say the same.
Enumeration columns hold member names, so nothing here compares against one.
"""

from collections.abc import Mapping

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.projects.domain.repositories.project_merge_repository import (
    ProjectMergeRepository,
)

#: Rows whose only tie to the mission is a column: they follow it as they are.
_MOVED = (
    ("project_updates", "project_id"),
    ("project_attachments", "project_id"),
    ("audit_log", "project_id"),
    ("requests", "converted_project_id"),
)

#: Sets a mission carries as members: the survivor takes the ones it lacked.
_JOINED = (
    ("user_missions", ("user_id", "activity_id", "month")),
    ("project_assignees", ("user_id", "role")),
    ("tag_links", ("tag_id",)),
    ("project_departments", ("department",)),
)

#: Where a message cites a file: the address carries the mission's id.
_CITING = ("project_updates", "project_update_comments")


class SqlProjectMergeRepository(ProjectMergeRepository):
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def carry_over(
        self, absorbed_id: int, survivor_id: int, folded: Mapping[int, int]
    ) -> None:
        ids = {"absorbed": absorbed_id, "survivor": survivor_id}

        # Onto the survivor's trade first, while the rows still sit on the
        # absorbed mission: no slot of the survivor's can be met on the way.
        for table in ("entries", "user_missions"):
            for source, target in folded.items():
                await self._run(
                    f"UPDATE {table} SET activity_id = :target "
                    "WHERE project_id = :absorbed AND activity_id = :source",
                    {**ids, "source": source, "target": target},
                )
        await self._run(
            "UPDATE entries SET project_id = :survivor WHERE project_id = :absorbed",
            ids,
        )
        # Every trade but the folded ones, which are empty by now and go.
        await self._run(
            "UPDATE activities SET project_id = :survivor "
            "WHERE project_id = :absorbed AND NOT (id = ANY(:folded))",
            {**ids, "folded": list(folded)},
        )

        for table, column in _MOVED:
            await self._run(
                f"UPDATE {table} SET {column} = :survivor WHERE {column} = :absorbed",
                ids,
            )

        for table, columns in _JOINED:
            listed = ", ".join(columns)
            await self._run(
                f"INSERT INTO {table} (project_id, {listed}) "
                f"SELECT :survivor, {listed} FROM {table} "
                "WHERE project_id = :absorbed ON CONFLICT DO NOTHING",
                ids,
            )
            await self._run(f"DELETE FROM {table} WHERE project_id = :absorbed", ids)

        await self._carry_dependencies(ids)

        # The address an update cites a file at names the mission. The file
        # moved, so the address follows: this rewrites our own link, never a
        # word anybody wrote.
        for table in _CITING:
            await self._run(
                f"UPDATE {table} SET body = replace(body, :old, :new) "
                "WHERE strpos(body, :old) > 0",
                {
                    "old": f"/api/v1/projects/{absorbed_id}/attachments/",
                    "new": f"/api/v1/projects/{survivor_id}/attachments/",
                },
            )

        await self._session.flush()

    async def _carry_dependencies(self, ids: dict[str, int]) -> None:
        """Both ways, and never onto the survivor itself."""
        await self._run(
            "INSERT INTO project_dependencies (project_id, depends_on_id) "
            "SELECT :survivor, depends_on_id FROM project_dependencies "
            "WHERE project_id = :absorbed AND depends_on_id <> :survivor "
            "UNION "
            "SELECT project_id, :survivor FROM project_dependencies "
            "WHERE depends_on_id = :absorbed AND project_id <> :survivor "
            "ON CONFLICT DO NOTHING",
            ids,
        )
        await self._run(
            "DELETE FROM project_dependencies "
            "WHERE project_id = :absorbed OR depends_on_id = :absorbed",
            ids,
        )

    async def _run(self, statement: str, params: Mapping[str, object]) -> None:
        await self._session.execute(text(statement), dict(params))
