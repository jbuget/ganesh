import type { ProjectResponse } from "@/lib/api/generated/model";

/** A mission one may merge into, named the way the reference list reads it. */
export interface MergeCandidate {
  id: number;
  /** « Edit › Lot 2 » for a work package: two lots are often named alike. */
  name: string;
}

/**
 * The missions the one being merged may go into.
 *
 * Anything one can still book against, projects and work packages alike —
 * except itself and off-project work, which is never merged. The server holds
 * the same rule; the list only spares offering what it would refuse.
 */
export function mergeCandidates(
  projects: ProjectResponse[],
  missionId: number,
  search: (label: string) => boolean,
): MergeCandidate[] {
  const labels = new Map(projects.map((project) => [project.id, project.label]));
  return projects
    .filter(
      (project) =>
        project.is_active && project.kind !== "off_project" && project.id !== missionId,
    )
    .map((project) => {
      const parent = project.parent_id ? labels.get(project.parent_id) : undefined;
      return {
        id: project.id,
        name: parent ? `${parent} › ${project.label}` : project.label,
      };
    })
    .filter((candidate) => search(candidate.name))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

const DAY = /(\d{4})-(\d{2})-(\d{2})/g;

/**
 * What a refused merge says, in the words of the screen.
 *
 * The two refusals the dialog cannot foresee — days that do not add up, too
 * many tags together — are read out of the API's answer; anything else is
 * said as a plain refusal, the API's own words beside it.
 */
export function mergeRefusal(detail: string): string {
  if (detail.includes("cannot be added up")) {
    const days = [...detail.matchAll(DAY)].map(([, y, m, d]) => `${d}/${m}/${y}`);
    const unique = [...new Set(days)];
    return (
      "Les deux projets portent, pour une même personne, le même jour et sous le même " +
      "métier, des jours qui ne s'additionnent pas (plus d'une journée, ou deux phases " +
      `différentes)${unique.length ? ` : ${unique.join(", ")}` : ""}. ` +
      "Corrigez ces saisies d'abord — un mois validé devra être rouvert."
    );
  }
  if (detail.includes("tags")) {
    return "Ensemble, les deux projets porteraient plus de 8 tags. Retirez-en d'abord.";
  }
  return `La fusion a été refusée : ${detail}`;
}
