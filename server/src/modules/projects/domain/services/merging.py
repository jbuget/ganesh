"""Merging two missions into one.

Two missions declared apart sometimes turn out to be one: a duplicate typed
twice, two projects that converged. Merging says so. One mission — the
absorbed one — hands over everything it carries to the other — the survivor —
and leaves the reference list.

What the merge rewrites is the identity of the mission, never the time
declared on it: every day keeps its person, its value, its trade and the phase
it was spent in. That is why it may cross a validated month.
"""

from collections.abc import Collection, Sequence
from dataclasses import dataclass, field, replace

from src.modules.projects.domain.entities.activity import Activity
from src.modules.projects.domain.entities.project import Project
from src.modules.projects.domain.services.project_tagging import MAX_TAGS_PER_PROJECT
from src.shared.exceptions.domain_exceptions import ValidationError


def ensure_can_be_absorbed(
    absorbed: Project, survivor: Project, sub_projects: int
) -> None:
    """Refuses a merge the reference list could not read afterwards.

    The absorbed mission carries no package of its own: a project cut into
    lots would leave them to be placed somewhere, and a lot cannot carry lots.
    Detaching or merging them first says where each one goes. The survivor may
    be anything one can still book against.
    """
    if absorbed.id == survivor.id:
        raise ValidationError(f"« {absorbed.label} » cannot be merged into itself.")
    for mission in (absorbed, survivor):
        if mission.is_off_project:
            raise ValidationError(
                f"« {mission.label} » is off-project work: it is never merged."
            )
    if absorbed.merged_into_id is not None:
        raise ValidationError(f"« {absorbed.label} » is already merged.")
    if not survivor.is_active:
        raise ValidationError(
            f"« {survivor.label} » is archived: nothing can be merged into it."
        )
    if sub_projects > 0:
        raise ValidationError(
            f"« {absorbed.label} » carries sub-projects of its own: "
            "detach or merge them first."
        )
    # Its card would leave waat.tools with nobody saying so.
    if absorbed.is_published:
        raise ValidationError(
            f"« {absorbed.label} » is published in the catalogue: "
            "unpublish it before merging it."
        )


def ensure_tags_fit(absorbed: Collection[int], survivor: Collection[int]) -> None:
    """Refuses a merge that would pile more tags on the survivor than one carries.

    Choosing which to drop is the team's call, not the merge's: they are
    taken off first, and the merge goes through.
    """
    carried = len(set(absorbed) | set(survivor))
    if carried > MAX_TAGS_PER_PROJECT:
        raise ValidationError(
            f"The merged mission would carry {carried} tags, "
            f"{MAX_TAGS_PER_PROJECT} at most: take some off first."
        )


@dataclass(frozen=True)
class ActivityFold:
    """What becomes of the absorbed mission's trades.

    A trade that does not fold moves over as it is, and is named nowhere here:
    whatever `folded` leaves out follows the mission.
    """

    #: Absorbed activity → the survivor's activity of the same trade.
    folded: dict[int, int] = field(default_factory=dict)
    #: The survivor's activities whose budget grew by what was folded in.
    grown: list[Activity] = field(default_factory=list)


def fold_activities(
    absorbed: Sequence[Activity], survivor: Sequence[Activity]
) -> ActivityFold:
    """One trade once per mission: a trade both carry becomes one.

    Only active trades fold — the index holding one trade per mission is
    partial on the active ones, and an archived line is a budget somebody
    closed on purpose. Budgets add up; one left blank on one side keeps the
    other's figure rather than erasing a budget somebody set.
    """
    open_trades = {a.nature: a for a in survivor if a.is_active and a.nature}
    folded: dict[int, int] = {}
    grown: dict[int, Activity] = {}

    for activity in absorbed:
        assert activity.id is not None
        target = (
            open_trades.get(activity.nature)
            if activity.is_active and activity.nature
            else None
        )
        if target is None:
            continue
        assert target.id is not None
        folded[activity.id] = target.id
        grown[target.id] = replace(
            target,
            estimated_days=_add(
                grown.get(target.id, target).estimated_days, activity.estimated_days
            ),
        )

    return ActivityFold(folded=folded, grown=list(grown.values()))


def _add(left: float | None, right: float | None) -> float | None:
    if left is None:
        return right
    if right is None:
        return left
    return left + right
