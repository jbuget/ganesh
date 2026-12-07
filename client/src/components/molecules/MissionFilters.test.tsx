import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { MissionFilters } from "./MissionFilters";
import { NO_FILTER, type MissionFilters as Criteria } from "@/lib/mission-filters";

vi.mock("@/lib/api/queries", () => ({
  useTeammates: () => ({
    teammates: [
      { id: 3, display_name: "Nino Bosc", initials: "NB", team: "engineering" },
      { id: 4, display_name: "Lina Roux", initials: "LR", team: null },
      { id: 5, display_name: "Ada Sol", initials: "AS", team: "sysnet" },
    ],
  }),
  useTags: () => ({
    tags: [
      { id: 7, name: "Chronopost", color: "violet", project_count: 4 },
      { id: 8, name: "Suez", color: "red", project_count: 2 },
    ],
  }),
}));

const bar = (over: Partial<Criteria> = {}, props: Record<string, unknown> = {}) => {
  const filters = { ...NO_FILTER, ...over };
  const onChange = vi.fn();
  const onClear = vi.fn();
  render(
    <MissionFilters
      filters={filters}
      hasFilter={
        filters.name !== "" ||
        filters.phases.length > 0 ||
        filters.categories.length > 0 ||
        filters.priorities.length > 0 ||
        filters.contributors.length > 0 ||
        filters.types.length > 0 ||
        filters.states.length > 0
      }
      onChange={onChange}
      onClear={onClear}
      visible={3}
      total={12}
      {...props}
    />,
  );
  return { onChange, onClear };
};

describe("MissionFilters", () => {
  /**
   * The kanban offers nothing there, the reference list puts the choice of
   * columns in it: the bar holds the place without knowing what goes in it.
   */
  it("hangs what the screen gives it at the far end of the bar", () => {
    bar({}, { trailing: <button type="button">Colonnes</button> });

    expect(screen.getByRole("button", { name: "Colonnes" })).toBeInTheDocument();
  });

  it("offers every criterion the two mission screens share", () => {
    bar();

    expect(screen.getByLabelText("Rechercher un projet")).toBeInTheDocument();
    [
      "Phase",
      "Catégorie",
      "Département",
      "Priorité",
      "Intervenants",
      "Type",
      "Publication",
      "État",
    ].forEach((criterion) => {
      expect(
        screen.getByRole("button", { name: new RegExp(criterion) }),
      ).toBeInTheDocument();
    });
  });

  it("reports the search typed", () => {
    const { onChange } = bar();

    fireEvent.change(screen.getByLabelText("Rechercher un projet"), {
      target: { value: "portail" },
    });

    expect(onChange).toHaveBeenCalledWith({ name: "portail" });
  });

  it("reports a ticked phase", () => {
    const { onChange } = bar();

    fireEvent.click(screen.getByRole("button", { name: /Phase/ }));
    fireEvent.click(screen.getByRole("button", { name: "Réalisation" }));

    expect(onChange).toHaveBeenCalledWith({ phases: ["development"] });
  });

  it("reports a ticked contributor, by their id", () => {
    const { onChange } = bar();

    fireEvent.click(screen.getByRole("button", { name: /Intervenants/ }));
    fireEvent.click(screen.getByRole("button", { name: /Nino Bosc/ }));

    expect(onChange).toHaveBeenCalledWith({ contributors: [3] });
  });

  it("narrows the contributors to the name typed", () => {
    bar();

    fireEvent.click(screen.getByRole("button", { name: /Intervenants/ }));
    expect(screen.getByLabelText("Rechercher un collaborateur")).toHaveFocus();
    fireEvent.change(screen.getByLabelText("Rechercher un collaborateur"), {
      target: { value: "bosc" },
    });
    expect(screen.getByRole("button", { name: /Nino Bosc/ })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Rechercher un collaborateur"), {
      target: { value: "zzz" },
    });
    expect(screen.queryByRole("button", { name: /Nino Bosc/ })).not.toBeInTheDocument();
  });

  it("offers as contributors the information systems' people alone", () => {
    bar();

    fireEvent.click(screen.getByRole("button", { name: /Intervenants/ }));

    expect(screen.getByRole("button", { name: /Nino Bosc/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ada Sol/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Lina Roux/ })).toBeNull();
  });

  it("tells projects from sub-projects", () => {
    const { onChange } = bar();

    fireEvent.click(screen.getByRole("button", { name: /Type/ }));
    fireEvent.click(screen.getByRole("button", { name: "Sous-projets" }));

    expect(onChange).toHaveBeenCalledWith({ types: ["work_package"] });
  });

  it("reports a ticked priority", () => {
    const { onChange } = bar();

    fireEvent.click(screen.getByRole("button", { name: /Priorité/ }));
    fireEvent.click(screen.getByRole("button", { name: "Critique" }));

    expect(onChange).toHaveBeenCalledWith({ priorities: ["critical"] });
  });

  it("reports a ticked department", () => {
    const { onChange } = bar();

    fireEvent.click(screen.getByRole("button", { name: /Département/ }));
    fireEvent.click(screen.getByRole("button", { name: "Copropriété" }));

    expect(onChange).toHaveBeenCalledWith({ departments: ["condominium"] });
  });

  it("reports a ticked tag, by its id", () => {
    const { onChange } = bar();

    fireEvent.click(screen.getByRole("button", { name: /Tag/ }));
    fireEvent.click(screen.getByRole("button", { name: "Chronopost" }));

    expect(onChange).toHaveBeenCalledWith({ tags: [7] });
  });

  it("keeps the tags already ticked when another is added", () => {
    const { onChange } = bar({ tags: [7] });

    fireEvent.click(screen.getByRole("button", { name: /Tag/ }));
    fireEvent.click(screen.getByRole("button", { name: "Suez" }));

    expect(onChange).toHaveBeenCalledWith({ tags: [7, 8] });
  });

  it("asks nothing about tags on a screen that does not offer the question", () => {
    bar({}, { criteria: ["name", "phases"] });

    expect(screen.queryByRole("button", { name: /Tag/ })).not.toBeInTheDocument();
  });

  /** Tending the catalogue: which missions still have no service sheet. */
  it("offers to look at the missions with no service sheet", () => {
    const { onChange } = bar();

    fireEvent.click(screen.getByRole("button", { name: /Publication/ }));
    fireEvent.click(screen.getByRole("button", { name: "Non publiées" }));

    expect(onChange).toHaveBeenCalledWith({ publications: ["unpublished"] });
  });

  it("offers to look at archived missions", () => {
    const { onChange } = bar();

    fireEvent.click(screen.getByRole("button", { name: /État/ }));
    fireEvent.click(screen.getByRole("button", { name: "Archivées" }));

    expect(onChange).toHaveBeenCalledWith({ states: ["archived"] });
  });

  it("offers to clear only when there is something to clear", () => {
    bar();

    expect(screen.queryByRole("button", { name: "Effacer" })).toBeNull();
  });

  it("clears every criterion in one click", () => {
    const { onClear } = bar({ name: "portail" });

    fireEvent.click(screen.getByRole("button", { name: "Effacer" }));

    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("says what is seen against what the screen carries", () => {
    bar({ phases: ["scoping"] });

    expect(screen.getByRole("status")).toHaveTextContent("3 projets sur 12");
  });

  /**
   * The roadmap is shown to a committee: it asks about phases and axes, never
   * about the catalogue. One bar, three screens, no copy of it anywhere.
   */
  it("asks only the questions the screen offers", () => {
    bar({}, { criteria: ["phases", "categories"] });

    expect(screen.getByRole("button", { name: /Phase/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Catégorie/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Publication/ })).toBeNull();
    expect(screen.queryByLabelText("Rechercher un projet")).toBeNull();
  });

  /**
   * A screen narrowing on the server no longer holds the unfiltered total:
   * « 8 sur 8 » would be a figure invented to fill the place of the real one.
   */
  it("says nothing of a count the screen did not give it", () => {
    bar({ phases: ["development"] }, { visible: undefined, total: undefined });

    expect(screen.queryByText(/sur/)).toBeNull();
    expect(screen.getByRole("button", { name: /Effacer/ })).toBeInTheDocument();
  });

  it("announces itself as a search group", () => {
    bar();

    expect(
      screen.getByRole("search", { name: "Filtrer les projets" }),
    ).toBeInTheDocument();
  });

  describe("Suivi", () => {
    it("keeps only the followed missions when the switch is turned on", () => {
      const { onChange } = bar();
      fireEvent.click(screen.getByRole("switch", { name: "Suivis uniquement" }));
      expect(onChange).toHaveBeenCalledWith({ follows: ["followed"] });
    });

    it("lifts the filter when the switch is turned off", () => {
      const { onChange } = bar({ follows: ["followed"] });
      fireEvent.click(screen.getByRole("switch", { name: "Suivis uniquement" }));
      expect(onChange).toHaveBeenCalledWith({ follows: [] });
    });
  });
});
