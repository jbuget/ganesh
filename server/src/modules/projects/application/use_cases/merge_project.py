"""Merging two missions: one absorbs the other, which leaves the list."""

from src.modules.audit_logs.domain.entities.audit_log import AuditAction, AuditLog
from src.modules.audit_logs.domain.repositories.audit_log_repository import (
    AuditLogRepository,
)
from src.modules.entries.domain.repositories.entry_repository import EntryRepository
from src.modules.entries.domain.services.cell_folding import fold_cells
from src.modules.projects.application.dtos.project_dto import MergeProjectCommand
from src.modules.projects.domain.entities.project import Project
from src.modules.projects.domain.repositories.activity_repository import (
    ActivityRepository,
)
from src.modules.projects.domain.repositories.project_merge_repository import (
    ProjectMergeRepository,
)
from src.modules.projects.domain.repositories.project_repository import (
    ProjectRepository,
)
from src.modules.projects.domain.repositories.project_tag_repository import (
    ProjectTagRepository,
)
from src.modules.projects.domain.services.merging import (
    ensure_can_be_absorbed,
    ensure_tags_fit,
    fold_activities,
)
from src.modules.users.domain.repositories.user_repository import UserRepository
from src.shared.exceptions.domain_exceptions import EntityNotFoundError


class MergeProjectUseCase:
    """Folds a mission into another, which carries on with both histories.

    Days, trades, thread, files and journal all move to the survivor; the
    absorbed mission stays behind archived, pointing at it. Validated months
    are crossed on purpose: nobody's day changes value, trade or phase — only
    the name of the mission it was spent on.
    """

    def __init__(
        self,
        users: UserRepository,
        projects: ProjectRepository,
        activities: ActivityRepository,
        entries: EntryRepository,
        tags: ProjectTagRepository,
        merges: ProjectMergeRepository,
        audit_logs: AuditLogRepository,
    ) -> None:
        self._users = users
        self._projects = projects
        self._activities = activities
        self._entries = entries
        self._tags = tags
        self._merges = merges
        self._audit_logs = audit_logs

    async def execute(self, command: MergeProjectCommand) -> Project:
        if await self._users.get_by_id(command.actor_id) is None:
            raise EntityNotFoundError("The user cannot be found.")

        absorbed = await self._projects.get_by_id(command.project_id)
        if absorbed is None:
            raise EntityNotFoundError("The mission cannot be found.")
        survivor = await self._projects.get_by_id(command.into_id)
        if survivor is None:
            raise EntityNotFoundError("The mission to merge into cannot be found.")
        assert absorbed.id is not None and survivor.id is not None

        sub_projects = await self._projects.list_children(absorbed.id)
        ensure_can_be_absorbed(
            absorbed, survivor=survivor, sub_projects=len(sub_projects)
        )
        ensure_tags_fit(
            absorbed={
                t.id for t in await self._tags.list_for_project(absorbed.id) if t.id
            },
            survivor={
                t.id for t in await self._tags.list_for_project(survivor.id) if t.id
            },
        )

        trades = fold_activities(
            absorbed=await self._activities.list_for_project(absorbed.id),
            survivor=await self._activities.list_for_project(survivor.id),
        )
        absorbed_days = await self._entries.list_for_project(absorbed.id)
        cells = fold_cells(
            absorbed=absorbed_days,
            survivor=await self._entries.list_for_project(survivor.id),
            folded=trades.folded,
        )

        # One person holds one entry per slot: what meets is settled before
        # anything moves.
        for entry in cells.combined:
            await self._entries.upsert(entry)
        for entry in cells.dropped:
            await self._entries.delete(
                entry.user_id, entry.project_id, entry.activity_id, entry.day
            )

        await self._merges.carry_over(absorbed.id, survivor.id, trades.folded)

        for activity_id in trades.folded:
            await self._activities.delete(activity_id)
        for activity in trades.grown:
            await self._activities.update(activity)

        survivor.is_followed = survivor.is_followed or absorbed.is_followed
        absorbed.absorb_into(survivor.id)
        await self._projects.update(absorbed)
        await self._projects.update(survivor)

        # Written after the journal moved, so it reads on the survivor's —
        # the one tab where both histories now are.
        await self._audit_logs.add(
            AuditLog(
                action=AuditAction.PROJECT_MERGE,
                actor_id=command.actor_id,
                project_id=survivor.id,
                old_value=absorbed.label,
                new_value=survivor.label,
                payload={
                    "absorbed_id": absorbed.id,
                    "days": sum(float(e.value) for e in absorbed_days),
                },
            )
        )
        return survivor
