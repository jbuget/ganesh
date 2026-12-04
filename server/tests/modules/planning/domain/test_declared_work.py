"""What each person has already declared, week by week and mission by mission."""

from datetime import date

from src.modules.entries.domain.entities.entry import DayValue, Entry
from src.modules.planning.domain.services.declared_work import declared_by_week

MONDAY = date(2026, 9, 14)
TUESDAY = date(2026, 9, 15)
NEXT_MONDAY = date(2026, 9, 21)

ALICE = 1
BOB = 2


def an_entry(
    project_id: int, day: date, user_id: int = ALICE, value: float = 1.0
) -> Entry:
    return Entry(
        id=None,
        user_id=user_id,
        project_id=project_id,
        activity_id=None,
        day=day,
        value=DayValue(value),
    )


def shares(declared, user_id: int, week: date) -> list[tuple[int, float]]:
    return [(s.project_id, s.days) for s in declared[user_id][week]]


def test_the_days_of_one_week_on_one_mission_are_added_up() -> None:
    declared = declared_by_week(
        [an_entry(10, MONDAY), an_entry(10, TUESDAY, value=0.5)]
    )

    assert shares(declared, ALICE, MONDAY) == [(10, 1.5)]


def test_two_activities_of_one_mission_read_as_one_mission() -> None:
    """The plan reasons in missions: the trade a day was booked under is the
    grid's business, not the diary's."""
    declared = declared_by_week([an_entry(10, MONDAY), an_entry(10, MONDAY, value=0.5)])

    assert shares(declared, ALICE, MONDAY) == [(10, 1.5)]


def test_a_day_is_counted_in_the_week_it_falls_in() -> None:
    declared = declared_by_week([an_entry(10, MONDAY), an_entry(10, NEXT_MONDAY)])

    assert (shares(declared, ALICE, MONDAY), shares(declared, ALICE, NEXT_MONDAY)) == (
        [(10, 1.0)],
        [(10, 1.0)],
    )


def test_the_mission_that_takes_most_of_the_week_comes_first() -> None:
    declared = declared_by_week(
        [an_entry(10, MONDAY), an_entry(20, TUESDAY), an_entry(20, MONDAY, value=0.5)]
    )

    assert shares(declared, ALICE, MONDAY) == [(20, 1.5), (10, 1.0)]


def test_each_person_reads_their_own_diary() -> None:
    declared = declared_by_week(
        [an_entry(10, MONDAY), an_entry(20, MONDAY, user_id=BOB)]
    )

    assert shares(declared, BOB, MONDAY) == [(20, 1.0)]
