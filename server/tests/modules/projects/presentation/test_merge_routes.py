"""Merging two missions through the API: a manager's gesture."""

from collections.abc import Iterator

import pytest
from httpx import ASGITransport, AsyncClient

from src.core.config import get_settings
from src.core.database import get_db
from src.main import app
from src.modules.auth.presentation.dependencies import get_current_user
from src.modules.projects.application.use_cases.merge_project import MergeProjectUseCase
from src.modules.projects.domain.entities.project import (
    Project,
    ProjectKind,
    ProjectStatus,
)
from src.modules.projects.presentation.dependencies import get_merge_project_use_case
from src.modules.users.domain.entities.user import Role, User
from tests.helpers.in_memory_repositories import (
    InMemoryActivityRepository,
    InMemoryAuditLogRepository,
    InMemoryEntryRepository,
    InMemoryProjectMergeRepository,
    InMemoryProjectRepository,
    InMemoryProjectTagRepository,
    InMemoryUserRepository,
)

API = get_settings().api_prefix


def a_user(user_id: int, role: Role) -> User:
    return User(
        id=user_id,
        entra_oid=f"oid-{user_id}",
        email=f"user{user_id}@waat.fr",
        display_name=f"User {user_id}",
        role=role,
    )


TEAMMATE = a_user(2, Role.TEAMMATE)
MANAGER = a_user(3, Role.MANAGER)


class FakeSession:
    async def commit(self) -> None:
        return None


def sign_in(user: User) -> AsyncClient:
    projects = InMemoryProjectRepository(
        [
            Project(
                id=10,
                label="Edit (doublon)",
                kind=ProjectKind.PROJECT,
                status=ProjectStatus.DEVELOPMENT,
            ),
            Project(
                id=20,
                label="Edit",
                kind=ProjectKind.PROJECT,
                status=ProjectStatus.SCOPING,
            ),
        ]
    )
    entries = InMemoryEntryRepository()
    activities = InMemoryActivityRepository()
    use_case = MergeProjectUseCase(
        users=InMemoryUserRepository([TEAMMATE, MANAGER]),
        projects=projects,
        activities=activities,
        entries=entries,
        tags=InMemoryProjectTagRepository(),
        merges=InMemoryProjectMergeRepository(entries, activities),
        audit_logs=InMemoryAuditLogRepository(),
    )
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_db] = FakeSession
    app.dependency_overrides[get_merge_project_use_case] = lambda: use_case
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


@pytest.fixture(autouse=True)
def _forget_the_overrides() -> Iterator[None]:
    yield
    app.dependency_overrides.clear()


async def test_a_manager_merges_and_reads_back_the_survivor() -> None:
    response = await sign_in(MANAGER).post(
        f"{API}/projects/10/merge", json={"into_id": 20}
    )

    assert response.status_code == 200, response.text
    assert response.json()["id"] == 20
    assert response.json()["merged_into_id"] is None


async def test_a_teammate_may_not_merge() -> None:
    response = await sign_in(TEAMMATE).post(
        f"{API}/projects/10/merge", json={"into_id": 20}
    )

    assert response.status_code == 403


async def test_merging_a_mission_into_itself_is_refused() -> None:
    response = await sign_in(MANAGER).post(
        f"{API}/projects/10/merge", json={"into_id": 10}
    )

    assert response.status_code == 422
