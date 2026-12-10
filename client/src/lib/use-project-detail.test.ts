import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

import { getListTagsQueryKey } from "@/lib/api/generated/tags/tags";
import { useProjectDetail } from "./use-project-detail";

const api = vi.hoisted(() => ({
  getProjectDetail: vi.fn(),
  archiveProject: vi.fn(),
  unarchiveProject: vi.fn(),
  updateProject: vi.fn(),
  updateProjectDetail: vi.fn(),
  updateProjectDescription: vi.fn(),
  changeProjectStatus: vi.fn(),
  addProjectLink: vi.fn(),
  removeProjectLink: vi.fn(),
  createProject: vi.fn(),
  mergeProject: vi.fn(),
}));

const reader = vi.hoisted(() => ({ role: "TEAMMATE" }));

const tagging = vi.hoisted(() => ({
  tagProject: vi.fn(),
  untagProject: vi.fn(),
}));

const cache = vi.hoisted(() => ({ invalidateQueries: vi.fn() }));

vi.mock("@/lib/api/generated/projects/projects", () => api);
vi.mock("@/lib/api/generated/tags/tags", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/generated/tags/tags")>()),
  ...tagging,
}));
vi.mock("@/lib/api/queries", () => ({
  useCurrentUser: () => ({ user: { role: reader.role } }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => cache,
}));

beforeEach(() => {
  vi.clearAllMocks();
  for (const call of [...Object.values(api), ...Object.values(tagging)]) {
    call.mockResolvedValue({ data: {} });
  }
  cache.invalidateQueries.mockResolvedValue(undefined);
  api.getProjectDetail.mockResolvedValue({ data: { project: { id: 7 } } });
  reader.role = "TEAMMATE";
});

async function sheet(onWrite?: () => void | Promise<void>) {
  const { result } = renderHook(() => useProjectDetail(7, onWrite));
  await waitFor(() => expect(result.current.detail).not.toBeNull());
  return result;
}

describe("useProjectDetail", () => {
  /**
   * The panel opens over a table that already shows the same mission. Whatever
   * one changes here, the row behind must say it too: a phase, a priority, a
   * link added, an archiving. The screen is told after every write, and it is
   * the only thing that keeps the two from drifting apart.
   */
  it.each([
    [
      "the phase",
      (s: Awaited<ReturnType<typeof sheet>>) => s.current.changePhase("scoping"),
    ],
    [
      "a field",
      (s: Awaited<ReturnType<typeof sheet>>) =>
        s.current.updateFields({ priority: "high" }),
    ],
    [
      "the label",
      (s: Awaited<ReturnType<typeof sheet>>) => s.current.rename("Portail"),
    ],
    [
      "the sheet",
      (s: Awaited<ReturnType<typeof sheet>>) =>
        s.current.saveSheet(["operations"], "Nino"),
    ],
    [
      "the description",
      (s: Awaited<ReturnType<typeof sheet>>) =>
        s.current.saveDescription("## Problème"),
    ],
    [
      "a link added",
      (s: Awaited<ReturnType<typeof sheet>>) =>
        s.current.addLink("Le dépôt", "https://github.com/waat", null),
    ],
    [
      "a link removed",
      (s: Awaited<ReturnType<typeof sheet>>) => s.current.removeLink(3),
    ],
    [
      "a sub-project added",
      (s: Awaited<ReturnType<typeof sheet>>) => s.current.addSubProject("Reprise"),
    ],
    [
      "a tag put on",
      (s: Awaited<ReturnType<typeof sheet>>) => s.current.addTag("Chronopost"),
    ],
    [
      "a tag taken off",
      (s: Awaited<ReturnType<typeof sheet>>) => s.current.removeTag(4),
    ],
    ["archiving", (s: Awaited<ReturnType<typeof sheet>>) => s.current.archive()],
    ["unarchiving", (s: Awaited<ReturnType<typeof sheet>>) => s.current.unarchive()],
  ])("tells the screen it came from when %s changes", async (_what, change) => {
    const notify = vi.fn();
    const result = await sheet(notify);

    await act(async () => {
      await change(result);
    });

    expect(notify).toHaveBeenCalledTimes(1);
  });

  /**
   * The hierarchy stops at two levels, and the server refuses anything else:
   * what is created here is a work package of the mission one is looking at,
   * at the phase every mission starts from.
   */
  it("attaches a sub-project to the mission one is on", async () => {
    const result = await sheet();

    await act(async () => {
      await result.current.addSubProject("Reprise");
    });

    expect(api.createProject).toHaveBeenCalledWith({
      label: "Reprise",
      kind: "work_package",
      status: "exploration",
      parent_id: 7,
    });
  });

  /**
   * Archiving a project cut into packages says what becomes of them in the
   * same call: the server refuses the exit otherwise.
   */
  it("carries what becomes of the sub-projects into the archiving", async () => {
    const result = await sheet();

    await act(async () => {
      await result.current.archive("detach");
    });

    expect(api.archiveProject).toHaveBeenCalledWith(7, { sub_projects: "detach" });
  });

  it("asks nothing of the packages when the mission carries none", async () => {
    const result = await sheet();

    await act(async () => {
      await result.current.archive();
    });

    expect(api.archiveProject).toHaveBeenCalledWith(7, { sub_projects: null });
  });

  it("reads the mission back from the server after a write", async () => {
    const result = await sheet();

    await act(async () => {
      await result.current.updateFields({ priority: "critical" });
    });

    // Once on opening, once after the write: the screen never shows anything
    // other than what the database holds.
    expect(api.getProjectDetail).toHaveBeenCalledTimes(2);
  });
});

describe("useProjectDetail — tags", () => {
  it("puts a tag on the mission one is on, by the name typed", async () => {
    const result = await sheet();

    await act(async () => {
      await result.current.addTag("Chronopost");
    });

    expect(tagging.tagProject).toHaveBeenCalledWith(7, { name: "Chronopost" });
  });

  it("takes a tag off the mission one is on", async () => {
    const result = await sheet();

    await act(async () => {
      await result.current.removeTag(4);
    });

    expect(tagging.untagProject).toHaveBeenCalledWith(7, 4);
  });

  /**
   * The filter bar reads the tags in its own request: a tag opened from the
   * sheet must be there the next time the list is opened.
   */
  it("makes the list of tags read again once one is put on", async () => {
    const result = await sheet();

    await act(async () => {
      await result.current.addTag("Chronopost");
    });

    expect(cache.invalidateQueries).toHaveBeenCalledWith({
      queryKey: getListTagsQueryKey(),
    });
  });

  it("makes the list of tags read again once one is taken off", async () => {
    const result = await sheet();

    await act(async () => {
      await result.current.removeTag(4);
    });

    expect(cache.invalidateQueries).toHaveBeenCalledWith({
      queryKey: getListTagsQueryKey(),
    });
  });

  it("reads the mission back after a tag changed", async () => {
    const result = await sheet();
    api.getProjectDetail.mockClear();

    await act(async () => {
      await result.current.addTag("Chronopost");
    });

    expect(api.getProjectDetail).toHaveBeenCalledTimes(1);
  });

  describe("merging", () => {
    it("is not offered to a teammate", async () => {
      const result = await sheet();

      expect(result.current.mergeInto).toBeUndefined();
    });

    it("merges into the mission chosen, and tells the screen behind", async () => {
      reader.role = "MANAGER";
      const onWrite = vi.fn();
      const result = await sheet(onWrite);
      onWrite.mockClear();

      await act(() => result.current.mergeInto!(20));

      expect(api.mergeProject).toHaveBeenCalledWith(7, { into_id: 20 });
      expect(onWrite).toHaveBeenCalled();
    });
  });
});
