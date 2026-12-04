"use client";

import { useState } from "react";

import { HorizonSelect } from "@/components/atoms/HorizonSelect";
import { LeaveWithoutSavingDialog } from "@/components/atoms/LeaveWithoutSavingDialog";
import { PageHeader } from "@/components/atoms/PageHeader";
import { PlanSummaryBar } from "@/components/atoms/PlanSummaryBar";
import { PeopleFilters } from "@/components/molecules/PeopleFilters";
import { SimulationBar } from "@/components/molecules/SimulationBar";
import { CapacityTimeline } from "@/components/organisms/CapacityTimeline";
import { PageLayout } from "@/components/organisms/PageLayout";
import { ProjectPanel } from "@/components/organisms/ProjectPanel";
import { WorkloadTimeline } from "@/components/organisms/WorkloadTimeline";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatShortDate } from "@/lib/dates";
import { useOpenedMission } from "@/lib/opened-mission";
import { filterPeople, usePeopleFilters } from "@/lib/people-filters";
import { scenarioNotice } from "@/lib/planning";
import { useUnsavedChangesGuard } from "@/lib/use-unsaved-changes-guard";
import { useWorkloadPlanScreen } from "@/lib/use-workload-plan";

/**
 * The workload plan: what lands when, and who carries it.
 *
 * Two readings of one projection. « Projets » says what lands late; « Personnes »
 * says why. The screen opens on « Personnes », narrowed to the engineering
 * team: who carries the plan is the first question asked of it. Moving a mission re-asks the whole thing, which is the point of the
 * screen — one arbitrates by trying, and nothing is written until someone
 * decides to change the board itself.
 *
 * The plan is only worth the forecasts it reads. Leave nobody declared is room
 * the projection will happily fill, which is why the subtitle says out loud
 * what it stands on.
 */
export function PlanningPage() {
  const {
    plan,
    missions,
    isLoading,
    hasError,
    horizonMonths,
    setHorizon,
    move,
    moveToTop,
    moveUp,
    moveDown,
    staff,
    isHypothesis,
    reset,
    simulations,
    opened,
    saveError,
    hasUnsavedChanges,
    hasWorkToLose,
    open,
    saveAs,
    saveOver,
    remove,
    refresh,
  } = useWorkloadPlanScreen();
  const [tab, setTab] = useState("people");
  const peopleFilters = usePeopleFilters();

  const guard = useUnsavedChangesGuard(hasWorkToLose);
  const panel = useOpenedMission();

  const weeks = plan?.weeks ?? [];
  const everybody = plan?.people ?? [];
  const people = filterPeople(everybody, peopleFilters.filters);

  return (
    <PageLayout
      innerScroll
      header={
        <PageHeader
          title="Planification"
          subtitle={
            plan
              ? `Du ${formatShortDate(plan.from_day)} au ${formatShortDate(plan.to_day)} · 4,5 j planifiables par personne et par semaine`
              : "Ce qui tient dans les semaines à venir, et qui le porte."
          }
          actions={
            <>
              <SimulationBar
                simulations={simulations}
                opened={opened}
                isHypothesis={isHypothesis}
                hasUnsavedChanges={hasUnsavedChanges}
                saveError={saveError}
                onOpen={guard.guard(open)}
                onSaveAs={saveAs}
                onSaveOver={saveOver}
                onDelete={remove}
                onReset={reset}
              />
              <HorizonSelect months={horizonMonths} onChange={setHorizon} />
            </>
          }
        />
      }
    >
      {/* The screen arranges its own scrolling, so the height has to travel
          all the way down: without a column holding it, the tab panel would
          have no room to be `flex-1` of, and its `overflow-auto` nothing to
          scroll — the timeline simply ran off the bottom, clipped. */}
      <div className="flex h-full min-h-0 flex-col">
        {isHypothesis && (
          <p className="mb-3 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
            {scenarioNotice(opened?.name ?? null, hasUnsavedChanges)}
          </p>
        )}

        {plan && <PlanSummaryBar summary={plan.summary} />}

        <LeaveWithoutSavingDialog
          open={guard.isBlocking}
          onOpenChange={(next) => {
            if (!next) guard.stay();
          }}
          simulationName={opened?.name ?? null}
          onDiscard={guard.discard}
        />

        <Tabs
          value={tab}
          onValueChange={setTab}
          className="flex min-h-0 flex-1 flex-col"
        >
          <TabsList className="shrink-0">
            <TabsTrigger value="people" className="cursor-pointer">
              Personnes
            </TabsTrigger>
            <TabsTrigger value="missions" className="cursor-pointer">
              Projets
            </TabsTrigger>
          </TabsList>

          {isLoading && (
            <p className="py-12 text-center text-sm text-slate-400">Calcul…</p>
          )}

          {hasError && (
            <p className="py-12 text-center text-sm text-red-600">
              La projection n&apos;a pas pu être calculée.
            </p>
          )}

          {plan && (
            <>
              {/* The panel gives the height; the scrolling belongs to the timeline,
                  which carries the frame that closes it. */}
              <TabsContent value="missions" className="min-h-0 flex-1">
                <WorkloadTimeline
                  missions={missions}
                  weeks={weeks}
                  team={plan.people.map((person) => person.user)}
                  onMove={move}
                  onTop={moveToTop}
                  onUp={moveUp}
                  onDown={moveDown}
                  onStaff={staff}
                  onOpen={(projectId) => panel.open(projectId)}
                />
              </TabsContent>

              <TabsContent value="people" className="flex min-h-0 flex-1 flex-col">
                <PeopleFilters
                  people={everybody}
                  filters={peopleFilters.filters}
                  hasFilter={peopleFilters.hasFilter}
                  onChange={peopleFilters.change}
                  onClear={peopleFilters.clear}
                  visible={people.length}
                />
                <div className="min-h-0 flex-1">
                  <CapacityTimeline
                    people={people}
                    weeks={weeks}
                    missions={missions}
                    emptyLabel={
                      everybody.length > 0
                        ? "Aucun collaborateur ne correspond aux filtres."
                        : undefined
                    }
                  />
                </div>
              </TabsContent>
            </>
          )}
        </Tabs>
      </div>

      {panel.openedMission && (
        <ProjectPanel
          // The tab is part of the key: reopening the same mission on its
          // thread must remount the panel, which picks its tab on opening.
          key={`${panel.openedMission}:${panel.openTab ?? ""}`}
          projectId={panel.openedMission}
          tab={panel.openTab}
          onClose={panel.close}
          onMissionChanged={refresh}
          onOpenMission={(projectId) => panel.open(projectId)}
        />
      )}
    </PageLayout>
  );
}
