"""The slots two merged missions both held, folded into one entry each.

A person who declared half a day on each of two duplicates, the same day and
under the same trade, ends up with two entries on one slot once the two are
one mission. They are added up — the day was worked, and the person's total
for it does not move. What cannot be added up is refused, naming the cells, so
that somebody corrects them before the merge rather than the merge guessing.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field, replace
from datetime import date

from src.modules.entries.domain.entities.entry import ALLOWED_VALUES, DayValue, Entry
from src.shared.exceptions.domain_exceptions import ValidationError

_Slot = tuple[int, int | None, date]


@dataclass(frozen=True)
class CellFold:
    #: The survivor's entries, carrying the sum of both.
    combined: list[Entry] = field(default_factory=list)
    #: The absorbed entries already counted in `combined`, to be removed.
    dropped: list[Entry] = field(default_factory=list)


def fold_cells(
    absorbed: Sequence[Entry],
    survivor: Sequence[Entry],
    folded: Mapping[int, int],
) -> CellFold:
    """Entries meeting on one slot once `folded` maps absorbed trades over."""
    held: dict[_Slot, Entry] = {(e.user_id, e.activity_id, e.day): e for e in survivor}
    combined: list[Entry] = []
    dropped: list[Entry] = []
    refused: list[str] = []

    for entry in absorbed:
        activity_id = (
            folded.get(entry.activity_id, entry.activity_id)
            if entry.activity_id is not None
            else None
        )
        other = held.get((entry.user_id, activity_id, entry.day))
        if other is None:
            continue
        total = float(other.value) + float(entry.value)
        if total not in ALLOWED_VALUES:
            refused.append(
                f"{entry.day.isoformat()} ({total:g} j, user {entry.user_id})"
            )
            continue
        if other.status_at_entry != entry.status_at_entry:
            refused.append(
                f"{entry.day.isoformat()} (two phases, user {entry.user_id})"
            )
            continue
        combined.append(replace(other, value=DayValue(total)))
        dropped.append(entry)

    if refused:
        raise ValidationError(
            "Both missions hold days that cannot be added up: "
            + ", ".join(refused)
            + ". Correct them first."
        )
    return CellFold(combined=combined, dropped=dropped)
