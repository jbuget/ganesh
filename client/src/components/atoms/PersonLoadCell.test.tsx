import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { PersonLoadCell } from "./PersonLoadCell";

describe("PersonLoadCell", () => {
  it("counts what is declared together with what is projected", () => {
    render(
      <PersonLoadCell
        capacity={5}
        booked={2}
        projected={1}
        reserved={0.5}
        isOverloaded={false}
      />,
    );

    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("names, on hover, the projects the week is declared and projected on", async () => {
    // A load with no names says someone is full, never on what.
    render(
      <PersonLoadCell
        capacity={5}
        booked={2}
        projected={1.5}
        reserved={0.5}
        isOverloaded={false}
        declaredOn={[
          { project_id: 99, label: "Congés", days: 1 },
          { project_id: 10, label: "Portail", days: 1 },
        ]}
        projectedOn={[{ project_id: 20, label: "Facturation", days: 1.5 }]}
      />,
    );

    await userEvent.hover(screen.getByText("3,5"));

    expect(await screen.findByText("Congés")).toBeInTheDocument();
    expect(screen.getByText("Portail")).toBeInTheDocument();
    expect(screen.getByText("Facturation")).toBeInTheDocument();
  });

  it("tells what is declared apart from what is projected", async () => {
    // A fact and a hypothesis must never read as the same thing.
    render(
      <PersonLoadCell
        capacity={5}
        booked={2}
        projected={1}
        reserved={0.5}
        isOverloaded={false}
        declaredOn={[{ project_id: 10, label: "Portail", days: 2 }]}
        projectedOn={[{ project_id: 20, label: "Facturation", days: 1 }]}
      />,
    );

    await userEvent.hover(screen.getByText("3"));

    expect(await screen.findByText("Déclaré · 2 j")).toBeInTheDocument();
    expect(screen.getByText("Projeté · 1 j")).toBeInTheDocument();
  });

  it("marks an over-booked week out", () => {
    const { container } = render(
      <PersonLoadCell
        capacity={5}
        booked={5}
        projected={2}
        reserved={0.5}
        isOverloaded={true}
      />,
    );

    expect(container.innerHTML).toContain("text-red-600");
  });

  it("strikes a week with no working day rather than showing it empty", () => {
    render(
      <PersonLoadCell
        capacity={0}
        booked={0}
        projected={0}
        reserved={0}
        isOverloaded={false}
      />,
    );

    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("leaves an untouched week blank", () => {
    render(
      <PersonLoadCell
        capacity={5}
        booked={0}
        projected={0}
        reserved={0.5}
        isOverloaded={false}
      />,
    );

    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("shows the half day held back as neither taken nor available", () => {
    // A week that looks full but is not over-booked: the pale band at the end
    // is the reserve, and it must not read as room somebody could plan on.
    const { container } = render(
      <PersonLoadCell
        capacity={5}
        booked={0}
        projected={4.5}
        reserved={0.5}
        isOverloaded={false}
      />,
    );

    expect(
      container.querySelector('[title="Réserve hebdomadaire"]'),
    ).toBeInTheDocument();
  });
});
