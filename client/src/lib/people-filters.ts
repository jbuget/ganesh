"use client";

import { useState } from "react";

import type { PersonLoadResponse } from "@/lib/api/generated/model";
import { TEAMS } from "@/lib/teams";

/** The value standing for whoever belongs to no team. */
export const NO_TEAM = "none";

/** Which diaries the « Personnes » reading keeps. */
export interface PeopleFilters {
  /** Ids of the people kept, as strings. Empty keeps everybody. */
  people: string[];
  /** Teams kept, `NO_TEAM` among them. Empty keeps every team. */
  teams: string[];
}

/**
 * The screen opens on the engineering team: the plan places build days, and
 * every other account — a guest come to ask for something, somebody from
 * another team — is a line of free capacity nobody is going to plan on.
 */
export const DEFAULT_PEOPLE_FILTERS: PeopleFilters = {
  people: [],
  teams: ["engineering"],
};

export const NO_PEOPLE_FILTER: PeopleFilters = { people: [], teams: [] };

export function hasPeopleFilter(filters: PeopleFilters): boolean {
  return filters.people.length > 0 || filters.teams.length > 0;
}

/** The diaries the criteria keep. An empty criterion takes nothing away. */
export function filterPeople(
  people: PersonLoadResponse[],
  filters: PeopleFilters,
): PersonLoadResponse[] {
  const named = new Set(filters.people);
  const teams = new Set(filters.teams);
  return people.filter(({ user }) => {
    if (named.size > 0 && !named.has(String(user.id))) return false;
    if (teams.size > 0 && !teams.has(user.team ?? NO_TEAM)) return false;
    return true;
  });
}

export function personOptions(
  people: PersonLoadResponse[],
): { value: string; label: string }[] {
  return people.map(({ user }) => ({
    value: String(user.id),
    label: user.display_name,
  }));
}

/** The teams, alphabetically, then whoever belongs to none. */
export function teamOptions(): { value: string; label: string }[] {
  return [
    ...[...TEAMS]
      .sort((a, b) => a.label.localeCompare(b.label, "fr"))
      .map(({ value, label }) => ({ value, label })),
    { value: NO_TEAM, label: "Sans équipe" },
  ];
}

/**
 * The criteria of the « Personnes » reading.
 *
 * Kept on the screen rather than in the address: they say whose diaries one
 * is looking at, not a view worth bookmarking, and the screen must open on
 * the team every time.
 */
export function usePeopleFilters() {
  const [filters, setFilters] = useState<PeopleFilters>(DEFAULT_PEOPLE_FILTERS);

  return {
    filters,
    hasFilter: hasPeopleFilter(filters),
    change: (change: Partial<PeopleFilters>) =>
      setFilters((current) => ({ ...current, ...change })),
    clear: () => setFilters(NO_PEOPLE_FILTER),
  };
}
