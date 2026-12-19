"use client";

import { Search } from "lucide-react";
import { useState } from "react";

import { useComboboxFilter } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/fetcher";
import { useProjects } from "@/lib/api/queries";
import { formatDecimalDays } from "@/lib/dates";
import { type MergeCandidate, mergeCandidates, mergeRefusal } from "@/lib/merge";

interface MergeMissionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The mission being merged: it is never offered as its own survivor. */
  missionId: number;
  label: string;
  /** Days declared on it: what the confirmation says is about to move. */
  consumedDays: number;
  /** Work packages it carries: what a refusal argues from. */
  subProjects: number;
  /** Whether the catalogue publishes it, which merging would take away. */
  published: boolean;
  onConfirm: (intoId: number) => Promise<void>;
}

/** Why the mission cannot be merged, and what to do first. */
function refusal(label: string, subProjects: number, published: boolean): string {
  const said: string[] = [];
  if (subProjects > 0) {
    said.push(
      `« ${label} » porte ${subProjects > 1 ? `${subProjects} sous-projets` : "un sous-projet"} : un projet découpé en lots ne se fusionne pas dans un autre. Détachez-les ou fusionnez-les d'abord.`,
    );
  }
  if (published) {
    said.push(
      `« ${label} » est publié au catalogue : sa carte quitterait waat.tools sans que personne ne l'ait décidé. Dépubliez-le d'abord, depuis l'onglet « Catalogue ».`,
    );
  }
  return said.join(" ");
}

/**
 * Merging a mission into another, in two steps: which one, then « sûr ? ».
 *
 * The second step names both ends and what moves, because nothing takes the
 * gesture back. The refusals the screen cannot foresee — days that do not add
 * up, tags piling up — come back from the server and are said in place, the
 * choice kept, so that one can go and correct them.
 *
 * Mounted only while it is open: it asks for the reference list.
 */
export function MergeMissionDialog({
  open,
  onOpenChange,
  missionId,
  label,
  consumedDays,
  subProjects,
  published,
  onConfirm,
}: MergeMissionDialogProps) {
  const { projects } = useProjects();
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<MergeCandidate | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const { contains } = useComboboxFilter();

  const mergeable = subProjects === 0 && !published;
  const offered = mergeCandidates(projects, missionId, (name) =>
    contains(name, search),
  );

  async function merge(into: MergeCandidate) {
    setBusy(true);
    setRefused(null);
    try {
      await onConfirm(into.id);
      onOpenChange(false);
    } catch (error) {
      setRefused(
        mergeRefusal(error instanceof ApiError ? error.detail : String(error)),
      );
    } finally {
      setBusy(false);
    }
  }

  const days =
    consumedDays > 0
      ? `ses ${formatDecimalDays(consumedDays)} ${consumedDays >= 2 ? "jours saisis" : "jour saisi"}, `
      : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {!mergeable
              ? "Fusion impossible"
              : chosen
                ? `Fusionner « ${label} » dans « ${chosen.name} » ?`
                : `Fusionner « ${label} » dans un autre projet`}
          </DialogTitle>
          <DialogDescription>
            {!mergeable
              ? refusal(label, subProjects, published)
              : chosen
                ? `« ${chosen.name} » reprend ${days}ses métiers et leurs budgets, ses mises à jour, ses fichiers, son journal, ses intervenants et ses tags. « ${label} » est archivé, et ses liens mènent désormais à « ${chosen.name} ». Les mois validés sont concernés : chaque jour garde sa valeur, son métier et sa phase. Ce geste ne se défait pas.`
                : `Le projet choisi reprend tout ce que porte « ${label} », qui est ensuite archivé.`}
          </DialogDescription>
        </DialogHeader>

        {mergeable && !chosen && (
          // `min-w-0`: the dialog lays its parts out in a grid, and a long
          // name would otherwise stretch the cell past the dialog's edge.
          <div className="min-w-0">
            <div className="flex items-center gap-2 border-b border-slate-200 px-1 pb-2">
              <Search className="size-4 shrink-0 text-slate-400" aria-hidden />
              <input
                type="text"
                autoFocus
                value={search}
                placeholder="Rechercher un projet…"
                aria-label="Rechercher un projet"
                onChange={(event) => setSearch(event.target.value)}
                className="min-w-0 flex-1 bg-transparent py-0.5 text-sm focus:outline-none"
              />
            </div>

            {offered.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-slate-400">
                Aucun projet ne correspond.
              </p>
            ) : (
              <ul className="max-h-72 overflow-y-auto pt-1">
                {offered.map((candidate) => (
                  <li key={candidate.id}>
                    <button
                      type="button"
                      title={candidate.name}
                      onClick={() => setChosen(candidate)}
                      className="w-full cursor-pointer truncate rounded px-2 py-2 text-left text-sm transition-colors hover:bg-slate-100"
                    >
                      {candidate.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {mergeable && chosen && (
          <>
            {refused && (
              <p role="alert" className="text-sm text-red-600">
                {refused}
              </p>
            )}
            <DialogFooter>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setChosen(null);
                  setRefused(null);
                }}
                className="cursor-pointer rounded border border-slate-200 px-3 py-1.5 text-sm transition-colors hover:bg-slate-100 disabled:cursor-default disabled:opacity-50"
              >
                Choisir un autre projet
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void merge(chosen)}
                className="cursor-pointer rounded bg-red-600 px-3 py-1.5 text-sm text-white transition-colors hover:bg-red-700 disabled:cursor-default disabled:opacity-50"
              >
                Fusionner
              </button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
