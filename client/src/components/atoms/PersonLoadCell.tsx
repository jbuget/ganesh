import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { WeekShareResponse } from "@/lib/api/generated/model";
import { formatDecimalDays } from "@/lib/dates";

/** Hatching: what a projection placed is not what someone declared. */
const HATCHED = {
  backgroundImage:
    "repeating-linear-gradient(45deg, rgba(255,255,255,.6) 0 2px, transparent 2px 4px)",
};

interface PersonLoadCellProps {
  /** Working days the week holds, holidays already taken out. */
  capacity: number;
  /** What is already declared on it: delivered, forecast and leave alike. */
  booked: number;
  /** What the projection placed on top. A hypothesis, not a fact. */
  projected: number;
  /** The half day a week nobody may plan on. */
  reserved: number;
  isOverloaded: boolean;
  /** What `booked` is made of, project by project. */
  declaredOn?: WeekShareResponse[];
  /** What `projected` is made of, in the order the backlog served them. */
  projectedOn?: WeekShareResponse[];
}

/**
 * One week of one person's diary.
 *
 * Three bands, never merged: what is declared is solid, what the projection
 * added is hatched, and the half day held back each week is left pale at the
 * end. The distinctions are the whole reading — a fact, a hypothesis, and time
 * nobody may plan on — and steering must never take one for another.
 *
 * A week with no working day at all — the one Christmas falls in — shows
 * struck through rather than empty: nobody is free that week, they are absent.
 *
 * Hovering names what fills it, project by project: a figure says someone is
 * full, never on what, and that is the question one opens the week to answer.
 */
export function PersonLoadCell({
  capacity,
  booked,
  projected,
  reserved,
  isOverloaded,
  declaredOn = [],
  projectedOn = [],
}: PersonLoadCellProps) {
  if (capacity <= 0) {
    return (
      <div className="flex h-6 items-center justify-center text-[11px] text-slate-300">
        —
      </div>
    );
  }

  const taken = booked + projected;
  const bookedPart = Math.min(100, (booked / capacity) * 100);
  const projectedPart = Math.min(100 - bookedPart, (projected / capacity) * 100);
  const reservedPart = Math.min(
    100 - bookedPart - projectedPart,
    (reserved / capacity) * 100,
  );

  // A half that holds nothing is left out of the tooltip: « Projeté · 0 j »
  // would be a line to read for nothing.
  const halves = [
    { title: "Déclaré", days: booked, shares: declaredOn, isHypothesis: false },
    { title: "Projeté", days: projected, shares: projectedOn, isHypothesis: true },
  ].filter((half) => half.days > 0);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div
            tabIndex={0}
            className="flex h-6 cursor-help flex-col justify-center gap-0.5 rounded-sm focus-visible:outline-2 focus-visible:outline-sky-500"
          />
        }
      >
        <span
          className={[
            "text-center text-[11px] tabular-nums",
            isOverloaded ? "font-semibold text-red-600" : "text-slate-600",
          ].join(" ")}
        >
          {/* Rounded to the hundredth, not the tenth: a quarter of a day is
            0.25, and the tenth showed it as « 0,3 » — a figure nobody
            declared. The tooltip above carries the exact split. */}
          {taken > 0 ? formatDecimalDays(Math.round(taken * 100) / 100) : ""}
        </span>

        <div className="flex h-1 w-full overflow-hidden rounded-full bg-slate-200">
          <span
            className={isOverloaded ? "bg-red-500" : "bg-slate-500"}
            style={{ width: `${bookedPart}%` }}
          />
          {/* Hatched: what a projection placed is not what someone declared. */}
          <span
            className={isOverloaded ? "bg-red-300" : "bg-sky-400"}
            style={{ width: `${projectedPart}%`, ...HATCHED }}
          />
          {/* Held back on purpose: it reads as neither taken nor available. */}
          <span
            className="bg-slate-300"
            style={{ width: `${reservedPart}%` }}
            title="Réserve hebdomadaire"
          />
        </div>
      </TooltipTrigger>

      <TooltipContent align="start" className="w-64">
        {halves.map((half) => (
          <div key={half.title} className="mb-1.5">
            <p className="text-xs font-medium text-slate-700">
              {half.title} · {formatDecimalDays(half.days)} j
            </p>
            <ul className="mt-0.5 space-y-0.5">
              {half.shares.map((share) => (
                <li
                  key={share.project_id}
                  className="flex items-baseline gap-2 text-xs"
                >
                  {/* Solid for a fact, hatched for a hypothesis: the same
                      grammar as the bar underneath. */}
                  <span
                    aria-hidden
                    className={`size-2 shrink-0 rounded-sm ${half.isHypothesis ? "bg-sky-400" : "bg-slate-500"}`}
                    style={half.isHypothesis ? HATCHED : undefined}
                  />
                  <span className="min-w-0 flex-1 truncate text-slate-700">
                    {share.label}
                  </span>
                  <span className="shrink-0 tabular-nums text-slate-500">
                    {formatDecimalDays(share.days)} j
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-2 border-t border-slate-200 pt-1.5 text-xs text-slate-500">
          {formatDecimalDays(reserved)} j de réserve sur {formatDecimalDays(capacity)} j
          ouvrés
        </p>
      </TooltipContent>
    </Tooltip>
  );
}
