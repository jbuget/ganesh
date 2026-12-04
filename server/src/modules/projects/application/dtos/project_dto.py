"""Commands acting on the mission reference list."""

from dataclasses import dataclass, field
from datetime import date
from typing import Any

from src.modules.projects.domain.entities.project import (
    ProjectCategory,
    ProjectKind,
    ProjectPriority,
    ProjectStatus,
)
from src.modules.projects.domain.entities.service_registry import (
    Criticality,
    ServiceType,
)
from src.modules.projects.domain.services.hierarchy import SubProjectPolicy


@dataclass(frozen=True)
class CreateProjectCommand:
    """Creating a project, a work package or off-project work."""

    actor_id: int
    label: str
    kind: ProjectKind
    status: ProjectStatus | None = None
    parent_id: int | None = None
    estimated_days: float | None = None


@dataclass(frozen=True)
class AttachProjectCommand:
    """Making a mission a work package of another project."""

    actor_id: int
    project_id: int
    parent_id: int


@dataclass(frozen=True)
class MergeProjectCommand:
    """Folding one mission into another, which carries on alone."""

    actor_id: int
    project_id: int
    into_id: int


@dataclass(frozen=True)
class DetachProjectCommand:
    """Making a work package a project of its own again."""

    actor_id: int
    project_id: int


@dataclass(frozen=True)
class ArchiveProjectCommand:
    """Taking a mission out of the reference list.

    `sub_projects` answers for the slices of a project cut into packages, and
    is only asked for when there are any still in the list.
    """

    actor_id: int
    project_id: int
    sub_projects: SubProjectPolicy | None = None


@dataclass(frozen=True)
class UnarchiveProjectCommand:
    """Putting a mission back into the reference list.

    It comes back alone. Packages archived with it carry their own exit date
    and are brought back one by one: guessing which ones left on their own
    account would resurrect what nobody asked for.
    """

    actor_id: int
    project_id: int


@dataclass(frozen=True)
class ChangeProjectStatusCommand:
    """Phase change. Open to the whole team, but traced."""

    actor_id: int
    project_id: int
    status: ProjectStatus


#: Marks a field absent from the command, to tell it from a deliberate null:
#: `estimated_days=None` clears the estimate, an omitted `estimated_days`
#: leaves it alone.
ABSENT: Any = object()


@dataclass(frozen=True)
class UpdateProjectCommand:
    """Changing a mission. Only the fields provided are applied."""

    actor_id: int
    project_id: int
    label: str | Any = ABSENT
    status: ProjectStatus | None | Any = ABSENT
    estimated_days: float | None | Any = ABSENT
    category: ProjectCategory | None | Any = ABSENT
    priority: ProjectPriority | None | Any = ABSENT
    go_live_date: date | None | Any = ABSENT
    monday_item_id: str | None | Any = ABSENT
    monday_subitem_id: str | None | Any = ABSENT

    # Service sheet.
    slug: str | None | Any = ABSENT
    is_published: bool | Any = ABSENT
    summary: str | None | Any = ABSENT
    criticality: Criticality | None | Any = ABSENT
    service_type: ServiceType | None | Any = ABSENT
    hosting: str | None | Any = ABSENT
    has_microsoft_entra: bool | Any = ABSENT
    team: str | None | Any = ABSENT
    slack_channel: str | None | Any = ABSENT
    production_link: str | None | Any = ABSENT
    staging_link: str | None | Any = ABSENT
    repository_link: str | None | Any = ABSENT
    documentation_link: str | None | Any = ABSENT
    project_management_link: str | None | Any = ABSENT
    monitoring_link: str | None | Any = ABSENT
    stats_page_link: str | None | Any = ABSENT
    stats_api_link: str | None | Any = ABSENT


@dataclass(frozen=True)
class ProjectImportLine:
    """One line of an import, as it comes out of a spreadsheet.

    The parent is named by its label: a Monday export knows nothing of our ids.
    """

    label: str
    kind: ProjectKind = ProjectKind.PROJECT
    status: ProjectStatus | None = ProjectStatus.EXPLORATION
    parent_label: str | None = None
    estimated_days: float | None = None
    monday_item_id: str | None = None
    monday_subitem_id: str | None = None


@dataclass(frozen=True)
class ImportProjectsCommand:
    """Bulk import of the reference list. Managers only."""

    actor_id: int
    rows: list[ProjectImportLine]


@dataclass
class ImportReport:
    """What the import did, line by line."""

    created: int = 0
    skipped: int = 0
    errors: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class DeleteProjectCommand:
    """Deleting a mission that was never used."""

    actor_id: int
    project_id: int


@dataclass(frozen=True)
class MoveProjectCommand:
    """Moving a card on the board."""

    actor_id: int
    project_id: int
    status: ProjectStatus
    position: int


@dataclass(frozen=True)
class FollowProjectCommand:
    """Marking a mission as followed, or lowering the mark.

    The same command carries both gestures: neither asks for anything but who
    makes it and on which mission.
    """

    actor_id: int
    project_id: int
