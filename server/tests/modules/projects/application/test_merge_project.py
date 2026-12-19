"""Merging two missions: the survivor carries on with both histories."""

from datetime import date

import pytest

from src.modules.audit_logs.domain.entities.audit_log import AuditAction
from src.modules.entries.domain.entities.entry import Entry
from src.modules.projects.application.dtos.project_dto import MergeProjectCommand
from src.modules.projects.application.use_cases.merge_project import MergeProjectUseCase
from src.modules.projects.domain.entities.activity import Activity
from src.modules.projects.domain.entities.project import (
    Project,
    ProjectKind,
    ProjectStatus,
)
from src.modules.projects.domain.repositories.project_tag_repository import (
    ProjectTagRepository,
)
from src.modules.users.domain.entities.user import Role, User
from src.shared.enums.work_nature import WorkNature
from src.shared.exceptions.domain_exceptions import EntityNotFoundError, ValidationError
from tests.helpers.in_memory_repositories import (
    InMemoryActivityRepository,
    InMemoryAuditLogRepository,
    InMemoryEntryRepository,
    InMemoryProjectMergeRepository,
    InMemoryProjectRepository,
    InMemoryProjectTagRepository,
    InMemoryUserRepository,
    tagged,
)

MANAGER = User(
    id=1,
    entra_oid="oid",
    email="l.chen@waat.fr",
    display_name="L. Chen",
    role=Role.MANAGER,
)
DUPLICATE, EDIT = 10, 20
DAY = date(2026, 3, 2)


def mission(id: int, label: str) -> Project:
    return Project(
        id=id, label=label, kind=ProjectKind.PROJECT, status=ProjectStatus.DEVELOPMENT
    )


def day(project_id: int, activity_id: int, value: float, on: date = DAY) -> Entry:
    return Entry(
        id=None,
        user_id=1,
        project_id=project_id,
        activity_id=activity_id,
        day=on,
        value=value,
        status_at_entry=ProjectStatus.DEVELOPMENT,
    )


class World:
    def __init__(
        self,
        projects: list[Project] | None = None,
        entries: list[Entry] | None = None,
        tags: ProjectTagRepository | None = None,
    ) -> None:
        self.projects = InMemoryProjectRepository(
            projects
            if projects is not None
            else [mission(DUPLICATE, "Edit (doublon)"), mission(EDIT, "Edit")]
        )
        self.activities = InMemoryActivityRepository(
            [
                Activity(
                    id=1,
                    project_id=DUPLICATE,
                    label="Développement",
                    nature=WorkNature.DEVELOPMENT,
                    estimated_days=10.0,
                ),
                Activity(
                    id=2,
                    project_id=DUPLICATE,
                    label="Design",
                    nature=WorkNature.DESIGN,
                    estimated_days=4.0,
                ),
                Activity(
                    id=3,
                    project_id=EDIT,
                    label="Développement",
                    nature=WorkNature.DEVELOPMENT,
                    estimated_days=30.0,
                ),
            ]
        )
        self.entries = InMemoryEntryRepository(entries or [])
        self.merges = InMemoryProjectMergeRepository(self.entries, self.activities)
        self.audit = InMemoryAuditLogRepository()
        self.use_case = MergeProjectUseCase(
            users=InMemoryUserRepository([MANAGER]),
            projects=self.projects,
            activities=self.activities,
            entries=self.entries,
            tags=tags or InMemoryProjectTagRepository(),
            merges=self.merges,
            audit_logs=self.audit,
        )

    async def merge(self, absorbed: int = DUPLICATE, into: int = EDIT) -> Project:
        return await self.use_case.execute(
            MergeProjectCommand(
                actor_id=MANAGER.id or 0, project_id=absorbed, into_id=into
            )
        )


async def test_the_absorbed_mission_leaves_the_list_pointing_at_the_survivor() -> None:
    world = World()

    await world.merge()

    absorbed = await world.projects.get_by_id(DUPLICATE)
    assert absorbed is not None
    assert absorbed.is_active is False
    assert absorbed.merged_into_id == EDIT


async def test_a_trade_both_carry_folds_and_the_other_moves_over() -> None:
    world = World()

    await world.merge()

    trades = {
        a.id: (a.project_id, a.estimated_days)
        for a in await world.activities.list_for_project(EDIT)
    }
    assert trades == {2: (EDIT, 4.0), 3: (EDIT, 40.0)}
    assert await world.activities.get_by_id(1) is None


async def test_the_days_follow_onto_the_folded_trade() -> None:
    world = World(
        entries=[day(DUPLICATE, 1, 0.5), day(DUPLICATE, 2, 1.0, date(2026, 3, 3))]
    )

    await world.merge()

    assert world.merges.carried == [(DUPLICATE, EDIT, {1: 3})]
    moved = await world.entries.list_for_project(EDIT)
    assert sorted((e.activity_id, e.value) for e in moved) == [(2, 1.0), (3, 0.5)]


async def test_a_slot_both_held_adds_up_into_one_entry() -> None:
    world = World(entries=[day(DUPLICATE, 1, 0.5), day(EDIT, 3, 0.5)])

    await world.merge()

    moved = await world.entries.list_for_project(EDIT)
    assert [(e.activity_id, e.value) for e in moved] == [(3, 1.0)]


async def test_a_slot_that_cannot_add_up_refuses_the_merge_and_moves_nothing() -> None:
    world = World(entries=[day(DUPLICATE, 1, 1.0), day(EDIT, 3, 0.5)])

    with pytest.raises(ValidationError, match="Correct them first"):
        await world.merge()

    assert world.merges.carried == []
    absorbed = await world.projects.get_by_id(DUPLICATE)
    assert absorbed is not None and absorbed.is_active


async def test_the_survivor_is_followed_if_either_was() -> None:
    duplicate = mission(DUPLICATE, "Edit (doublon)")
    duplicate.follow()
    world = World(projects=[duplicate, mission(EDIT, "Edit")])

    survivor = await world.merge()

    assert survivor.is_followed is True


async def test_too_many_tags_together_refuse_the_merge() -> None:
    tags = await tagged(
        {
            DUPLICATE: ["IA", "Frigo", "Suez", "Chronopost", "Edit"],
            EDIT: ["Data", "RH", "Paie", "Compta"],
        }
    )
    world = World(tags=tags)

    with pytest.raises(ValidationError, match="9 tags"):
        await world.merge()


async def test_the_merge_is_written_in_the_survivors_journal() -> None:
    world = World(
        entries=[day(DUPLICATE, 1, 0.5), day(DUPLICATE, 2, 1.0, date(2026, 3, 3))]
    )

    await world.merge()

    [line] = [
        log for log in world.audit.logs if log.action is AuditAction.PROJECT_MERGE
    ]
    assert line.project_id == EDIT
    assert line.old_value == "Edit (doublon)"
    assert line.payload == {"absorbed_id": DUPLICATE, "days": 1.5}


async def test_a_mission_cut_into_packages_cannot_be_absorbed() -> None:
    package = Project(
        id=30,
        label="Lot 1",
        kind=ProjectKind.WORK_PACKAGE,
        status=ProjectStatus.SCOPING,
        parent_id=DUPLICATE,
    )
    world = World(
        projects=[mission(DUPLICATE, "Edit (doublon)"), mission(EDIT, "Edit"), package]
    )

    with pytest.raises(ValidationError, match="sub-projects"):
        await world.merge()


async def test_an_unknown_survivor_is_reported() -> None:
    with pytest.raises(EntityNotFoundError):
        await World().merge(into=404)
