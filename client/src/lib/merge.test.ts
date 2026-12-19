import { describe, expect, it } from "vitest";

import type { ProjectResponse } from "@/lib/api/generated/model";
import { mergeCandidates, mergeRefusal } from "@/lib/merge";

function mission(
  id: number,
  label: string,
  overrides: Partial<ProjectResponse> = {},
): ProjectResponse {
  return {
    id,
    label,
    kind: "project",
    parent_id: null,
    is_active: true,
    ...overrides,
  } as ProjectResponse;
}

const everything = () => true;

describe("mergeCandidates", () => {
  it("offers projects and work packages, never itself nor off-project work", () => {
    const projects = [
      mission(1, "Edit (doublon)"),
      mission(2, "Edit"),
      mission(3, "Lot 2", { kind: "work_package", parent_id: 2 }),
      mission(4, "Absences", { kind: "off_project" }),
      mission(5, "Ancien", { is_active: false }),
    ];

    expect(mergeCandidates(projects, 1, everything)).toEqual([
      { id: 2, name: "Edit" },
      { id: 3, name: "Edit › Lot 2" },
    ]);
  });

  it("searches the name as it is shown, its project included", () => {
    const projects = [
      mission(2, "Edit"),
      mission(3, "Lot 2", { kind: "work_package", parent_id: 2 }),
      mission(6, "Portail"),
    ];

    expect(
      mergeCandidates(projects, 1, (name) => name.includes("Edit")).map((c) => c.id),
    ).toEqual([2, 3]);
  });
});

describe("mergeRefusal", () => {
  it("names the days that do not add up, in French dates", () => {
    expect(
      mergeRefusal(
        "Both missions hold days that cannot be added up: 2026-03-02 (1.5 j, user 4), " +
          "2026-03-02 (two phases, user 7). Correct them first.",
      ),
    ).toContain(": 02/03/2026. Corrigez");
  });

  it("says the tags would be too many", () => {
    expect(
      mergeRefusal(
        "The merged mission would carry 9 tags, 8 at most: take some off first.",
      ),
    ).toBe(
      "Ensemble, les deux projets porteraient plus de 8 tags. Retirez-en d'abord.",
    );
  });

  it("falls back on the API's words", () => {
    expect(mergeRefusal("« Edit » is already merged.")).toBe(
      "La fusion a été refusée : « Edit » is already merged.",
    );
  });
});
