import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { PeopleFilters } from "./PeopleFilters";
import type { PersonLoadResponse } from "@/lib/api/generated/model";
import {
  DEFAULT_PEOPLE_FILTERS,
  NO_PEOPLE_FILTER,
  type PeopleFilters as Criteria,
  hasPeopleFilter,
} from "@/lib/people-filters";

const ALICE: PersonLoadResponse = {
  user: { id: 1, display_name: "Alice Martin", initials: "AM", team: "engineering" },
  weeks: [],
  free_days: 0,
  first_free_week: null,
};
const BOB: PersonLoadResponse = {
  ...ALICE,
  user: { id: 2, display_name: "Bob Durand", initials: "BD", team: null },
};

const bar = (filters: Criteria) => {
  const onChange = vi.fn();
  const onClear = vi.fn();
  render(
    <PeopleFilters
      people={[ALICE, BOB]}
      filters={filters}
      hasFilter={hasPeopleFilter(filters)}
      onChange={onChange}
      onClear={onClear}
      visible={1}
    />,
  );
  return { onChange, onClear };
};

describe("PeopleFilters", () => {
  it("says what the default team leaves out", () => {
    bar(DEFAULT_PEOPLE_FILTERS);

    expect(screen.getByText(/1 collaborateur sur 2/)).toBeInTheDocument();
  });

  it("says nothing of a count when nothing is filtered", () => {
    bar(NO_PEOPLE_FILTER);

    expect(screen.queryByText(/sur 2/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Effacer/ })).not.toBeInTheDocument();
  });

  it("adds a team to the ones kept", async () => {
    const { onChange } = bar(DEFAULT_PEOPLE_FILTERS);

    await userEvent.click(screen.getByRole("button", { name: /Équipe/ }));
    await userEvent.click(screen.getByRole("button", { name: "Sans équipe" }));

    expect(onChange).toHaveBeenCalledWith({ teams: ["engineering", "none"] });
  });

  it("keeps a person picked by name", async () => {
    const { onChange } = bar(NO_PEOPLE_FILTER);

    await userEvent.click(screen.getByRole("button", { name: /Collaborateurs/ }));
    await userEvent.click(screen.getByRole("button", { name: "Bob Durand" }));

    expect(onChange).toHaveBeenCalledWith({ people: ["2"] });
  });

  it("clears every criterion, the default team included", async () => {
    const { onClear } = bar(DEFAULT_PEOPLE_FILTERS);

    await userEvent.click(screen.getByRole("button", { name: /Effacer/ }));

    expect(onClear).toHaveBeenCalled();
  });
});
