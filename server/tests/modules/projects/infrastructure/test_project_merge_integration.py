"""What a merged mission hands over, against a real database.

The double moves the days alone; everything else — the thread, the files and
the addresses citing them, the journal, the sets joined without duplicates,
the dependencies never pointing at themselves — is only ever moved here.
"""

from datetime import date

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.audit_logs.infrastructure.database.repositories.audit_log_repository_impl import (
    SqlAuditLogRepository,
)
from src.modules.entries.domain.entities.entry import DayValue, Entry
from src.modules.entries.infrastructure.database.repositories.entry_repository_impl import (
    SqlEntryRepository,
)
from src.modules.projects.application.dtos.project_dto import MergeProjectCommand
from src.modules.projects.application.use_cases.merge_project import MergeProjectUseCase
from src.modules.projects.domain.entities.activity import Activity
from src.modules.projects.domain.entities.project import (
    Project,
    ProjectKind,
    ProjectStatus,
)
from src.modules.projects.infrastructure.database.repositories.activity_repository_impl import (
    SqlActivityRepository,
)
from src.modules.projects.infrastructure.database.repositories.project_merge_repository_impl import (
    SqlProjectMergeRepository,
)
from src.modules.projects.infrastructure.database.repositories.project_repository_impl import (
    SqlProjectRepository,
)
from src.modules.projects.infrastructure.database.repositories.project_tag_repository_impl import (
    SqlProjectTagRepository,
)
from src.modules.users.domain.entities.user import Role, User
from src.modules.users.infrastructure.database.repositories.user_repository_impl import (
    SqlUserRepository,
)
from src.shared.enums.work_nature import WorkNature

pytestmark = pytest.mark.db


async def _mission(session: AsyncSession, label: str) -> int:
    created = await SqlProjectRepository(session).add(
        Project(
            id=None, label=label, kind=ProjectKind.PROJECT, status=ProjectStatus.SCOPING
        )
    )
    assert created.id is not None
    return created.id


async def _trade(session: AsyncSession, project_id: int) -> int:
    created = await SqlActivityRepository(session).add(
        Activity(
            id=None,
            project_id=project_id,
            label="Développement",
            nature=WorkNature.DEVELOPMENT,
        )
    )
    assert created.id is not None
    return created.id


async def _person(session: AsyncSession) -> int:
    created = await SqlUserRepository(session).add(
        User(
            id=None,
            entra_oid="merge",
            email="merge@waat.fr",
            display_name="L. Chen",
            role=Role.TEAMMATE,
        )
    )
    assert created.id is not None
    return created.id


async def _rows(session: AsyncSession, statement: str, **params: object) -> list:
    return list((await session.execute(text(statement), params)).all())


async def test_days_and_rows_of_the_month_land_on_the_folded_trade(
    db_session: AsyncSession,
) -> None:
    person = await _person(db_session)
    absorbed, survivor = await _mission(db_session, "Doublon"), await _mission(
        db_session, "Edit"
    )
    old_trade, new_trade = await _trade(db_session, absorbed), await _trade(
        db_session, survivor
    )
    await SqlEntryRepository(db_session).upsert(
        Entry(
            id=None,
            user_id=person,
            project_id=absorbed,
            activity_id=old_trade,
            day=date(2026, 3, 2),
            value=DayValue(0.5),
            status_at_entry=ProjectStatus.DEVELOPMENT,
        )
    )
    for project_id, activity_id in ((absorbed, old_trade), (survivor, new_trade)):
        await db_session.execute(
            text(
                "INSERT INTO user_missions (user_id, project_id, activity_id, month) "
                "VALUES (:u, :p, :a, '2026-03-01')"
            ),
            {"u": person, "p": project_id, "a": activity_id},
        )

    await SqlProjectMergeRepository(db_session).carry_over(
        absorbed, survivor, {old_trade: new_trade}
    )

    assert await _rows(
        db_session,
        "SELECT project_id, activity_id, value, status_at_entry FROM entries",
    ) == [(survivor, new_trade, 0.5, "DEVELOPMENT")]
    assert await _rows(
        db_session, "SELECT project_id, activity_id FROM user_missions"
    ) == [(survivor, new_trade)]


async def test_the_thread_follows_and_the_addresses_it_cites_are_rewritten(
    db_session: AsyncSession,
) -> None:
    person = await _person(db_session)
    absorbed, survivor = await _mission(db_session, "Doublon"), await _mission(
        db_session, "Edit"
    )
    await db_session.execute(
        text(
            "INSERT INTO project_updates (project_id, author_id, body, published_at) "
            "VALUES (:p, :u, :body, now())"
        ),
        {
            "p": absorbed,
            "u": person,
            "body": f"Voilà ![capture](/api/v1/projects/{absorbed}/attachments/7/content)",
        },
    )

    await SqlProjectMergeRepository(db_session).carry_over(absorbed, survivor, {})

    assert await _rows(db_session, "SELECT project_id, body FROM project_updates") == [
        (
            survivor,
            f"Voilà ![capture](/api/v1/projects/{survivor}/attachments/7/content)",
        )
    ]


async def test_people_on_both_are_listed_once(db_session: AsyncSession) -> None:
    person = await _person(db_session)
    absorbed, survivor = await _mission(db_session, "Doublon"), await _mission(
        db_session, "Edit"
    )
    for project_id in (absorbed, survivor):
        await db_session.execute(
            text(
                "INSERT INTO project_assignees (project_id, user_id, role) "
                "VALUES (:p, :u, 'CONTRIBUTOR')"
            ),
            {"p": project_id, "u": person},
        )

    await SqlProjectMergeRepository(db_session).carry_over(absorbed, survivor, {})

    assert await _rows(
        db_session, "SELECT project_id, user_id FROM project_assignees"
    ) == [(survivor, person)]


async def test_dependencies_follow_both_ways_and_never_loop(
    db_session: AsyncSession,
) -> None:
    absorbed, survivor = await _mission(db_session, "Doublon"), await _mission(
        db_session, "Edit"
    )
    upstream, downstream = await _mission(db_session, "Auth"), await _mission(
        db_session, "Portail"
    )
    for project_id, depends_on_id in (
        (absorbed, upstream),
        (absorbed, survivor),
        (downstream, absorbed),
    ):
        await db_session.execute(
            text(
                "INSERT INTO project_dependencies (project_id, depends_on_id) "
                "VALUES (:p, :d)"
            ),
            {"p": project_id, "d": depends_on_id},
        )

    await SqlProjectMergeRepository(db_session).carry_over(absorbed, survivor, {})

    assert sorted(
        await _rows(
            db_session, "SELECT project_id, depends_on_id FROM project_dependencies"
        )
    ) == sorted([(survivor, upstream), (downstream, survivor)])


async def test_the_journal_follows(db_session: AsyncSession) -> None:
    person = await _person(db_session)
    absorbed, survivor = await _mission(db_session, "Doublon"), await _mission(
        db_session, "Edit"
    )
    await db_session.execute(
        text(
            "INSERT INTO audit_log (action, actor_id, project_id, at) "
            "VALUES ('PROJECT_CREATE', :u, :p, now())"
        ),
        {"u": person, "p": absorbed},
    )

    await SqlProjectMergeRepository(db_session).carry_over(absorbed, survivor, {})

    assert await _rows(db_session, "SELECT project_id FROM audit_log") == [(survivor,)]


async def test_the_whole_merge_leaves_every_day_on_a_trade_of_the_survivor(
    db_session: AsyncSession,
) -> None:
    # The use case wired to the real repositories: each port may be right on
    # its own and the merge still leave a day booked under a trade that
    # stayed behind on the absorbed mission.

    person = await _person(db_session)
    absorbed, survivor = await _mission(db_session, "Doublon"), await _mission(
        db_session, "Edit"
    )
    folded, kept = await _trade(db_session, absorbed), await _trade(
        db_session, survivor
    )
    design = await SqlActivityRepository(db_session).add(
        Activity(id=None, project_id=absorbed, label="Design", nature=WorkNature.DESIGN)
    )
    entries = SqlEntryRepository(db_session)
    for activity_id, day in ((folded, date(2026, 3, 2)), (design.id, date(2026, 3, 3))):
        await entries.upsert(
            Entry(
                id=None,
                user_id=person,
                project_id=absorbed,
                activity_id=activity_id,
                day=day,
                value=DayValue(1.0),
                status_at_entry=ProjectStatus.SCOPING,
            )
        )

    await MergeProjectUseCase(
        users=SqlUserRepository(db_session),
        projects=SqlProjectRepository(db_session),
        activities=SqlActivityRepository(db_session),
        entries=entries,
        tags=SqlProjectTagRepository(db_session),
        merges=SqlProjectMergeRepository(db_session),
        audit_logs=SqlAuditLogRepository(db_session),
    ).execute(
        MergeProjectCommand(actor_id=person, project_id=absorbed, into_id=survivor)
    )

    assert sorted(
        await _rows(
            db_session,
            "SELECT e.project_id, a.project_id, a.id FROM entries e "
            "JOIN activities a ON a.id = e.activity_id",
        )
    ) == sorted([(survivor, survivor, kept), (survivor, survivor, design.id)])
    assert (
        await _rows(
            db_session, "SELECT id FROM activities WHERE project_id = :p", p=absorbed
        )
        == []
    )
    assert await _rows(
        db_session,
        "SELECT is_active, merged_into_id FROM projects WHERE id = :p",
        p=absorbed,
    ) == [(False, survivor)]
