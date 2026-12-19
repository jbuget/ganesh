"""Two missions merged: the days both carried on one slot become one entry."""

from datetime import date

import pytest

from src.modules.entries.domain.entities.entry import Entry
from src.modules.entries.domain.services.cell_folding import fold_cells
from src.modules.projects.domain.entities.project import ProjectStatus
from src.shared.exceptions.domain_exceptions import ValidationError

DAY = date(2026, 3, 2)
ABSORBED, SURVIVOR = 10, 20


def entry(
    project_id: int,
    activity_id: int | None,
    value: float,
    user_id: int = 1,
    day: date = DAY,
    status: ProjectStatus | None = ProjectStatus.DEVELOPMENT,
) -> Entry:
    return Entry(
        id=None,
        user_id=user_id,
        project_id=project_id,
        activity_id=activity_id,
        day=day,
        value=value,
        status_at_entry=status,
    )


def test_entries_meeting_on_no_slot_move_over_untouched() -> None:
    fold = fold_cells(
        absorbed=[entry(ABSORBED, 1, 0.5), entry(ABSORBED, 1, 1.0, user_id=2)],
        survivor=[entry(SURVIVOR, 2, 0.5, day=date(2026, 3, 3))],
        folded={1: 2},
    )

    assert fold.combined == []
    assert fold.dropped == []


def test_two_halves_on_one_slot_become_a_whole_day() -> None:
    absorbed = entry(ABSORBED, 1, 0.5)

    fold = fold_cells(
        absorbed=[absorbed], survivor=[entry(SURVIVOR, 2, 0.5)], folded={1: 2}
    )

    assert [(e.project_id, e.activity_id, e.value) for e in fold.combined] == [
        (SURVIVOR, 2, 1.0)
    ]
    assert fold.dropped == [absorbed]


def test_a_trade_that_moved_over_keeps_its_own_slot() -> None:
    # Activity 1 was not folded: its entries land on activity 1, which the
    # survivor never held, so nothing meets.
    fold = fold_cells(
        absorbed=[entry(ABSORBED, 1, 1.0)],
        survivor=[entry(SURVIVOR, 2, 1.0)],
        folded={},
    )

    assert fold.combined == []


def test_lines_carrying_no_trade_meet_on_the_mission_alone() -> None:
    fold = fold_cells(
        absorbed=[entry(ABSORBED, None, 0.25)],
        survivor=[entry(SURVIVOR, None, 0.5)],
        folded={},
    )

    assert [e.value for e in fold.combined] == [0.75]


def test_more_than_a_day_on_one_slot_is_refused_naming_it() -> None:
    with pytest.raises(ValidationError, match="2026-03-02"):
        fold_cells(
            absorbed=[entry(ABSORBED, 1, 1.0)],
            survivor=[entry(SURVIVOR, 2, 0.5)],
            folded={1: 2},
        )


def test_two_phases_on_one_slot_are_refused() -> None:
    # One entry carries one phase: adding them up would rewrite the phase of
    # half a day, and that is the one fact the merge must not touch.
    with pytest.raises(ValidationError, match="phase"):
        fold_cells(
            absorbed=[entry(ABSORBED, 1, 0.5, status=ProjectStatus.SCOPING)],
            survivor=[entry(SURVIVOR, 2, 0.5)],
            folded={1: 2},
        )
