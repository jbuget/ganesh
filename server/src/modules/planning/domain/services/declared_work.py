"""What each person has already declared, week by week and mission by mission.

The projection only needs to know how much room a day still leaves; whoever
reads a person's week needs to know on what it went. Leave, a forecast entered
by hand and a day already delivered are all named here, since a week full of
holidays and a week full of one mission do not call for the same decision.
"""

from collections.abc import Iterable
from datetime import date

from src.modules.entries.domain.entities.entry import Entry
from src.modules.planning.domain.entities.capacity import week_of
from src.modules.planning.domain.entities.workload_plan import WeekShare


def declared_by_week(
    entries: Iterable[Entry],
) -> dict[int, dict[date, tuple[WeekShare, ...]]]:
    """Each person's declared days, per week and per mission.

    A mission reads as one line whatever trades its days were booked under,
    and the one taking most of the week comes first.
    """
    totals: dict[int, dict[date, dict[int, float]]] = {}
    for entry in entries:
        week = totals.setdefault(entry.user_id, {}).setdefault(week_of(entry.day), {})
        week[entry.project_id] = week.get(entry.project_id, 0.0) + float(entry.value)

    return {
        user_id: {
            week: tuple(
                WeekShare(project_id=project_id, days=round(days, 2))
                for project_id, days in sorted(
                    missions.items(), key=lambda item: (-item[1], item[0])
                )
            )
            for week, missions in weeks.items()
        }
        for user_id, weeks in totals.items()
    }
