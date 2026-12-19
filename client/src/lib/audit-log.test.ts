import { describe, expect, it } from "vitest";

import { auditSentence, groupAuditByDay } from "@/lib/audit-log";
import { AuditAction } from "@/lib/api/generated/model";
import type { AuditLogEntryResponse } from "@/lib/api/generated/model";

const LIN = { id: 1, display_name: "Lin Chen", initials: "LC" };
const NINO = { id: 2, display_name: "Nino Garo", initials: "NG" };

function entry(
  action: AuditAction,
  over: Partial<AuditLogEntryResponse> = {},
): AuditLogEntryResponse {
  return {
    id: 1,
    at: "2026-09-17T08:00:00Z",
    action,
    actor: LIN,
    target_user: null,
    project: null,
    day: null,
    field: null,
    note: null,
    tag: null,
    old_value: null,
    new_value: null,
    ...over,
  };
}

describe("auditSentence", () => {
  describe("time declared", () => {
    it("reads a day declared for the first time", () => {
      expect(
        auditSentence(
          entry("entry.set", {
            target_user: LIN,
            day: "2026-09-14",
            new_value: "1.0",
          }),
        ),
      ).toEqual({ action: "a déclaré 1 j le 14 sept. 2026" });
    });

    it("spells a half day as the grid does", () => {
      expect(
        auditSentence(
          entry("entry.set", {
            target_user: LIN,
            day: "2026-09-14",
            new_value: "0.5",
          }),
        ).action,
      ).toBe("a déclaré 0,5 j le 14 sept. 2026");
    });

    it("tells a correction from a first declaration", () => {
      expect(
        auditSentence(
          entry("entry.set", {
            target_user: LIN,
            day: "2026-09-14",
            old_value: "0.5",
            new_value: "1.0",
          }),
        ),
      ).toEqual({
        action: "a modifié la déclaration du 14 sept. 2026",
        from: "0,5 j",
        to: "1 j",
      });
    });

    it("names whose month was touched, when it is not one's own", () => {
      expect(
        auditSentence(
          entry("entry.set", {
            target_user: NINO,
            day: "2026-09-14",
            new_value: "1.0",
          }),
        ).action,
      ).toBe("a déclaré 1 j le 14 sept. 2026 pour Nino Garo");
    });

    it("reads a day wiped", () => {
      expect(
        auditSentence(
          entry("entry.clear", {
            target_user: LIN,
            day: "2026-09-14",
            old_value: "0.5",
          }),
        ).action,
      ).toBe("a effacé 0,5 j le 14 sept. 2026");
    });
  });

  describe("the mission's own life", () => {
    it("reads a mission opened", () => {
      expect(auditSentence(entry("project.create")).action).toBe("a créé le projet");
    });

    it("reads a phase moved, both ends in French", () => {
      expect(
        auditSentence(
          entry("project.status_change", {
            old_value: "scoping",
            new_value: "development",
          }),
        ),
      ).toEqual({
        action: "a changé la phase",
        from: "Cadrage",
        to: "Réalisation",
      });
    });

    it("names the mark raised, and the mark lowered", () => {
      expect(auditSentence(entry("project.follow")).action).toBe("a suivi le projet");
      expect(auditSentence(entry("project.unfollow")).action).toBe(
        "a cessé de suivre le projet",
      );
    });

    it("reads a renaming as a renaming", () => {
      expect(
        auditSentence(
          entry("project.update", {
            field: "label",
            old_value: "EDIT",
            new_value: "EDIT v2",
          }),
        ),
      ).toEqual({ action: "a renommé le projet", from: "EDIT", to: "EDIT v2" });
    });

    it("reads an exit from the reference list as an archiving", () => {
      expect(
        auditSentence(
          entry("project.update", {
            field: "is_active",
            old_value: "True",
            new_value: "False",
          }),
        ),
      ).toEqual({ action: "a archivé le projet" });
    });

    it("reads a return as an unarchiving", () => {
      expect(
        auditSentence(
          entry("project.update", {
            field: "is_active",
            old_value: "False",
            new_value: "True",
          }),
        ),
      ).toEqual({ action: "a désarchivé le projet" });
    });

    it("reads a mission joining a project, without naming an id nobody reads", () => {
      expect(
        auditSentence(
          entry("project.update", {
            field: "parent_id",
            old_value: null,
            new_value: "10",
          }),
        ),
      ).toEqual({ action: "a rattaché le projet à un autre" });
    });

    it("reads a work package taken back out", () => {
      expect(
        auditSentence(
          entry("project.update", {
            field: "parent_id",
            old_value: "10",
            new_value: null,
          }),
        ),
      ).toEqual({ action: "a détaché le projet du sien" });
    });

    it("names the axis on both sides", () => {
      expect(
        auditSentence(
          entry("project.update", {
            field: "category",
            old_value: null,
            new_value: "sustain_growth",
          }),
        ),
      ).toEqual({
        action: "a modifié l'axe stratégique",
        from: "—",
        to: "Pérenniser la croissance",
      });
    });

    it("spells an estimate in days", () => {
      expect(
        auditSentence(
          entry("project.update", {
            field: "estimated_days",
            old_value: "10.0",
            new_value: "12.5",
          }),
        ),
      ).toEqual({ action: "a modifié la charge estimée", from: "10 j", to: "12,5 j" });
    });

    it("names the departments in French, one by one", () => {
      expect(
        auditSentence(
          entry("project.update", {
            field: "departments",
            old_value: "landlords",
            new_value: "condominium, landlords",
          }),
        ),
      ).toEqual({
        action: "a modifié les pôles concernés",
        from: "Bailleurs",
        to: "Copropriété, Bailleurs",
      });
    });

    it("says a sheet was published rather than a flag flipped", () => {
      expect(
        auditSentence(
          entry("project.update", {
            field: "is_published",
            old_value: "False",
            new_value: "True",
          }),
        ),
      ).toEqual({ action: "a publié la fiche service" });
    });

    it("keeps a long text out of the line and only says it moved", () => {
      expect(auditSentence(entry("project.update", { field: "description" }))).toEqual({
        action: "a modifié la fiche détaillée",
      });
    });

    it("falls back on the field's own name rather than saying nothing", () => {
      expect(
        auditSentence(entry("project.update", { field: "unheard_of", new_value: "x" }))
          .action,
      ).toBe("a modifié unheard_of");
    });
  });

  describe("the links of the service sheet", () => {
    it("names the link it was given rather than saying « les liens »", () => {
      expect(
        auditSentence(
          entry("project.update", { field: "links", new_value: "Maquettes" }),
        ),
      ).toEqual({ action: "a ajouté le lien « Maquettes »" });
    });

    it("reads a link taken off under the name it carried", () => {
      expect(
        auditSentence(
          entry("project.update", { field: "links", old_value: "Maquettes" }),
        ),
      ).toEqual({ action: "a retiré le lien « Maquettes »" });
    });
  });

  describe("a row on somebody's month", () => {
    it("reads a project lined up on one's own month", () => {
      expect(
        auditSentence(
          entry("month.project_add", { target_user: LIN, day: "2026-09-01" }),
        ),
      ).toEqual({ action: "a mis le projet sur son mois de septembre 2026" });
    });

    it("names whose month it was, when it was not one's own", () => {
      expect(
        auditSentence(
          entry("month.project_remove", { target_user: NINO, day: "2026-09-01" }),
        ).action,
      ).toBe("a retiré le projet du mois de septembre 2026 pour Nino Garo");
    });
  });

  describe("beyond the projects", () => {
    it("reads a scenario kept, under the name it was given", () => {
      expect(
        auditSentence(entry("simulation.create", { new_value: "Priorité bailleurs" }))
          .action,
      ).toBe("a enregistré la simulation « Priorité bailleurs »");
    });

    it("reads a scenario dropped", () => {
      expect(
        auditSentence(entry("simulation.delete", { new_value: "Priorité bailleurs" }))
          .action,
      ).toBe("a supprimé la simulation « Priorité bailleurs »");
    });

    it("reads an account coming into being", () => {
      expect(auditSentence(entry("user.create")).action).toBe("a rejoint Ganesh");
    });
  });

  describe("who works on it", () => {
    it("reads a contributor declared", () => {
      expect(
        auditSentence(
          entry("project.assign", { target_user: NINO, new_value: "contributor" }),
        ),
      ).toEqual({ action: "a ajouté Nino Garo aux intervenants" });
    });

    it("tells a lead from a contributor", () => {
      expect(
        auditSentence(entry("project.assign", { target_user: NINO, new_value: "lead" }))
          .action,
      ).toBe("a ajouté Nino Garo comme référent");
    });

    it("reads a contributor taken off", () => {
      expect(
        auditSentence(
          entry("project.unassign", { target_user: NINO, old_value: "contributor" }),
        ).action,
      ).toBe("a retiré Nino Garo des intervenants");
    });

    it("tells a technical lead from the people on it this week", () => {
      expect(
        auditSentence(
          entry("project.assign", { target_user: NINO, new_value: "tech_lead" }),
        ).action,
      ).toBe("a ajouté Nino Garo comme référent technique");
    });
  });

  describe("the follow-up thread", () => {
    it("reads a message posted", () => {
      expect(auditSentence(entry("update.post")).action).toBe(
        "a publié une mise à jour",
      );
    });

    it("reads a message withdrawn", () => {
      expect(auditSentence(entry("update.remove")).action).toBe(
        "a supprimé une mise à jour",
      );
    });
  });

  describe("the files a project carries", () => {
    it("names the file that was dropped", () => {
      expect(
        auditSentence(entry("attachment.add", { new_value: "capture.png" })).action,
      ).toBe("a ajouté le fichier « capture.png »");
    });

    it("shows both names when a file is renamed", () => {
      const said = auditSentence(
        entry("attachment.rename", {
          old_value: "capture.png",
          new_value: "bug de mars.png",
        }),
      );

      expect(said.action).toBe("a renommé un fichier");
      expect(said.from).toBe("capture.png");
      expect(said.to).toBe("bug de mars.png");
    });

    it("names the file that was withdrawn", () => {
      expect(
        auditSentence(entry("attachment.remove", { old_value: "note.pdf" })).action,
      ).toBe("a supprimé le fichier « note.pdf »");
    });
  });

  it("says something rather than nothing for an action it does not know", () => {
    // Nothing the register writes lands here any more — the test below says
    // so. What is left is a gesture added to the API and not yet to this
    // file, which must read as a line rather than as a blank.
    expect(auditSentence(entry("project.burn" as AuditAction)).action).toBe(
      "a effectué une action",
    );
  });

  describe("a need turned into a mission", () => {
    it("says on the mission's journal which need it came from", () => {
      // The one gesture of a need that reaches a mission's journal: six
      // months later, it is what says why this project exists.
      expect(
        auditSentence(
          entry("request.convert", {
            new_value: "Relances de paiement à la main",
          }),
        ),
      ).toEqual({
        action: "a converti la demande « Relances de paiement à la main » en projet",
      });
    });
  });

  describe("what happens to a need", () => {
    it("names each gesture of the recueil", () => {
      const said = (action: AuditAction, over = {}) =>
        auditSentence(entry(action, over), { read: "request" }).action;

      expect(said("request.create")).toBe("a déposé la demande");
      expect(said("request.update")).toBe("a modifié la demande");
      expect(said("request.submit")).toBe("a soumis la demande");
      expect(said("request.withdraw")).toBe("a repris la demande");
      expect(said("request.delete", { old_value: "Relances" })).toBe(
        "a supprimé la demande « Relances »",
      );
    });

    it("says what arbitrating decided, and why", () => {
      // An arbitration is played again as often as it has to be: the sheet
      // carries the last reason, and the ones before it live here.
      expect(
        auditSentence(
          entry("request.decide", {
            new_value: "rejected",
            note: "Déjà couvert par l'extranet.",
          }),
          { read: "request" },
        ),
      ).toEqual({
        action: "a refusé la demande",
        to: "Déjà couvert par l'extranet.",
      });
    });

    it("says « reportée » for a « plus tard »", () => {
      expect(
        auditSentence(entry("request.decide", { new_value: "deferred" }), {
          read: "request",
        }).action,
      ).toBe("a reporté la demande");
    });

    it("names the need on a mission's log, and not on its own", () => {
      // The conversion is the one gesture read in two places: its line
      // carries both identifiers.
      const converted = entry("request.convert", { new_value: "Relances" });

      expect(auditSentence(converted).action).toBe(
        "a converti la demande « Relances » en projet",
      );
      expect(auditSentence(converted, { read: "request" }).action).toBe(
        "a converti la demande en projet",
      );
    });
  });

  /**
   * Read across the whole register, every gesture is met. « a effectué une
   * action » on a screen one opens to find out what happened says nothing,
   * and a wording nobody wrote is invisible until somebody reports it.
   */
  it("has a wording for every gesture the register writes", () => {
    const unsaid = Object.values(AuditAction).filter(
      (action) =>
        auditSentence(entry(action), { read: "all" }).action ===
        "a effectué une action",
    );

    expect(unsaid).toEqual([]);
  });
});

describe("auditSentence — tags", () => {
  it("names the tag put on a mission", () => {
    expect(
      auditSentence(entry("project.tag", { new_value: "Chronopost" })).action,
    ).toBe("a ajouté le tag « Chronopost »");
  });

  it("names the tag taken off a mission", () => {
    expect(auditSentence(entry("project.untag", { old_value: "Suez" })).action).toBe(
      "a retiré le tag « Suez »",
    );
  });

  it("says the gesture even when the name is gone", () => {
    expect(auditSentence(entry("project.tag")).action).toBe("a ajouté un tag");
    expect(auditSentence(entry("project.untag")).action).toBe("a retiré un tag");
  });

  it("reads a renaming as a renaming", () => {
    expect(
      auditSentence(
        entry("tag.rename", { old_value: "Suez Env", new_value: "Suez Group" }),
      ),
    ).toEqual({ action: "a renommé le tag", from: "Suez Env", to: "Suez Group" });
  });

  it("says whose colour moved, and between which", () => {
    expect(
      auditSentence(
        entry("tag.recolor", { tag: "Suez", old_value: "red", new_value: "lime" }),
      ),
    ).toEqual({
      action: "a changé la couleur du tag « Suez »",
      from: "Rouge",
      to: "Citron vert",
    });
  });

  it("says a recolouring without the name when the line carries none", () => {
    expect(
      auditSentence(entry("tag.recolor", { old_value: "red", new_value: "pink" }))
        .action,
    ).toBe("a changé la couleur d'un tag");
  });

  it("says what a tag was folded into", () => {
    expect(
      auditSentence(entry("tag.merge", { old_value: "Suez Env", new_value: "Suez" }))
        .action,
    ).toBe("a fusionné le tag « Suez Env » dans « Suez »");
  });

  it("reads the same in the register read across", () => {
    expect(
      auditSentence(entry("project.tag", { new_value: "IA" }), { read: "all" }).action,
    ).toBe("a ajouté le tag « IA »");
  });
});

describe("groupAuditByDay", () => {
  function on(at: string): AuditLogEntryResponse {
    return { ...entry("project.update"), at };
  }

  it("says the day once, over the gestures made that day", () => {
    const days = groupAuditByDay([
      on("2026-09-17T12:05:00Z"),
      on("2026-09-17T07:12:00Z"),
      on("2026-09-16T16:00:00Z"),
    ]);

    expect(days.map((one) => one.day)).toEqual(["2026-09-17", "2026-09-16"]);
    expect(days[0].entries).toHaveLength(2);
  });

  it("files a gesture under the day Paris was on, not the one UTC was still on", () => {
    // Half past midnight in Paris is the evening before in UTC: filed by the
    // raw string, the line would land under a heading nobody worked on it.
    const days = groupAuditByDay([on("2026-07-20T23:30:00Z")]);

    expect(days.map((one) => one.day)).toEqual(["2026-07-21"]);
  });

  it("keeps the order it was served in, so pages stack", () => {
    const days = groupAuditByDay([
      on("2026-09-16T16:00:00Z"),
      on("2026-09-17T07:12:00Z"),
    ]);

    expect(days.map((one) => one.day)).toEqual(["2026-09-16", "2026-09-17"]);
  });

  it("has no day to show for an empty log", () => {
    expect(groupAuditByDay([])).toEqual([]);
  });
});

describe("auditSentence, read within a month", () => {
  it("says a month validated", () => {
    expect(
      auditSentence(entry("month.validate", { target_user: LIN, day: "2026-09-01" }), {
        read: "month",
      }),
    ).toEqual({ action: "a validé le mois" });
  });

  it("says a month reopened", () => {
    expect(
      auditSentence(entry("month.reopen", { target_user: NINO, day: "2026-09-01" }), {
        read: "month",
      }),
    ).toEqual({ action: "a rouvert le mois" });
  });

  it("names the month elsewhere, where no screen says which it is", () => {
    expect(
      auditSentence(entry("month.validate", { target_user: LIN, day: "2026-09-01" }))
        .action,
    ).toBe("a validé son mois de septembre 2026");
  });

  it("leaves out whose month it is, which the screen above already says", () => {
    expect(
      auditSentence(
        entry("entry.set", {
          actor: LIN,
          target_user: NINO,
          day: "2026-09-14",
          new_value: "1.0",
        }),
        { read: "month" },
      ).action,
    ).toBe("a déclaré 1 j le 14 sept. 2026");
  });

  it("still says for whom on a mission's own log", () => {
    expect(
      auditSentence(
        entry("entry.set", {
          actor: LIN,
          target_user: NINO,
          day: "2026-09-14",
          new_value: "1.0",
        }),
      ).action,
    ).toBe("a déclaré 1 j le 14 sept. 2026 pour Nino Garo");
  });

  it("puts a mission on the month without repeating which month", () => {
    expect(
      auditSentence(
        entry("month.project_add", { target_user: LIN, day: "2026-09-01" }),
        { read: "month" },
      ).action,
    ).toBe("a ajouté le projet");
  });

  it("takes a mission off the month without repeating which month", () => {
    expect(
      auditSentence(
        entry("month.project_remove", { target_user: LIN, day: "2026-09-01" }),
        { read: "month" },
      ).action,
    ).toBe("a retiré le projet");
  });
});

/**
 * Gestures no mission ever carries, and which therefore never reached a
 * « Journal » tab. Read across the whole register, they are most of what a
 * month of tidying-up is made of — and a line reading « a effectué une
 * action » is a line nobody can use.
 */
describe("auditSentence, across the whole register", () => {
  it("names the project a deletion took away", () => {
    // The row cannot name it: `project_id` is null once the mission is gone.
    // What it was called travels on the line, and nowhere else.
    expect(
      auditSentence(entry("project.delete", { old_value: "Portail adhérents" }), {
        read: "all",
      }),
    ).toEqual({ action: "a supprimé le projet « Portail adhérents »" });
  });

  it("names the mission folded into the one whose journal is read", () => {
    expect(
      auditSentence(entry("project.merge", { old_value: "Edit (doublon)" }), {
        read: "all",
      }),
    ).toEqual({ action: "a fusionné le projet « Edit (doublon) » dans celui-ci" });
  });

  it("says a role change in the words the team picks it in", () => {
    expect(
      auditSentence(
        entry("user.role_change", {
          target_user: NINO,
          old_value: "TEAMMATE",
          new_value: "MANAGER",
        }),
        { read: "all" },
      ),
    ).toEqual({
      action: "a changé le rôle de Nino Garo",
      from: "Collaborateur",
      to: "Manager",
    });
  });

  it("tells an account closed from one reopened", () => {
    expect(
      auditSentence(entry("user.deactivate", { target_user: NINO }), { read: "all" }),
    ).toEqual({ action: "a désactivé le compte de Nino Garo" });
    expect(
      auditSentence(entry("user.activate", { target_user: NINO }), { read: "all" }),
    ).toEqual({ action: "a réactivé le compte de Nino Garo" });
  });

  it("says whose fiche was edited", () => {
    expect(
      auditSentence(entry("user.identity_update", { target_user: NINO }), {
        read: "all",
      }),
    ).toEqual({ action: "a modifié la fiche de Nino Garo" });
  });

  /** The secret is never in the log; what identifies the key is. */
  it("names an API key by the only part of it the log holds", () => {
    expect(
      auditSentence(entry("api_key.create", { new_value: "jns_abcd…wxyz" }), {
        read: "all",
      }),
    ).toEqual({ action: "a créé la clé d'API jns_abcd…wxyz" });
    expect(
      auditSentence(entry("api_key.revoke", { old_value: "jns_abcd…wxyz" }), {
        read: "all",
      }),
    ).toEqual({ action: "a révoqué la clé d'API jns_abcd…wxyz" });
  });

  it("shows what moved on an API key", () => {
    expect(
      auditSentence(
        entry("api_key.update", {
          field: "name",
          old_value: "CI",
          new_value: "CI — déploiement",
        }),
        { read: "all" },
      ),
    ).toEqual({
      action: "a modifié une clé d'API",
      from: "CI",
      to: "CI — déploiement",
    });
  });

  it("dates a gazette by the month it tells", () => {
    expect(
      auditSentence(entry("gazette.generate", { day: "2026-09-01" }), { read: "all" }),
    ).toEqual({ action: "a généré La Gazette de septembre 2026" });
  });

  it("says which version of which month was put behind a link", () => {
    expect(
      auditSentence(entry("gazette.share", { day: "2026-09-01", new_value: "5" }), {
        read: "all",
      }),
    ).toEqual({
      action: "a partagé par un lien la version 5 de La Gazette de septembre 2026",
    });
  });

  it("says which version a closed link was opening", () => {
    expect(
      auditSentence(entry("gazette.unshare", { day: "2026-09-01", new_value: "5" }), {
        read: "all",
      }),
    ).toEqual({
      action: "a fermé un lien vers la version 5 de La Gazette de septembre 2026",
    });
  });

  /** Read across everything, a month gesture has to say which month. */
  it("names the month a validation locked", () => {
    expect(
      auditSentence(entry("month.validate", { target_user: LIN, day: "2026-09-01" }), {
        read: "all",
      }),
    ).toEqual({ action: "a validé son mois de septembre 2026" });
  });
});
