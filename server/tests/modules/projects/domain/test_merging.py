"""Merging two missions: which one may absorb which, and how trades fold."""

import pytest

from src.modules.projects.domain.entities.activity import Activity
from src.modules.projects.domain.entities.project import (
    Project,
    ProjectKind,
    ProjectStatus,
)
from src.modules.projects.domain.entities.service_registry import (
    Criticality,
    ServiceType,
)
from src.modules.projects.domain.services.merging import (
    ensure_can_be_absorbed,
    ensure_tags_fit,
    fold_activities,
)
from src.shared.enums.work_nature import WorkNature
from src.shared.exceptions.domain_exceptions import ValidationError


def project(id: int, label: str = "Edit") -> Project:
    return Project(
        id=id, label=label, kind=ProjectKind.PROJECT, status=ProjectStatus.SCOPING
    )


def work_package(id: int, parent_id: int) -> Project:
    return Project(
        id=id,
        label=f"Lot {id}",
        kind=ProjectKind.WORK_PACKAGE,
        status=ProjectStatus.SCOPING,
        parent_id=parent_id,
    )


def absences() -> Project:
    return Project(id=99, label="Absences", kind=ProjectKind.OFF_PROJECT, status=None)


class TestWhatMayBeAbsorbed:
    @pytest.mark.parametrize(
        "absorbed, survivor",
        [
            (project(1), project(2)),
            (project(1), work_package(2, parent_id=3)),
            (work_package(1, parent_id=3), project(2)),
            (work_package(1, parent_id=3), work_package(2, parent_id=4)),
            (work_package(1, parent_id=2), project(2)),
        ],
    )
    def test_a_mission_with_no_package_is_absorbed_by_any_other(
        self, absorbed: Project, survivor: Project
    ) -> None:
        ensure_can_be_absorbed(absorbed, survivor=survivor, sub_projects=0)

    def test_a_project_cut_into_packages_is_refused(self) -> None:
        with pytest.raises(ValidationError, match="sub-projects"):
            ensure_can_be_absorbed(project(1), survivor=project(2), sub_projects=2)

    def test_a_mission_is_never_absorbed_by_itself(self) -> None:
        with pytest.raises(ValidationError, match="itself"):
            ensure_can_be_absorbed(project(1), survivor=project(1), sub_projects=0)

    @pytest.mark.parametrize("which", ["absorbed", "survivor"])
    def test_off_project_work_takes_no_part(self, which: str) -> None:
        absorbed, survivor = (
            (absences(), project(2))
            if which == "absorbed"
            else (project(1), absences())
        )
        with pytest.raises(ValidationError, match="off-project"):
            ensure_can_be_absorbed(absorbed, survivor=survivor, sub_projects=0)

    def test_an_archived_survivor_is_refused(self) -> None:
        survivor = project(2)
        survivor.archive()

        with pytest.raises(ValidationError, match="archived"):
            ensure_can_be_absorbed(project(1), survivor=survivor, sub_projects=0)

    def test_an_archived_mission_may_still_be_absorbed(self) -> None:
        # Tidying up a duplicate archived long ago is the commonest case.
        absorbed = project(1)
        absorbed.archive()

        ensure_can_be_absorbed(absorbed, survivor=project(2), sub_projects=0)

    def test_a_mission_already_merged_is_refused(self) -> None:
        absorbed = project(1)
        absorbed.absorb_into(3)

        with pytest.raises(ValidationError, match="already merged"):
            ensure_can_be_absorbed(absorbed, survivor=project(2), sub_projects=0)

    def test_a_published_mission_is_unpublished_first(self) -> None:
        absorbed = project(1)
        absorbed.slug = "edit"
        absorbed.summary = "Éditer."
        absorbed.criticality = Criticality.SECONDARY
        absorbed.service_type = ServiceType.TOOL
        absorbed.is_published = True

        with pytest.raises(ValidationError, match="unpublish"):
            ensure_can_be_absorbed(absorbed, survivor=project(2), sub_projects=0)


class TestTags:
    def test_the_tags_both_carry_count_once(self) -> None:
        ensure_tags_fit(absorbed={1, 2, 3, 4}, survivor={3, 4, 5, 6, 7, 8})

    def test_more_than_the_cap_is_refused(self) -> None:
        with pytest.raises(ValidationError, match="9 tags"):
            ensure_tags_fit(absorbed={1, 2, 3}, survivor={4, 5, 6, 7, 8, 9})


def activity(
    id: int,
    project_id: int,
    nature: WorkNature | None,
    estimate: float | None = None,
    active: bool = True,
) -> Activity:
    made = Activity(
        id=id,
        project_id=project_id,
        label=nature.value if nature else "Reprise",
        nature=nature,
        estimated_days=estimate,
    )
    if not active:
        made.archive()
    return made


class TestFoldingTrades:
    def test_a_trade_both_carry_becomes_one_and_its_budgets_add_up(self) -> None:
        fold = fold_activities(
            absorbed=[activity(1, 10, WorkNature.DEVELOPMENT, 10.0)],
            survivor=[activity(2, 20, WorkNature.DEVELOPMENT, 30.0)],
        )

        assert fold.folded == {1: 2}
        assert [(a.id, a.estimated_days) for a in fold.grown] == [(2, 40.0)]

    def test_a_budget_known_on_one_side_only_is_kept(self) -> None:
        # Erasing the survivor's figure because the duplicate had none would
        # lose a budget somebody set; nothing is gained by forgetting it.
        fold = fold_activities(
            absorbed=[activity(1, 10, WorkNature.DESIGN, None)],
            survivor=[activity(2, 20, WorkNature.DESIGN, 12.0)],
        )

        assert fold.grown[0].estimated_days == 12.0

    def test_two_unbudgeted_trades_stay_unbudgeted(self) -> None:
        fold = fold_activities(
            absorbed=[activity(1, 10, WorkNature.DESIGN, None)],
            survivor=[activity(2, 20, WorkNature.DESIGN, None)],
        )

        assert fold.grown[0].estimated_days is None

    def test_a_trade_the_survivor_lacks_does_not_fold(self) -> None:
        fold = fold_activities(
            absorbed=[activity(1, 10, WorkNature.DATA, 5.0)],
            survivor=[activity(2, 20, WorkNature.DEVELOPMENT, 30.0)],
        )

        assert fold.folded == {}
        assert fold.grown == []

    def test_an_archived_trade_does_not_fold(self) -> None:
        # The index holding one trade per mission only counts active ones: an
        # archived line is a budget closed on purpose, and stays closed.
        fold = fold_activities(
            absorbed=[activity(1, 10, WorkNature.DEVELOPMENT, 8.0, active=False)],
            survivor=[activity(2, 20, WorkNature.DEVELOPMENT, 30.0)],
        )

        assert fold.folded == {}
        assert fold.grown == []

    def test_a_trade_archived_on_the_survivor_does_not_absorb_an_active_one(
        self,
    ) -> None:
        fold = fold_activities(
            absorbed=[activity(1, 10, WorkNature.DEVELOPMENT, 8.0)],
            survivor=[activity(2, 20, WorkNature.DEVELOPMENT, 30.0, active=False)],
        )

        assert fold.folded == {}

    def test_a_line_carrying_no_trade_does_not_fold(self) -> None:
        fold = fold_activities(
            absorbed=[activity(1, 10, None)],
            survivor=[activity(2, 20, None)],
        )

        assert fold.folded == {}
