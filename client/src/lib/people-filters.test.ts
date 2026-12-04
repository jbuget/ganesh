import { describe, expect, it } from "vitest";

import type { PersonLoadResponse, Team } from "@/lib/api/generated/model";

import {
  DEFAULT_PEOPLE_FILTERS,
  NO_TEAM,
  filterPeople,
  hasPeopleFilter,
  personOptions,
  teamOptions,
} from "./people-filters";

function aPerson(id: number, name: string, team: Team | null): PersonLoadResponse {
  return {
    user: { id, display_name: name, initials: name.slice(0, 2), team },
    weeks: [],
    free_days: 0,
    first_free_week: null,
  };
}

const ALICE = aPerson(1, "Alice", "engineering");
const BOB = aPerson(2, "Bob", "data");
const VISITOR = aPerson(3, "Visiteur", null);
const TEAM = [ALICE, BOB, VISITOR];

function names(people: PersonLoadResponse[]): string[] {
  return people.map((person) => person.user.display_name);
}

describe("filterPeople", () => {
  it("opens on the engineering team alone", () => {
    expect(names(filterPeople(TEAM, DEFAULT_PEOPLE_FILTERS))).toEqual(["Alice"]);
  });

  it("takes nothing away when no criterion is set", () => {
    expect(names(filterPeople(TEAM, { people: [], teams: [] }))).toEqual([
      "Alice",
      "Bob",
      "Visiteur",
    ]);
  });

  it("adds up the teams it is asked for", () => {
    expect(
      names(filterPeople(TEAM, { people: [], teams: ["engineering", "data"] })),
    ).toEqual(["Alice", "Bob"]);
  });

  it("finds whoever belongs to no team when asked for them", () => {
    expect(names(filterPeople(TEAM, { people: [], teams: [NO_TEAM] }))).toEqual([
      "Visiteur",
    ]);
  });

  it("keeps the people named", () => {
    expect(names(filterPeople(TEAM, { people: ["2", "3"], teams: [] }))).toEqual([
      "Bob",
      "Visiteur",
    ]);
  });

  it("narrows by both criteria at once", () => {
    expect(names(filterPeople(TEAM, { people: ["1", "2"], teams: ["data"] }))).toEqual([
      "Bob",
    ]);
  });
});

describe("hasPeopleFilter", () => {
  it("counts the default team as a criterion, since it hides people", () => {
    expect(hasPeopleFilter(DEFAULT_PEOPLE_FILTERS)).toBe(true);
  });

  it("is false once everything is cleared", () => {
    expect(hasPeopleFilter({ people: [], teams: [] })).toBe(false);
  });
});

describe("options", () => {
  it("offers every person of the plan, by name", () => {
    expect(personOptions(TEAM).map((option) => option.label)).toEqual([
      "Alice",
      "Bob",
      "Visiteur",
    ]);
  });

  it("offers the teams, then whoever belongs to none", () => {
    expect(teamOptions().map((option) => option.label)).toEqual([
      "Data",
      "Engineering",
      "Sysnet",
      "Sans équipe",
    ]);
  });
});
