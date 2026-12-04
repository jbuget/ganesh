import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { CapacityTimeline } from "./CapacityTimeline";
import type { PersonLoadResponse } from "@/lib/api/generated/model";

const WEEKS = ["2026-09-14", "2026-09-21"];

function aPerson(overrides: Partial<PersonLoadResponse> = {}): PersonLoadResponse {
  return {
    user: { id: 1, display_name: "Alice Martin", initials: "AM", team: "engineering" },
    weeks: [
      {
        week: "2026-09-14",
        capacity: 5,
        booked: 5,
        projected: 1,
        reserved: 0.5,
        free: 0,
        is_overloaded: true,
        declared_on: [],
        projected_on: [],
      },
      {
        week: "2026-09-21",
        capacity: 5,
        booked: 1,
        projected: 0,
        reserved: 0.5,
        free: 3.5,
        is_overloaded: false,
        declared_on: [],
        projected_on: [],
      },
    ],
    free_days: 3.5,
    first_free_week: "2026-09-21",
    ...overrides,
  };
}

describe("CapacityTimeline", () => {
  it("says how much room someone has left over the horizon", () => {
    render(<CapacityTimeline people={[aPerson()]} weeks={WEEKS} />);

    expect(screen.getByText("3,5")).toBeInTheDocument();
  });

  it("says from when someone frees up, not merely that they are taken", () => {
    render(<CapacityTimeline people={[aPerson()]} weeks={WEEKS} />);

    expect(screen.getByText("Semaine du 21 sept.")).toBeInTheDocument();
  });

  it("says so plainly when someone never frees up", () => {
    render(
      <CapacityTimeline
        people={[aPerson({ free_days: 0, first_free_week: null })]}
        weeks={WEEKS}
      />,
    );

    expect(screen.getByText("Aucune")).toBeInTheDocument();
  });

  it("keeps what is declared apart from what is projected", async () => {
    render(<CapacityTimeline people={[aPerson()]} weeks={WEEKS} />);

    await userEvent.hover(screen.getByText("6"));

    expect(await screen.findByText("Déclaré · 5 j")).toBeInTheDocument();
    expect(screen.getByText("Projeté · 1 j")).toBeInTheDocument();
  });

  it("offers the weeks to a keyboard, which has nothing else to reach them by", () => {
    render(<CapacityTimeline people={[aPerson()]} weeks={WEEKS} />);

    const window = screen.getByRole("region", {
      name: "Charge de l'équipe, semaine par semaine",
    });

    expect(window).toHaveAttribute("tabindex", "0");
  });

  it("announces an empty team in its own words", () => {
    render(<CapacityTimeline people={[]} weeks={WEEKS} />);

    expect(screen.getByText(/Aucun intervenant actif/)).toBeInTheDocument();
  });

  it("says, under each name, the projects the person is staffed on", () => {
    const alice = aPerson().user;
    const bob = { ...alice, id: 2, display_name: "Bob Durand", initials: "BD" };
    const portal = { project_id: 10, label: "Portail", assignees: [alice] };
    const billing = { project_id: 20, label: "Facturation", assignees: [bob] };

    render(
      <CapacityTimeline
        people={[aPerson()]}
        weeks={WEEKS}
        missions={[portal, billing]}
      />,
    );

    expect(screen.getByText("Portail")).toBeInTheDocument();
    expect(screen.queryByText("Facturation")).not.toBeInTheDocument();
  });

  it("says so when somebody is staffed on nothing", () => {
    render(<CapacityTimeline people={[aPerson()]} weeks={WEEKS} missions={[]} />);

    expect(screen.getByText("Aucun projet assigné")).toBeInTheDocument();
  });
});
