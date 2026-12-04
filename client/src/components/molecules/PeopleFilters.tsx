"use client";

import { ClearFilters } from "@/components/atoms/ClearFilters";
import { FilterSelect } from "@/components/atoms/FilterSelect";
import { FilteredCount } from "@/components/atoms/FilteredCount";
import type { PersonLoadResponse } from "@/lib/api/generated/model";
import {
  type PeopleFilters as Criteria,
  personOptions,
  teamOptions,
} from "@/lib/people-filters";

interface PeopleFiltersProps {
  people: PersonLoadResponse[];
  filters: Criteria;
  hasFilter: boolean;
  onChange: (change: Partial<Criteria>) => void;
  onClear: () => void;
  /** Diaries shown. */
  visible: number;
}

/**
 * The filter bar of the « Personnes » reading.
 *
 * It reads like every other bar of the application: an empty criterion takes
 * nothing away, and the count on the right says what is seen against what
 * could be — the screen opens on one team, and must say so.
 */
export function PeopleFilters({
  people,
  filters,
  hasFilter,
  onChange,
  onClear,
  visible,
}: PeopleFiltersProps) {
  return (
    <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2">
      <div role="search" aria-label="Filtrer les collaborateurs" className="contents">
        <FilterSelect
          label="Équipe"
          options={teamOptions()}
          values={filters.teams}
          onChange={(teams) => onChange({ teams })}
        />

        <FilterSelect
          label="Collaborateurs"
          options={personOptions(people)}
          values={filters.people}
          onChange={(values) => onChange({ people: values })}
          search="Rechercher un collaborateur"
        />

        {hasFilter && <ClearFilters onClear={onClear} />}
      </div>

      <div className="ml-auto flex items-center gap-4">
        {hasFilter && (
          <FilteredCount
            visible={visible}
            total={people.length}
            one="collaborateur"
            many="collaborateurs"
          />
        )}
      </div>
    </div>
  );
}
