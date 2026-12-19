"""Port for handing a mission's records over to the one absorbing it."""

from abc import ABC, abstractmethod
from collections.abc import Mapping


class ProjectMergeRepository(ABC):
    """Moves, in one go, everything a merged mission carries.

    The decisions are taken before it is called — which trades fold, which
    slots add up, whether the tags fit. What is left is bookkeeping across a
    dozen tables, and a dozen ports each moving its own rows would spell out
    the same gesture a dozen times.
    """

    @abstractmethod
    async def carry_over(
        self, absorbed_id: int, survivor_id: int, folded: Mapping[int, int]
    ) -> None:
        """Hands the absorbed mission's records to the survivor.

        Moved: the declared days and the rows of the months (onto the folded
        trade where `folded` names one), the trades `folded` leaves out, the
        thread and its files, the journal, and the request it was converted
        from. A folded trade is only emptied here: the caller removes it. Joined:
        the people on it, its tags, its departments and its dependencies, both
        ways, a mission never depending on itself. Left where they are: the
        catalogue sheet, the phases reached and every scalar field — the
        survivor's answer stands.

        The slots `fold_cells` added up must be settled before: one person
        holds one entry per slot, and the move does not decide between two.
        """
        ...
