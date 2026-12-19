@AGENTS.md

# CLAUDE.md — Ganesh

Development guide for Claude Code on this project. These rules apply to every
contribution, without exception.

This project deliberately follows **WAATcher**'s conventions. When in doubt on a
point not covered here, look at what WAATcher does rather than inventing:
**consistency beats personal preference**.

---

## The product

Ganesh lets every developer declare, in days or half days, the time spent (or
planned) on each project or sub-project, as a `days of the month × missions`
grid. It is named after the lord of the _gaṇa_ — the troop one belongs to, and
the count: the same root gives _gaṇita_, calculation. He is the scribe who took
down the Mahābhārata on the one condition that the dictation never stop, and the
doorkeeper who turns back whoever has no right to pass. A register kept without
a break, and a door that opens or holds — that is the whole product: Activité
behind, Planification ahead, and a validated month nobody walks into.

**The name is that of a living deity. Keep it sober.** The name, a plain mark,
and one sentence that says why. No mascot, no pun on the trunk, no elephant
winking from an empty state. What would read as a tribute read straight reads as
decoration the moment it is made cute.

**The product is Ganesh; the domain is still a timesheet.** `TimesheetGrid`,
`TimesheetPage` and `useTimesheetMonth` name a monthly time sheet, which is what
they are and what they stay. Only what names the _application_ carries the
product's name — what the user reads, the page title, the API's own name. Do not
rename a domain identifier to chase the product: `GaneshGrid` would say nothing
about what it renders.

The database, its user, the Docker volume, the session cookie and the
`localStorage` keys still read `timesheet`, and an API key still announces
itself with `jns_`. Renaming them would cost everyone a fresh database, a new
sign-in and a fresh set of keys, and buy nothing: nobody reads the name of a
volume, and a key prefix is a needle for a secret scanner, not a brand.

- **V1: no Monday integration.** Projects are created in the application or
  imported from CSV.
- **V1.1:** a "Sync to Monday" button, managers only. The `monday_item_id` /
  `monday_subitem_id` columns exist from V1, nullable.
- Monday will **never** be a source of entry: syncing goes one way, Ganesh →
  Monday.

### Roles

One ladder, four rungs, `GUEST` < `TEAMMATE` < `MANAGER` < `ADMIN`. It is one
axis on purpose: an admin holds everything a manager holds, so no screen has to
list two roles and forget one of them. `RANK` is read off `Role` rather than
written down, and a rung added between two others cannot be forgotten.

| Action                                                                       | `GUEST` | `TEAMMATE` | `MANAGER` | `ADMIN` |
| ---------------------------------------------------------------------------- | ------- | ---------- | --------- | ------- |
| Express a need, and read one's own                                           | ✅      | ✅         | ✅        | ✅      |
| Read every other screen                                                      | ❌      | ✅         | ✅        | ✅      |
| Fill in one's own month, read and edit a colleague's open month              | ❌      | ✅         | ✅        | ✅      |
| Create / change a project, change its status                                 | ❌      | ✅         | ✅        | ✅      |
| Validate one's own month                                                     | ❌      | ✅         | ✅        | ✅      |
| Validate anybody's month, as a manager reopens anybody's — the owner is told | ❌      | ❌         | ✅        | ✅      |
| Read the needs the company expressed                                         | ❌      | ✅         | ✅        | ✅      |
| Arbitrate a need, and make a mission of it                                   | ❌      | ❌         | ✅        | ✅      |
| Reopen a validated month                                                     | ❌      | ❌         | ✅        | ✅      |
| Manage teammates                                                             | ❌      | ❌         | ✅        | ✅      |
| Hand out a role, up to one's own                                             | ❌      | ❌         | ✅        | ✅      |
| Open the administration of the platform                                      | ❌      | ❌         | ❌        | ✅      |
| Sync to Monday (V1.1)                                                        | ❌      | ❌         | ✅        | ✅      |

**A guest is what anybody is on their first sign-in**, and it is an answer
rather than a placeholder: the whole company comes through the same Entra
tenant, so being recognised at the door says nothing about belonging to the
team. A guest reaches « Mes demandes » and nothing else — no sidebar, no
palette, no way through to the team's month, its board or its plan — and the
API says the same on its side: the routes of the recueil open themselves to
them one at a time, the way a route opens itself to a machine. A manager
promotes the account the day they say whose it is, which means a new teammate
has nothing until somebody fills in their sheet, and that is deliberate. The
seed is the other door — matching by email is what preserves a role handed out
before anybody logged in — and `make grant-role EMAIL=… ROLE=ADMIN` is the third, from a shell on the
host, which is the only place the _first_ administrator can be made.

**Authentication switched off admits an administrator.** `REQUIRE_AUTH=false`
provisions the identity `DEV_EMAIL` names, and it does so as an admin: with no
door there is nobody to promote that account and nothing it could be confused
with, where a guest would mean a laptop on which nothing can be declared.
`DEV_EMAIL` says **which** account the open door hands over, never what it may
do — it is how one signs in as a colleague without rewriting a role in the
database, and the id it draws follows the address so two development accounts
are never taken for one another. `AUTH_LOCAL_EMAIL` feeds the fallback door
(`AUTH_ENTRA=false`), never this one, and the provisioning matches on
`entra_oid` first, so changing an email alone would hand back the same account.
To read the application as the other audience — somebody who only ever comes to
ask for something — move that account with `make grant-role EMAIL=… ROLE=GUEST`;
the same command brings it back.

**Two bounds hold every role change**, and they live on the entity: nobody
hands out a role above their own, and nobody moves somebody who stands above
them. A manager therefore promotes up to manager and leaves an admin alone —
being able to demote the one who could undo it is the same door read backwards.
Nobody changes their own role either, for the reason nobody deactivates
themselves.

**A route that writes hangs off a door a guest cannot come through.** A guest
is already turned away at `get_current_user`, so `get_contributor` is where a
rung between guest and teammate would land the day there is one. There are
forty-odd of them, and checking them one by one is how one ends up forgotten:
`get_contributor`, `get_current_manager` and `get_admin` are the three human
doors, a machine door counts when the scope it asks for is a write scope, and
`test_write_doors` reads the application itself to say so. A key never reaches
further than the person who answers for it.

On the client the one reading is `AppFrame`'s: which screen one is in at all.
It draws nothing until it knows who is there, since a sidebar shown for a
moment and taken back would be a list of doors somebody was never meant to
see. Past it, whoever reads may write, so no screen asks again: the day a rung
reads without writing, the question comes back — on the server it never left.

### Who is on a mission

Three lists, read one under the other on « Pilotage », and three because they
answer three questions:

- **Référents projet** answer for the choices and the contacts, throughout.
- **Référents techniques** are who to call when the service breaks. The point
  of the title is that it outlives the work: a developer who left the mission
  a year ago is still the one who knows why it was built that way, and a list
  that only ever held this week's people would send a bug to nobody.
- **Intervenants actuels** have their hands in it now or shortly. The list is
  reworked twice a week and says the present, never a history — who ever
  declared time on it is read off the consumption below, which is a fact
  nobody has to maintain.

The same person often holds several titles, and `ProjectRole` ranks none of
them: a role is what somebody is asked for, not how much they may do. Everyone
declared at whichever title is told when the mission moves, goes, or gets an
update — `people_on` sees to it, and a title nobody hears from would be a
title nobody keeps up to date.

### Following a mission

A mark the team puts on what it keeps an eye on right now — about to be built,
being built, delivered a few days ago, or just asked about — and reads back as
a filter, « Suivi », on the reference list and on the board.

- **The mission carries it, `is_followed`**, raised and lowered in one click
  under « Informations » on the Pilotage tab, or on a Kanban card. The
  reference list only reads it, at the end of the name. It used to be read off the thread, as
  updates marked « à discuter »; a mark on the words left nothing to filter
  the missions by, and that was the question.
- **A project and its work packages each say it for themselves.** Nothing is
  passed down or summed up: a followed package under a project nobody follows
  is kept alone by the filter, and its project is not.
- **Off-project work is never followed** — the entity refuses it. An absence
  has nothing to deliver.
- No motive, no date and no author on the mission: `project.follow` and
  `project.unfollow` in the log say who and when, and asking why would turn a
  click into a form.

### Tagging a mission

A word the team puts on what it wants to find again — a theme (« IA »,
« Frigo »), a client (« Chronopost »), a partner (« Suez »), a programme
(« France Énergie 2030 ») — without writing another update about it. A tag
**classes** a mission and never says where it stands: that is what the updates
are for, and a tag that tried would be a phase nobody dated.

- **Anybody opens a tag, by typing it on a mission.** One gesture, one name:
  `POST /projects/{id}/tags`. If the tag exists the mission takes it, and if it
  does not it is opened on the spot, with a colour nobody had to choose. The
  picker offers the tags in use first, the closest to what is typed on top,
  and opening a new one is an explicit line at the foot of the list — never a
  side effect of typing, which is how « IA », « ia » and « intelligence
  artificielle » end up three tags.
- **The name is the identity.** `Tag.key` reads it without its case, its
  accents or the way its words are separated: « Suez-Env », « suez env » and
  « Suez_Env » are one tag, held by the entity and by a unique index. A second
  « Chronopost » cannot be opened by any way in.
- **The palette is closed**, as the signs of a reaction are: ten colours named
  by `TagColor`, painted in `client/src/lib/tag-colors.ts`. A free hexadecimal
  would give twenty blues nobody can tell apart. A new tag takes the colour
  fewest tags wear. The mark is a small filled bookmark, and the name is always written beside
  it, so the colour is never the only thing that tells two tags apart.
- **A mission carries its own, and nobody else's.** Nothing is passed down from
  a project to its work packages, nor summed up: a tagged package under a
  project nobody tagged is kept alone by the filter, as with `is_followed`.
  At most `MAX_TAGS_PER_PROJECT` (8): past that a mission is being piled on,
  not classed. Off-project work carries none — an absence has nothing to be
  found by — and the entity refuses it.
- **A manager looks after the vocabulary**, because it moves every mission
  carrying the tag at once: rename it, recolour it, and **fold a duplicate into
  the tag it should have been**. Folding is the real answer to drift, and the
  one gesture that cannot be taken back, so the interface asks to confirm it
  naming both ends. Renaming into a name another tag already holds is refused
  with a 409 — that is what folding is for.
- **A tag nobody carries leaves the lists but not the table**: it is not a
  suggestion any more, and typing it again finds it with its colour.
- **Each gesture is named in the log, one line per mission.** `project.tag` and
  `project.untag` carry the tag's name; `tag.rename`, `tag.recolor` and
  `tag.merge` write one line on every mission carrying the tag, so each
  journal reads the change where it was felt. A recolouring carries two
  colours and nothing that says whose, hence the `tag` field the log reads out
  of the payload.
- **Nothing rings and nothing is told**: no notification, nothing in the
  Gazette. A tag classes, it does not report.
- **A filter, a column and a card.** « Tag » is a criterion of the reference
  list and of the board (the ids travel in the address, so a renamed tag keeps
  the link that carried it; several tags add up, as the departments do), « Tags »
  is a column of the list that can be put away like the others, and a card
  draws the first two.
- **The Catalogue keeps its own words.** `project_tags` and the « Mots-clés »
  row of the Catalogue tab are what waat.tools publishes — free text, per
  service. They are not these tags, and the sheet reads them as `catalog_tags`.
  The two may converge the day the Catalogue is rebuilt; until then a table
  with a similar name is not the same thing.

### Business invariants

These rules are tested **at the domain level**, independently of the API and of
the UI:

- An entry is `0.5` or `1.0`, never anything else.
- **A project or a work package is declared on through one of its activities,
  never directly.** Off-project work is the exception and is declared on as
  itself: absences carry neither estimate nor trade, and an activity for them
  would be one more click for nothing.
- **No entry is possible on a non-working day** (weekend or French public
  holiday). The domain carries the rule and the API refuses the write: locking
  the cell on the client is only its reflection.
- A user's entries for one day must not add up to more than `1` (a warning, not
  a block).
- A validated month is **immutable**: no write is possible until a manager
  reopens it.
- Every entry remembers the project status at the moment it is written
  (`status_at_entry`), which makes it possible to measure time spent per phase.
- Off-project work (absences, training, internal) carries no status and is never
  synced.
- A project cut into work packages cannot leave the reference list without
  saying what becomes of them.
- **The estimate lives on the activity, never on the mission.** A mission
  reads the sum of what its trades are budgeted at, and reads nothing at all
  while one of them is left unbudgeted.
- Every action that matters is traced in `audit_log`.

### What the log holds

Every use case that writes takes an `AuditLogRepository`, and a new one that
does not is a gap, not a choice. The « Journal » tab of a project reads back
everything carrying its `project_id` — time declared included, which is most
of it: a log that sorted out what deserves to be in it would stop answering
the question one opens it with. Length is met by paging, never by filtering.

- **A gesture touching several projects writes one line per project.** An
  import of twelve rows writes twelve lines, each against the project it
  created. A single summary line would live in no project's log, and opening
  one of them nothing would say where it came from. That one click did all
  twelve is read from the timestamps.
- **A gesture is named rather than described.** « a archivé le projet », not
  « is_active : oui → non ». The API says what happened in the domain's
  vocabulary and the interface says it in French, in
  `client/src/lib/audit-log.ts` — under test, because a log nobody can read is
  not one.
- **Le panneau d'un collaborateur lit les deux côtés de son id** — ce qu'il a
  fait et ce qu'on lui a fait. Un journal qui ne tiendrait que ses propres
  gestes laisserait dehors le jour où son rôle a changé ; un qui ne tiendrait
  que les changements subis laisserait dehors le mois qu'il a rempli pour un
  collègue. Chaque ligne y nomme son projet, comme le registre lu en travers :
  le panneau est une personne, pas un projet.
- **Three things are deliberately outside it**, and adding them would be a
  decision, not a fix: the rank of a card within a kanban column, which
  decides nothing and would bury everything else; every sign-in, which is
  stamped on `last_login_at` and nowhere else; and the reactions left under a
  mise à jour, which are posted by the dozen and decide nothing either — a
  journal that recorded every 👍 would stop showing what steered the project.
  Moods are outside it too — they are given in confidence, and a log of who
  felt what is not a log. So are the questions asked of the assistant and
  the thumbs given under its answers: a question is a reading, not a gesture
  on a project, and every exchange is already kept whole in
  `assistant_exchanges`. The annotation an administrator leaves under an
  answer stays out with them: it is a reading of a reading, stamped on the
  row it reads.
- Deleting a project sets its lines' `project_id` to `NULL`: the log survives,
  the tab it was read in does not. That is right — there is no project left to
  open.

### Reacting to a mise à jour

Answering a mise à jour without writing a line: the cheapest thing one can
say, and the rules that keep it cheap.

- **The set of signs is closed**, and it lives in `Reaction`, in the domain.
  Eight of them, GitHub's, named in English and drawn in
  `client/src/lib/reactions.ts` — the domain names a reaction as it names a
  phase, and the interface gives it its glyph and its French label. An emoji
  picker would mean the domain deciding what counts as an emoji, and two
  people saying the same thing with two different glyphs.
- **A reaction rings nowhere.** No notification is sent, not even to the
  author: a sign that interrupted somebody would stop being the free gesture
  it is. It is not in the journal either — see above.
- **Leaving a sign is idempotent, and so is taking it back.** The key carries
  the three columns, so `PUT` twice leaves one and `DELETE` on nothing is a
  no-op. One person may leave several different signs, never the same one
  twice.
- **A withdrawn mise à jour refuses reactions**, in the entity: there is
  nothing left to react to. The signs already left go with the text.
- One takes back one's own sign and nobody else's — the command names its
  actor and there is no id to pass for somebody else.

### Answering a mise à jour

A thread where one can only ever post beside somebody rather than under them
turns a question into a new subject. A mise à jour therefore carries
comments, and a comment carries none: depth one, and no way to make it
deeper.

- **A reply is an entity of its own, in a table of its own.** It carries no
  flag for the revue, no place in the count the board announces, nothing the
  reference list or the Gazette reads — and an entity defined by what it does
  not carry is in the wrong place. Written as a `parent_id` on
  `project_updates` instead, every existing reading — the counter, the latest
  message, the agenda, the chronicle — would have had to say whether it wants
  the replies, and one of them would have forgotten to.
- **The depth is carried by the schema, never by a rule.** The foreign key
  points at an update and there is no column that could point at a comment.
  A conversation three levels down is one nobody reads to the end, and the
  thread of a mission is read to know where it stands.
- **What the two share is written once.** `ThreadMessage` holds what words
  somebody signed are, and the two gestures only their author makes: « only
  the author rewrites or withdraws » is one rule, and written twice it is two
  chances to fix it once. What is not shared stays on each — an update goes
  on the agenda of a revue, a reply does not.
- **A reply tells the conversation, never the mission.** Whoever wrote the
  update and whoever has already answered under it hear
  `UPDATE_REPLIED`; everybody else on the mission was told when the update
  went up and does not need a line for every « ok » written beneath it.
  Being named still comes first, as it does above: somebody who is both
  mentioned and in the conversation gets the one line that says they were
  spoken to.
- **A withdrawn update refuses a reply and keeps the ones it drew.** There is
  nothing left to answer, and what was already said keeps its context. A
  withdrawn reply keeps its place and its signature too; only its text goes.
- **The register holds it, the gazette does not.** `comment.post` and its two
  siblings are traced against the mission the update belongs to — words said
  on a project are what the « Journal » tab exists for. The gazette goes on
  telling the month in mises à jour: a chronicle that recounted every reply
  would bury the ones that steered something.
- The signs are the same eight, and the composer is the same one: correcting
  an update, answering it and correcting one's answer are one gesture with
  one keyboard shortcut, so `MessageComposer` draws all three.

### The trades a mission is cut into

An estimate is counted in build days. The moment a chef de projet books
against the mission, those days come off the same figure and the ratio turns
red on a mission whose development is perfectly in the clear. The activity is
what fixes it: a mission is cut into the trades its days are booked under, and
each carries the budget for its own.

- **A day is booked against an activity, never against the mission.** That is
  the whole point of the level, and the domain refuses the write rather than
  trusting a screen to lock the cell. A mission carrying no activity cannot be
  declared on at all, and the sheet says so.
- **The estimate descends with it.** Mission and work package hold none of
  their own any more; they sum. One trade left unbudgeted leaves the mission
  unestimated rather than summing what happens to be filled in — a ratio drawn
  from half a budget announces an overrun nobody measured, in red, on a screen
  people steer by.
- **An activity carrying days is archived, never deleted.** A validated
  month is immutable, and deleting would empty cells inside one without
  anybody reopening it — the days would go without a trace from a month
  somebody signed off. Deleting is for the trade added by mistake that never
  carried anything, exactly as a mission is only deletable while it never
  held time. The API refuses rather than leaving it to a screen.
- **One trade, once per mission.** Two « Développement » would split the
  budget across two lines nobody can tell apart, and leave whoever fills in a
  month choosing between two rows saying exactly the same. Held by the domain
  and by a partial unique index, `is_active` being what the index is partial
  on: an archived activity no longer holds the place, which is how a budget is
  started over without losing the days booked against the old line.
- **The list therefore reads three levels**: a project, its work packages, and
  under either of them the activities. It stops there. A work package carries
  activities and never another package.
- **An activity holds nothing that steers.** No phase, no urgency, no
  strategic axis, no catalogue entry — it reads all of it from the mission
  above. The entity has no field for any of them rather than a rule refusing
  each one, which is why it is a table of its own rather than a fourth
  `ProjectKind`: an entity defined by what it does not carry is in the wrong
  place.
- **It never reaches the Kanban.** The board steers missions; one card per
  trade would bury the dozen that decide something. The reference list is
  where a mission is unfolded into its trades.
- **`WorkNature` is closed, and it names a hat rather than an act** —
  développement, design, pilotage, data, paramétrage, accompagnement,
  coaching. Here a developer also does the ops, a designer does both UX and
  UI, and whoever steers carries the chefferie and the delivery at once:
  naming the act would leave a developer's day on Terraform undecidable.
  « Chefferie de projet » and « Delivery » were two of them until it became
  plain that the same people wore both: they are one trade now, « Pilotage »,
  and the days booked under either were merged onto it. It answers « en tant
  que quoi », never « sur quoi », and nothing in the domain branches on it —
  it is read, never computed with. Adding one is a decision about the
  organisation, so it lives in the domain beside `Department` rather than in a
  table somebody can extend between two meetings.
- **A trade earns its place** when somebody wears it without wearing the
  others, or when its days are a budget worth reading apart from one project
  to the next. Coaching left « Pilotage » for the first reason: whoever coaches
  a team is not whoever steers its mission, and one line would have held two
  people's days under one budget. « Paramétrage » takes the day a developer
  spends configuring a tool bought rather than built — otherwise a mission
  with hardly any code reads as a development budget. « Accompagnement » is
  for the users — training, support, their documentation — and coaching for
  the team.
- **What the phase already says is never a trade.** Cadrage, recette, mise en
  production and run are read off `status_at_entry`; a trade saying the same
  would count those days twice, and the two answers would end up disagreeing.
- What the reprise took over carries no trade: nobody ever declared which one
  those days were spent under, and filling one in would invent it.

### Leaving the reference list

A mission that is over — delivered, abandoned, or never really started — is
**archived**, and `ProjectStatus` will never grow a phase for it. A phase says
_where the work stands_, archiving says _whether the mission is still one to
book against_: an abandonment is an exit, not a step forward. Writing it as a
phase would erase the one thing worth knowing, which is how far the project got
before it stopped, put a column that steers nothing on a board that steers what
runs, and cost the plan a second exception beside `OPERATIONS`. Nothing is lost
by archiving: entries already booked stay readable, and only the list one can
still book against shrinks.

- **Archiving a project cut into packages says what becomes of them**, in the
  same gesture: they leave with it, or they are detached and carry on as
  projects of their own. Saying nothing is refused — a package left behind
  holds its rank in the plan and its card on the board on behalf of a project
  that has gone. Archiving is therefore a gesture of its own
  (`POST /projects/{id}/archive`), never a field of `PATCH /projects/{id}`.
- **A detached package takes over the axis it was reading.** It was on that
  axis too, under its project's name rather than its own, and coming out blank
  would lose what every screen already showed of it. A project carrying no axis
  hands down none: nothing is invented.
- **Unarchiving brings back one mission, never a tree.** Each package carries
  its own exit date, and the ones that left long before, for their own reasons,
  are not resurrected by their project coming back.
- Telling « stopped » from « delivered, then retired » does not follow from an
  exit date, and deducing it would fabricate a fact nobody recorded. The day a
  screen has to filter on it, record a reason beside `archived_at` — never a
  phase.

### Merging two missions

Two missions declared apart sometimes turn out to be one — a duplicate, two
projects that converged. Merging says so: the **absorbed** mission hands
everything to the **survivor** and leaves the list. Attaching is not merging:
it keeps both, one under the other.

- **The absorbed mission carries no package.** A project cut into lots is
  detached or merged lot by lot first; the survivor may be anything one can
  still book against — a project, with or without lots, or a lot. Off-project
  work takes no part, and a published mission is unpublished first.
- **The merge rewrites the identity of the mission, never the time declared
  on it.** Every day keeps its person, its value, its trade and its
  `status_at_entry`, which is why it crosses validated months without
  reopening them. A slot both missions held is added up; one that cannot be —
  past a day, or two phases — refuses the merge, naming the days.
- **One trade once per mission.** An active trade both carry folds into the
  survivor's, budgets added (a blank on one side keeps the other's figure);
  the rest move over as they are, archived lines included.
- **Everything follows**: thread, files (and the addresses citing them),
  journal, people, tags (8 at most together, or refused), departments,
  dependencies both ways, the request it was converted from. The survivor's
  scalar fields and catalogue sheet stand; it is followed if either was.
- **The absorbed mission stays, archived, with `merged_into_id`**, so every
  old link — a notification, a bookmark — opens the survivor. A manager's
  gesture, confirmed naming both ends: it is not taken back. One
  `project.merge` line on the survivor; no notification.

---

## Philosophy

This project follows **Software Craftsmanship**: clean, tested, well-architected
code, delivered continuously and with discipline. Every contribution must leave
the code better than it found it (the boy scout rule).

- **TDD**: write the test before the production code. Tests document intent, not
  implementation.
- **Baby steps**: move in small verifiable increments. Every step must compile,
  pass the tests, and leave the code coherent.
- **Clean Code**: explicit names, short single-purpose functions, no pointless
  comments, no dead code.
- **Clean Architecture** (server side): respect the layers — never a dependency
  outwards from the domain.
- **DRY / SOLID**: a business rule is written in one place; API types are never
  written by hand.
- **YAGNI / KISS**: do not anticipate. Implement what was asked, nothing more.

---

## Language: code in English, interface in French

**The whole codebase is in English** — identifiers, comments, docstrings, test
labels, database columns, API fields, enumeration values, URL parameters.

**What the user reads stays in French** — screen labels, phase names in the
timeline, column headings, dialog text, and the CSV import aliases, which accept
the French headers and values the team has been typing.

Three consequences:

- An English comment quoting the interface quotes French. That is right, not an
  oversight.
- A rename must never cross a label. A French label composed at run time —
  `` `${count > 1 ? "mises à jour" : "mise à jour"}` `` — is invisible to the
  type checker and to the tests, which assert on the count and not the wording.
  Only opening the screen catches it. **Check in the browser after any broad
  rename.**
- **What the user reads says « projet », never « mission ».** One thing carries
  one name; the code keeps `MissionRow` and the `mission` query parameter,
  which nobody reads. The rename crosses the agreement — « Aucune mission »
  becomes « Aucun projet », `` `${n} livrée${s(n)}` `` becomes `` `${n}
livré${s(n)}` `` — and neither the type checker nor a test asserting on a
  count will catch it. See `AGENTS.md`.
- To find what is still French, do not search with a list of words: it only
  finds what one already has in mind. Extract every identifier, split it into
  words, and read the sorted column of distinct words — what is French stands
  out.

---

## Stack

| Layer           | Technology                                       |
| --------------- | ------------------------------------------------ |
| Frontend        | Next.js 16, TypeScript, React 19, Tailwind CSS 4 |
| BFF             | Next.js Route Handlers (`client/src/app/api/`)   |
| Backend         | Python 3.12, FastAPI, async SQLAlchemy, Alembic  |
| Database        | PostgreSQL 18                                    |
| Authentication  | Microsoft Entra ID                               |
| Front-end tests | Vitest + Testing Library                         |
| Back-end tests  | pytest + pytest-asyncio                          |
| API client      | Orval (generated from OpenAPI)                   |

---

## Server architecture

The backend follows a strict **Clean Architecture** per functional module. Every
module under `server/src/modules/<name>/` is organised in 4 layers:

```
src/modules/<module>/
├── domain/           # Entities, value objects, repository interfaces (no external dependency)
├── application/      # Use cases, DTOs
├── infrastructure/   # SQLAlchemy models, repository implementations
└── presentation/     # FastAPI routes, Pydantic schemas, dependencies
```

Modules: `users`, `projects`, `entries`, `months`, `calendar`, `audit_logs`.

**Golden rules:**

- The domain knows nothing of SQLAlchemy, FastAPI, Pydantic or any framework.
  Entities are `dataclass`es.
- Use cases orchestrate; they do not carry business logic themselves.
- Repositories are interfaces (ABC) in the domain, implemented in the
  infrastructure.
- **A use case may never call another use case.** Extract shared logic into a
  domain service, or — when it reads a repository — into an application
  service under `application/services/`, never into a file of `use_cases/`:
  everything there is a use case, and the `use-cases-are-independent`
  contract refuses any import between two of them. When something has to string several use cases together —
  a model choosing which tools to read — it is a way in, not a use case:
  `src/mcp/`, `src/scheduler/` and `src/assistant/` each orchestrate from
  outside the modules, and `import-linter` keeps every one of them a leaf.
- **A FastAPI route reaches a use case, and nothing else.** Not a repository,
  and not a domain service either: a route that called `read_wiring` straight
  would be a route deciding what to orchestrate, and the layer that exists to
  answer that question would have been stepped over. « Il n'y a rien à
  orchestrer » is not an exemption — a use case with one call is still where
  the next call will go. **`test_routes_reach_use_cases` reads the
  application to say so**, and the two routes that answer without one of their
  own are named in it, with the reason: the liveness probe, which must survive
  the application being down, and `GET /users/me`, whose whole work is the
  `ProvisionUserUseCase` its dependency already ran.
- Always depend on the interface, never on the concrete implementation.

**These rules are not declarative: they are enforced by `import-linter`**
(`server/.importlinter`), run by `make lint` and in CI. A violation breaks the
build.

Shared code (exceptions, generic types) lives in `server/src/shared/`.

---

## Ports and URLs

Default ports. WAATcher occupies `3001-3003` / `8001-8003` / `54321-54323`, so
there is no clash, but any other local service listening on `3000` or `5432`
must be stopped first. The ports can be overridden through `WEB_PORT`,
`API_PORT` and `POSTGRES_PORT` in the root `.env`.

|                | Port   | URL                   |
| -------------- | ------ | --------------------- |
| Next.js client | `3000` | http://localhost:3000 |
| FastAPI API    | `8000` | http://localhost:8000 |
| PostgreSQL     | `5432` | —                     |

Same conventions as WAATcher: `API_PREFIX=/api/v1`, `AZURE_AD_*` variables,
callback `/api/auth/callback/azure-ad`.

**The BFF exposes exactly the same paths as the API**: the browser calls
`/api/v1/<resource>`, the Route Handler relays to
`${API_URL}/api/v1/<resource>`. One URL vocabulary across the whole project.

### Entra credentials

Ganesh reuses **WAATcher's Entra app registration** (same
`AZURE_AD_TENANT_ID` and `AZURE_AD_CLIENT_ID`). The redirect URI
`http://localhost:3000/api/auth/callback/azure-ad` must therefore be declared on
that app registration in the Azure portal.

The `AZURE_AD_CLIENT_SECRET` lives in `client/.env.local` alone: the BFF is what
carries the OAuth flow. The server only validates tokens and needs nothing but
the tenant and the client id.

---

## Client architecture

- **The BFF is mandatory**: the browser never calls FastAPI directly. It calls
  the Route Handlers under `client/src/app/api/`, which relay to the API,
  injecting the Entra token. The token stays server-side, in an `httpOnly`
  session.
- **Orval hooks only**: data hooks come exclusively from the generated client
  (`client/src/lib/api/generated/`), whose `baseUrl` points at the BFF. Never
  create a custom fetch/axios instance to call the API.
- **No API type written by hand**: they are generated from FastAPI's OpenAPI
  (`pnpm api:generate`).

> **A deliberate divergence from WAATcher.** WAATcher has no BFF: its browser
> calls FastAPI directly through `NEXT_PUBLIC_API_URL`. Ganesh introduces a
> BFF on purpose, so that the Entra token never leaves the server and the API is
> not publicly exposed. That is the one structural gap; everything else follows
> WAATcher.

- **Atomic Design**: see `AGENTS.md`. The composition rules are enforced by
  `eslint-plugin-boundaries`. A violation breaks the lint.

---

## Git

### Branches

**Git Feature Branching** model:

- `main` — production, protected
- `feature/<description>` — new feature
- `fix/<description>` — bug fix
- `chore/<description>` — maintenance, tooling, dependencies
- `refactor/<description>` — refactoring with no functional change

**Workflow:** branch off `main`, open a PR against `main`, merge after review.

**Strict rule:** never push straight to `main`.

### Commits

**Conventional Commits** format, mandatory:

```
<type>(<optional scope>): <short description in English>
```

Types: `feat`, `fix`, `chore`, `refactor`, `test`, `docs`, `perf`, `ci`

```
feat(entries): capture project status on each timesheet entry
fix(months): prevent writing to a validated month
test(projects): cover status transition rules
```

- Description in English, lowercase, no full stop
- One commit = one clear intent
- No `WIP`, no `fix fix`, no `misc`

Never add a "Co-authored by Claude" line.

### Pull requests

Title and description in French, mandatory template:

```markdown
### Problème

### Solution

### Implémentation

### Recette
```

---

## Quality — mandatory checks before any push

### Backend (`server/`)

```bash
make lint          # isort + black + ruff + flake8 + mypy + import-linter
make test          # pytest with coverage
make format        # fixes isort + black + ruff
make check-schema  # alembic check: the schema matches the models
```

### Frontend (`client/`)

```bash
pnpm lint          # ESLint (Atomic Design rules included)
pnpm format:check  # Prettier
pnpm type-check    # tsc --noEmit
pnpm test          # Vitest
```

From the root: `make check` runs the lot.

**The lint must come out at zero errors at the end of every task**, without
exception.

---

## Tests

### Principles

- **TDD**: red → green → refactor.
- One test = one behaviour, not an implementation.
- No test that tests a mock that tests a mock.
- Use cases are tested with **in-memory repositories**, not mocks.
- Integration tests hit a real database, never a mocked one.
- Backend naming: `test_<what>_<in which context>_<expected result>`.

### Backend — structure

```
server/tests/
├── conftest.py
├── modules/<module>/
│   ├── domain/           # Entities and domain services
│   ├── application/      # Use cases (in-memory repositories)
│   ├── infrastructure/   # Integration, real DB
│   └── presentation/     # FastAPI routes
└── shared/
```

### Frontend — structure

Vitest tests colocated with the source (`*.test.ts` / `*.test.tsx`).

---

## Database migrations

- `Enum` columns are declared `native_enum=False`: SQLAlchemy stores the **name**
  of the Python member, not its value. In the database one therefore reads
  `WORK_PACKAGE`, `OFF_PROJECT` or `SCOPING`, never `work_package` nor
  `scoping`. The ORM translates both ways, but any SQL written by hand must use
  the uppercase names.
- Alembic migrations are **immutable** once applied in production.
- Never change an existing migration without explicit agreement: create a new
  one.
- Automatic naming: `YYYY_MM_DD_<rev>_<slug>.py`
- Every new model must be imported in `server/alembic/env.py`, otherwise
  autogenerate does not see it.
- **A rename carries more than the column.** Renaming a column leaves behind the
  index that carries it, the `NOT NULL` constraint PostgreSQL named after it, and
  any check constraint whose expression names it. `alembic check` sees the index
  and nothing else — the CI runs it, but the constraints must be renamed by
  hand, in the same migration.
- **Renaming an enumeration member rewrites data.** The stored value is the
  member's name: the migration must `UPDATE` every column that carries it, and
  do the reverse on downgrade. The same goes for any key inside a JSON payload,
  such as `audit_log.payload`.

```bash
make migration   # asks for a message
make migrate     # alembic upgrade head
```

---

## Planification and Feuille de route

Two screens read the same missions and answer different questions. Keeping
them apart is what keeps either one worth opening.

**Planification** asks _what fits, and who carries it_. Week by week, over
what is left to build, on the room the diaries leave. It is arbitrated: one
reorders the backlog and puts people on missions to see what that would cost,
and saves the question as a simulation. Services in operations are out of it —
`still_to_build()` drops them — and so is everything already delivered.

**Feuille de route** asks _what we deliver, and when_. Over the whole
portfolio, delivered services included, over a rolling window. It is shown
rather than arbitrated: to a committee, to a department. Where the plan reads
`go_live_date` only to work out a delay, the roadmap makes the announced date
its subject — and is the one place it can be _posted against the others_, a
commitment being taken next to every other commitment rather than alone. The
day itself is also read and changed on the mission's own sheet, under its
phase: moving a mission into « Recette » and knowing when it goes live are one
minute's work, and sending somebody to another screen for the second half of
it is how a date stops being posted at all.

The window rolls rather than following the calendar, and that is a decision
about where the width of the screen goes. A civil year read in September
spends two thirds of it on a past nobody is deciding anything about;
`rolling_window()` opens one month back and runs `months` ahead, both ends on
month boundaries so the scale draws whole columns. `months` is what the screen
asks with — 3, 6 or 12 — and naming `from_day` and `to_day` instead reads
exactly that window, which is how a year already over is looked back on.

A band folds away the missions that have neither a bar nor a date. They are
counted in plain sight, never dropped: forty of them unfolded drown the dozen
that have something to say, and the count itself is a fact about the
portfolio.

Three rules the drawing rests on:

- **A fact and a supposition are never drawn alike.** Solid is `LIVED`,
  hatched is `PROJECTED`, a thin rule is `RUNNING`. `SegmentKind` decides it in
  the domain, not a colour picked on the front end — colour belongs to the
  phase. Reading a projection as a commitment is the mistake this screen
  exists to prevent. The rule holds down to the red thread: a delay already
  taken is drawn solid, one the projection merely supposes is dashed.
- **Nothing is invented.** What was never recorded leaves no segment, and a
  stretch nobody can date is carried by the nearest phase that is dated. A
  roadmap that fills its own gaps gets read as fact.
- **A placeholder is never counted as a fact.** A running rule has to open
  somewhere to be drawn, and on the missions that were already live before
  anybody recorded a phase, that day is chosen by the drawing — the window's
  edge, which says « since before you started looking ». Only
  `went_live_on` carries the day the register holds, and only it may be read
  by the tally or by an écart. Asking the bar instead makes a portfolio that
  shipped nothing announce « 23 mises en service ».
- **A mission with nothing to draw still shows.** No estimate, no date, no
  time declared — that is the line steering has to see, and the tally above
  says how many there are before anybody reads a bar.

Gestures do not cross: reordering and staffing belong to Planification, and
the roadmap is the only place a date is arbitrated against the rest of the
portfolio. Two screens answering the same gesture end up contradicting each
other — which is why the mission's sheet writes the same field rather than a
second one of its own.

## The service catalogue

waat.tools publishes the services the team produces. Ganesh is the source for
everything it publishes: a mission carries a service sheet, and the
« Catalogue » tab is where that sheet is filled in — nowhere else. The tab is
named after what it feeds rather than after the form it shows: one goes there
to publish a service, not to admire a sheet.

The line between the two tabs of a mission is what one is doing there:
**Pilotage steers the mission, Catalogue publishes the service.** Phase, day
of go-live, priority, departments, the people on it and cost steer; address,
summary, links, stack and criticality publish. A field belongs to one side or the other, never
to both. Inside the tab, « Rattachement » gathers what the service hangs from
— its team, its channel, its tags — and no section repeats the tab's own name.

- Publishing asks for a slug, a summary, a criticality and a type: what the
  catalogue cannot draw a card without. Off-project work is never published.
- **The catalogue draws one card per service, and a sub-project is not one.** A
  project cut into lots is still one product at one address: a work package is
  published through its project, never beside it. The domain refuses the
  combination, so `GET /projects/catalog` carries no lot by construction.
- **A project joins another from the reference list**, by dragging its row onto
  a project or through the mission menu, which is also the way back out. The
  move carries nothing away: the phase, the estimate and the days booked stay
  on the lot, and the project reads their sum. Only the strategic axis is given
  up, since a lot reads its project's. A published project is refused — it must
  be unpublished first, or its card would leave waat.tools with nobody saying
  so.
- A slug is chosen once and kept: it is a public address, and it must survive
  the mission being renamed.
- `description` is the full sheet in markdown, `summary` the one line a card
  shows. The catalogue reads both, under those two names.
- `make catalog` writes the export; `GET /api/v1/projects/catalog` serves the
  same thing. The shape is described once, in `CatalogEntryResponse`, and it
  speaks camelCase on purpose — it is waat.tools's vocabulary, not ours.

---

## Le recueil de besoins

WAAT is organised in COMEX, COMOP and everybody else, and a need reaches the
COMEX through one of its members. Ganesh holds that: anybody signing in may
describe a need, names the member of the COMEX who carries it, and the team
weighs it. A mission is born of what is accepted, and of nothing else.

**A request is not a mission, and lives outside the reference list.** No time
is booked against it, it appears on no board and in no plan. It may be
refused, left to sleep, or picked up a year later — none of which a mission
may do, and all of which a `ProjectStatus` would have had to pretend to.

- **Only its author writes it, and only while it is a draft.** Submitting asks
  for three things — the problem, who lives with it, what would change — and
  refuses without them. Once handed over the sheet stops moving: the decision
  bears on a text that has stopped changing, and taking it back to a draft is
  what reopens it.
- **Nobody weighs what they asked for, or what they carry.** The request turns
  away its author and its sponsors, managers included; the role says who may
  arbitrate at all, and the request says which of them may arbitrate _this_.
- **A refusal says why**, and so does a « plus tard » — a « non » with no
  reason attached comes back word for word three months later. An arbitration
  is played again as often as it has to be, until something is actually built.
- **Converting carries what the need said** — the title, the departments, and
  a sheet written out of the problem, the people and the expected result — and
  never what the team declares: the axis, the urgency, the estimate. It writes
  one log line carrying both identifiers, which is what lets a mission's
  journal say where it came from. `CONVERTED` is the end of the road.
- **The team's list is read through the eyes of one reader**: everything handed
  over, plus that person's own drafts. It opens on what is waiting to be
  weighed, since one comes to that screen to answer.

**Whoever only ever comes to ask for something sees « Mes demandes » and
nothing else.** That person is a `GUEST` — the bottom rung of the one ladder,
and what anybody is on their first sign-in. `get_current_user` turns them
away, so every screen of the application stays the team's; the routes of the
requests open themselves to them through `get_asker`, one at a time, the way a
route opens itself to a machine. That door is named rather than left to
`get_signed_in_user` so that `test_write_doors` can read it: the recueil is
the one thing a guest writes. The one exception is `GET /users/me`: a screen
has to know whose account it is drawing.

Two things are deliberately out of V1, and adding either would be a decision:
**no exchange on a request** — a manager goes and asks the person, which is
the point — and **no notification to the requester**, who has no bell, and
reads the decision and its motive on their own screen. The COMEX is named
rather than convened: marking somebody COMEX puts them in the sponsor picker,
and asks nothing of them in the application.

## La Gazette

The register is written into all day long and, until now, only ever read one
project at a time by whoever already knew what they were looking for. La
Gazette reads it across, a month at a time: what was created, archived, moved
on, given up on, and who joined or left.

**The register counts, the model only turns the phrase.** That division is the
whole design, and it is enforced rather than asked for politely:

- Every fact and every figure is computed by the domain from `audit_log`, from
  the updates posted that month and from the declared time. The model is handed
  them, and the material the team wrote, and turns them into a few paragraphs
  of editorial and a spotlight on each of the month's projects — written for
  readers outside the team, who do not know the jargon.
- **`Prose` refuses any figure the register did not give.** A text may quote
  one it was handed — « 12 mises à jour » when the register says 12 — and none
  other, in digits or written out. The figures allowed are computed from the
  brief alone (`allowed_figures`), so a digest read back years later is checked
  against the facts it was stored with. Not a rule in the prompt — a rule in
  the entity, so no adapter can widen it. Each paragraph and each spotlight is
  held alone (`hold_narrative`): a stray figure costs that piece, never the
  month.
- **The projects of the month are chosen by rule** (`pick_focus`): went live,
  then most written on, then most worked on, three at most, and only a project
  with something written on it or that went live — declared time alone gives
  a model nothing to tell, only to invent. A work package is told inside its
  project. The model only tells the winners; it is never asked to pick, and it
  is never allowed a spotlight on a project the brief did not choose.
- **The team's words are cleaned before they reach the model** (`excerpting`):
  a mention becomes « un collègue », images and addresses go. The prompt also
  forbids repeating any name found in an update and any intention or cause no
  update states (« afin de », « visent à »). The updates are the author's view
  on their day, and are reported as such.
- **What the model reads beyond the three spotlights is not kept.** The other
  projects that moved go over as background for the editorial, with no figure
  of their own; the digest stores the brief, the text and the spotlights, and
  the updates are still in the thread.
- **Saliency is a set of business rules**, tested like any other. A model asked
  to underline what stands out underlines something even the month nothing
  happened.
- **Nothing is invented.** A log line whose mission was deleted cannot be named
  and is not printed. A phase the register never recorded is not supplied. A
  project with no service sheet is not given a purpose the model made up.

**What the company asked for has a chapter of its own.** A need is not a
mission — the whole recueil rests on not confusing the two — so its month is
told apart from the projects': what was handed over, what was accepted,
refused or put off, and what became a mission. That last one stays with the
needs rather than opening the project's chapter one line before its story
starts. A draft makes no movement: a need nobody handed over has been asked
of nobody. And the tally counts what was asked apart from what was built,
because a month that filed six and built none says something either figure
alone hides.

**A digest is never rewritten.** Asking for a month again writes the next
version beside the last; the screen reads the highest and the picker opens the
others. What somebody quoted has to still be in the digest they quoted it from,
which is also why the facts are stored rather than the way to recompute them —
missions get renamed, archived and delivered, and rebuilding March in September
would give another March.

Anyone may ask for one: the facts come from a register the whole team already
has open, and reserving the gesture would only mean waiting for somebody.
Generation is manual — there is no scheduler, and mail is deliberately out of
scope for now.

Two things it will not do, and adding either would be a decision:

- **Name anybody in a bad light.** Every figure is an aggregate, and **a
  point d'attention is about a mission, never about a person** — `Highlight`
  refuses the combination rather than trusting whoever adds the next rule. An
  arrival, a return or a departure does name the person, plainly: that is a
  fact of the month, not a reproach. Only the engineering team's, though
  (`is_told`): the gazette is read across the company and speaks for that team,
  so somebody in another team — or whose team nobody has said — is not
  announced, neither in the facts, nor in what stands out, nor in what the model
  is handed. A gazette that said who was late would be read as a list of names,
  whatever else it said.
- **Tell its own story.** Generating a digest is traced like any other gesture
  and left out of the next one, or the gazette would fill up with itself.

**The month is told project by project, not as one list.** A flat chronology
reads as the log it came from, the same project picked up and dropped ten
times over; gathered under its own heading, a project's month reads as a
story. The heading names the project, so the lines under it do not — except a
line about one of its work packages, which names the lot, since the heading
cannot.

**A work package has no chronicle of its own**: its month is part of its
project's. The grouping is computed in the domain, as the Synthèse d'activité
already folds packages into their project, and each movement carries the
parent it had **the day the digest was read** — a package detached since must
still be told where its month happened. A parent the reference list can no
longer name is no parent at all: the gazette does not open a chapter it would
have to leave untitled.

**Every chronicle is closed until it is asked for.** A month of tidying-up
touches a dozen projects, and a dozen chronicles unfolded bury the two that
had something to say. Folded, the section reads first as what it is: the list
of projects the month touched, and how much happened to each.

A label typed with a full stop at the end — several were written as sentences
— loses it wherever the gazette builds the sentence itself: « … dans les PDF a
été archivé ». The stop belongs to the label, not to our sentence. Applied to
missions alone; a person's name is left exactly as it was given.

A phase move reaches the register by two routes — dragging a card traces
`project.status_change`, editing the mission traces a plain field change — and
the briefing reads both. Reading only the first would quietly miss every move
made from the form.

**The model is configured in the environment, and nowhere else.**
`GEMINI_MODEL` names it (default `gemini-3.8-flash`) and `GEMINI_API_KEY`
carries the key — in `server/.env` locally, in Parameter Store in production.
Changing either therefore takes a restart, and a deploy in production. That is
deliberate: a key the application could hand back through a screen is a key
worth stealing, and a provider picker offering one provider is furniture. The
day a second provider is actually implemented, both become worth a screen.

`GEMINI_API_KEY` is optional everywhere. Without it nothing breaks: digests are
generated with their facts and no chapeau.

---

## Being told when Ganesh is closed

The bell only reaches whoever has the application open, which is most of the
team almost never. A letter reaches everybody else. `docs/notifications-email.md`
is the brief; five rules hold it together:

- **The problem is « not seen », not « not seen fast ».** Nobody needs to learn
  within thirty seconds that they were mentioned, so the answer is a digest and
  not a channel. One letter, on a cadence the reader chooses — every working
  day, the first working day of the week, or never, which is where every
  account starts: a mailbox belongs to its owner, and Ganesh writes to it once
  asked. **A guest is never written to at all**, whatever their row carries —
  the one thing that ever rings for them is their own promotion, and they are
  given no setting to turn a letter down with. `is_written_to()` holds both
  rules on the entity, beside the suspended account whose letter would lead
  back to a closed door.
- **It tells, briefly, and never what somebody wrote.** The letter counts by
  kind — « 2 mentions, 1 feuille de temps rouverte » — then lists the ten most recent
  things waiting, each as who did what on which project with the address that
  opens it, and says how many it left out. The inbox is still where the read
  state lives. **Receiving a letter is not reading an inbox**: nothing of
  `deliver()`, of the fan-out or of `read_at` is touched, and no letter ever
  clears a bell.
- **Nothing is said twice, and nothing is said about nothing.** A letter holds
  what arrived after the last one and is still unread; `roundup()` answers
  nothing rather than an empty reminder. A letter that repeats itself, or that
  arrives saying nothing, teaches its reader to filter the one that mattered.
- **The clock is inside the application**, in `src/scheduler/` — a third way in
  beside the routers and the tools, held there by the same two `import-linter`
  contracts. It claims each run in `scheduled_run`, whose primary key is the
  lock: the number of `uvicorn` workers stops mattering, and a deploy at 9 h
  does not re-send the round of 8 h 30. Paris time, hard-coded, as the public
  holidays are hard-coded to France.
- **A letter refused and nowhere to post are not the same failure.** One
  reader's is stepped over and the round carries on; `MailerUnavailableError`
  stops the round, is said once rather than per recipient, and **gives the run
  back** so the next tick retries — the claim is taken before the work, so
  without that a key refused at 8 h 30 costs the whole day. An unconfigured
  mailer refuses for the same reason: answering « envoyée » having sent
  nothing would move every stamp it touched, and what it announced would never
  be announced again.
- **A manager may send a round by hand**, from the foot of « Notifications ».
  It answers to no clock and takes no claim — a run that respected the day's
  claim would do nothing after the failed morning it exists for — and the
  stamps are what keep it from writing twice. Unlike the clock's round, it is
  traced: a letter is a channel, somebody deliberately sending one is a
  gesture.
- **The French of the letter is on the server**, in
  `domain/services/reminder_letter.py`, and that is the one exception to the
  interface owning what the reader reads: a letter has no browser in the loop.
  It is bounded to one noun per kind, and a test asserts every
  `NotificationKind` has one.

`SMTP_HOST` and what follows it are empty by default — the contract
`GEMINI_API_KEY` already has. Without them the clock does not start, and
nothing breaks. `make mail-up` stands up the MailPit that plays the mail server
on a laptop, as MinIO plays S3.

## The files a project carries

A capture of a bug, a mock-up, a PDF of the scoping: what a project carries
besides words lives under the « Fichiers » tab, and the register holds who
dropped it and when. Five rules hold it together:

- **One stock.** An image pasted into a « Mise à jour » is uploaded as a file
  of the project and shown by its address; the tab lists it like any other.
  Two stocks would mean two answers to « qu'est-ce que ce projet porte ? ».
- **The address is stable, and it is ours.** The API serves the bytes at
  `/api/v1/projects/{id}/attachments/{aid}/content`, behind the BFF like
  everything else. A presigned URL would expire, and the markdown of an
  update that cites one would rot. It also means the bucket is private, with
  no browser ever reaching it.
- **A name is not a path.** The key in the bucket is drawn
  (`projects/{id}/{uuid}{suffix}`), never derived from what the file was
  called: two `capture.png` dropped the same morning must not overwrite one
  another, and a name carries whatever the person typed.
- **Nothing is served to be shown unless it is safe to show.** Anything may be
  dropped, ten megabytes at most — the limit lives in the entity, not in the
  configuration. Only images, PDFs and plain text come back `inline`; the rest
  is a download, and every answer carries `nosniff`. An HTML page served
  inline from our own domain would run in the reader's session.
- **A file belongs to the project, not to whoever dropped it.** Anyone on the
  team may rename or withdraw one — and before a withdrawal the screen says
  how many updates show it, since it leaves a hole in a thread somebody else
  wrote. Renaming changes what a reader sees and nothing else: the key was
  drawn, not derived, so the bytes do not move and the address an update
  cites still answers. Nothing is added back either — a name given without a
  suffix keeps none.

The bytes sit in S3, reached through a port (`AttachmentStore`) so the domain
knows nothing of it; on a laptop the same adapter talks to the MinIO of
`docker-compose.yml`, so what runs locally is what runs in production.
Deleting a project takes its rows by cascade and its objects by hand, in the
use case: no cascade reaches a bucket.

## API keys

A machine reaches Ganesh with a key, never with a user account. The rule the
whole design leans on, and the one to respect when adding a route:

- **A key opens nothing by default.** `get_current_user` refuses keys outright,
  so every route that depends on it is human-only. A route becomes
  machine-reachable by asking — one route at a time, on purpose — through one
  of two doors: `require_scope(…)` opens it to a machine and to nobody else,
  which suits the catalogue export alone; `open_to_machines(…)` **adds** a door
  to a route the team already uses, and takes none away.
- **A scope that opens no route is a bug**, and a test says so. The table of
  keys is read by the whole team to know what a key opens; a member the form
  offers and no route honours makes it say that wrong.
- A key is used by a machine and carries a **named human owner** who answers
  for it — a key per teammate is no anomaly. What a key never does is act _as_
  that person. An API call records the owner as the actor and names the key in
  the payload.
- A key never inherits its owner's role: its power comes from its scopes alone.
- Scopes read `resource:verb`. The two broad ones, `all:read` and `all:write`,
  are independent — one per verb, neither covering the other, and writing never
  implying reading.
- The secret is shown once, at creation, and stored as a SHA-256. There is no
  route that hands it over again.
- A key may only call so often. The bucket is counted **per process**, in
  memory, behind a `RateLimitStore` port — never in the database, which would
  mean a write on every call.

The whole team reads the table of keys; only a manager mints or revokes one.
See `docs/api-keys.md`.

---

## Tools, for a terminal client

Ganesh answers an MCP client at `/mcp/`, mounted inside the API: the same use
cases the routers reach, said to a terminal rather than drawn on a screen. The
server is `server/src/mcp/`, the brief is `docs/mcp.md`, and five rules hold
it together:

- **A tool is a question somebody asks, never a route.** Sixty routes turned
  into sixty tools is a model chaining six calls to answer one question and
  getting three of them wrong. `find_project`, `project_brief`, `project_news`, `my_month`,
  `what_changed`, `portfolio_status`, `team_mood`, `declare_time`,
  `record_review` — and the next one earns its place by being asked for. Tags are
  read by the tools that already answer about a project: `find_project` takes a
  `tag` (« les projets Chronopost »), `project_brief` says the tags of the project
  and of each lot apart. There is no `list_tags`, and no tool puts one on. A
  tool that is another one with a parameter left out is not a new question:
  `record_review` without a phase already posts on a thread, and a
  `post_update` beside it would only make a model choose between them.
- **A tool answers in sentences.** « 1,5 jour déclaré », never a field called
  `total`; and what it does not know, it **says** — an absent field is a field
  a model fills in on its own. `src/mcp/tools/say.py` is where a figure or a
  day becomes something a reader reads.
- **A tool opens a scope the way a route does**, through `@answers(scope)`,
  which registers it in `OPENED_SCOPES` and turns a domain refusal into a
  sentence the client can read. A scope opening nothing is still a bug, and
  the same test still says so.
- **A tool answers for the owner of the key, and writes for nobody else.**
  `my_month`, `declare_time` and `record_review` carry no `user_id`, and that
  is the guarantee rather than an omission: there is no colleague to hit by
  mistake. A write is refused **out loud** — a validated month, a day that is
  not a working one, a value the grid does not hold — because a tool can say
  what a route can only answer « 422 » to. And a refusal is **raised**, never
  returned: a write that did not happen must not read like one that did.
- **A tool convokes nobody.** `record_review` refuses a note carrying a
  mention rather than stripping it: a mention notifies the person it names,
  and a model recopying a name out of a thread it has just read would summon
  them for nothing. Removing it quietly would be worse — the caller would
  believe somebody had been named. The refusal says the thread is told anyway.
- **What the moods say is read by one tool, in aggregate, and by nothing
  else.** `team_mood` returns no name, no initials and no identifier, and a day
  fewer than three people answered is announced rather than averaged. Its scope
  is the one thing `NEVER_BROAD` holds: no « Tous » reaches it. Tell the team
  before the tool reaches them — the moods were given to an internal screen,
  and a frame changed quietly is what costs the answering rate.

---

## The assistant

A panel on the right, opened with ⌘J (Ctrl+J away from a Mac), that answers
questions about a project — « où en est le projet X ? », asked by somebody who
is not on it. Nothing in the sidebar announces it yet: whoever knows the
shortcut reaches it, a guest never does. Eleven rules hold it together:

- **« Où en est X ? » is read in the sheet and in the thread.** `project_brief`
  for the state — lots, budget, who is on it — and `project_news` for what the
  updates say, reported as their author's view on their day. The answer comes
  in four parts: État, Récemment, Qui y travaille, Points d'attention.
- **« Quand sera-t-il libre ? » is read in the grid and in the plan, never
  mixed.** `person_plan` reads what the person pre-entered — a fact — apart
  from what the plan de charge projects — a supposition — and the first week
  it leaves room. Time off project is said « hors projet », never by its
  label: absences share a row with sick days. It is on the assistant's shelf
  alone: `roadmap:read` opens the roadmap to keys and deliberately leaves
  « Planification » — the workload projection and its simulations — shut.
- **Its only source is the tools.** The model consults the tools of
  `src/mcp/tools/` — the same functions, the same sentences, the same use cases
  a terminal client reaches — in the API's own process, for the person signed
  in. `src/assistant/shelf.py` says which: they read, and they read the projects.
  Nothing that writes, and never the moods. No query is generated, ever.
- **The model is a way in, not a use case.** `src/assistant/` holds the loop,
  the prompt, the shelf and the one route that asks; it strings together
  `AdmitQuestionUseCase`, the model and `RecordExchangeUseCase`, and none of
  them calls another. The module `assistant` keeps what is business — the
  conversation, the exchanges, the verdicts. Two `import-linter` contracts hold
  it, as they hold the tools and the clock: nothing imports it but the entry
  point, and it names no repository of its own. No process is added: it runs
  in the API, as `src/mcp/` does. The tools learn who they answer for through
  `Caller`: a key and its owner, or a person.
- **A model that keeps asking is made to answer.** Five rounds of tools at
  most; past them, one more call with no tool declared and what was read
  handed back as plain text — shown the calls themselves, the model was
  measured writing one more even with no tool to call. The answer says what
  could not be read, which beats « indisponible ».
- **A question left unanswered is kept too, apart.** In
  `assistant_unanswered_questions`, with why (`WhyUnanswered` — the provider
  failed, the answer was cut short, the model kept asking) and what was read
  before it failed: the questions that fail are the ones most worth
  studying, and the log alone never said what was asked. Apart because it
  carries no answer, no verdict, no annotation and no rank — asked again, it
  is the same question. It is committed before the 503 that tells the
  person. A filter on a judgement keeps none: only an answer is judged.
- **Five exchanges, then a fresh conversation.** `Conversation` refuses the
  sixth, in the domain: a long thread drifts, and every turn sends the whole
  of it again. A follow-up goes with the conversation so far: each earlier
  question, what the tools read for it, and its answer.
- **Every exchange is kept**, question, answer, every tool asked and what it
  read back, the model, the tokens, the time — in `assistant_exchanges`, to
  study the assistant and improve it. The panel says so. A 👍/👎 under each
  answer is what turns the table into a sample. It is not in `audit_log`: a
  question is a reading, not a gesture.
- **The open sheet is the subject only of a question that names none.**
  « Où en est-il ? » from WAATcher's sheet is about WAATcher; « et sur
  Ganesh ? » from the same sheet is about Ganesh, the project — the
  application shares its name, and a name is looked up before anything else.
- **The exchanges are studied in the administration, by an administrator
  alone.** « Assistant IA », beside « Plateforme »: figures, conversations,
  and one opened whole with what every tool read back. `ExchangeArchive` reads
  everybody's and `ExchangeRepository` only the asker's — two ports, so that
  the panel's rule is never one forgotten argument away. Nobody is
  anonymised. An answer carries one **annotation**: a cause from a closed list
  (`Cause` — lecture fausse, phrase fausse, hors champ, bonne réponse) and a
  note; telling a wrong reading from a wrong sentence is the whole study. The
  asker's verdict stays theirs beside it. The export, CSV or JSON, saves
  exactly what the criteria keep. **Nothing is purged yet**, and the screen
  says how far back it goes; the day a retention is decided, mind that the
  clock of `src/scheduler/` does not start without `SMTP_HOST`.
- **Same model as the gazette**, `GEMINI_MODEL` and `GEMINI_API_KEY`, and the
  same contract: without a key the panel says it is not configured and nothing
  breaks. The model is asked not to reason before answering — measured, the
  same answers in a third less time.

## One's own bar

Everyone may take screens off their own sidebar, from « Mon profil ». Four
rules hold it together:

- **Hiding is a way of reading, never a door closed.** The palette still leads
  to every screen and the screen still answers at its address; permissions
  stay on the actions, as everywhere else.
- **It follows the person**, so it lives on the account (`users.hidden_screens`,
  `PUT /users/me/hidden-screens`) and not in `localStorage`, which is for what
  belongs to one browser, such as the fold of the bar. The route names no
  teammate: there is no colleague's bar to reach.
- **The server keeps paths, not a list of screens.** The screens live once, in
  `client/src/lib/navigation.ts`; a second list on the server would drift. The
  entity bounds what it stores (a path, at most 32, never « / »), and a path
  that no longer exists is ignored by the bar.
- **« Accueil » is never hidden**, nor is what the bar never lists
  (`isHideable`): a bar with no way back to where every sign-in lands would
  strand whoever hid it. Choosing is traced (`user.navigation_choose`).

## Production

One push to `main` deploys the API. Nothing else deploys it: no laptop builds
the production image, and no one holds a key to the host.

The client is on **AWS Amplify** at `ganesh.waat.tools`, the API on one **EC2
host behind Caddy** at `api.ganesh.waat.tools`, the database on **managed
RDS**. Same shape as NOMAD and SALSA, so that whoever is on call recognises
what they are looking at — and the runbook is `docs/deployment.md`.

Four rules worth knowing before touching `terraform/`, `docker-compose.prod.yml`
or the CD workflow:

- **The host is ARM.** The image is built for `linux/arm64`, and an amd64 one
  pulls without complaint before refusing to start. Never drop the platform
  from the build.
- **No secret goes through Terraform.** The state file is not a vault: the
  parameters are created empty and filled out of band with `put-parameter`.
  Nor does a secret go through the SSM payload, which is logged — the host
  reads Parameter Store itself.
- **The instance and the database carry `prevent_destroy`.** A plan that says
  `replace` on either is a plan to read again, not to apply: the instance holds
  Caddy's certificate store, the database holds everyone's declared months.
- **A deploy ends on the health check.** The API answering is what makes a
  deploy a success, and the migration runs once, inside the container, rather
  than in each worker as it boots.

**Production signs people in through Entra**, on an app registration of its
own on the tenant WAATcher already uses. `REQUIRE_AUTH` and `AUTH_ENTRA` are
both `true`: every request carries a token, and the token is one Entra signed.
The fallback door — one account, one password — is what `AUTH_ENTRA=false`
opens instead, never a second door open beside Entra, and it is the way back
in the day Entra turns everybody away.

The client id is written in two places, Amplify's environment and the API's,
and it is one value: the BFF relays the identity token, the API validates it
against that client id as the audience. Let the two drift and everybody signs
in, then gets a 401 on every call they make.

---

## Code conventions

### Python (backend)

- Strict typing everywhere — no `Any` without justification.
- **3.10+ typing syntax is mandatory** — native builtins, never the `typing`
  aliases:

  | Forbidden       | Required        |
  | --------------- | --------------- |
  | `Optional[X]`   | `X \| None`     |
  | `Union[X, Y]`   | `X \| Y`        |
  | `List[X]`       | `list[X]`       |
  | `Dict[X, Y]`    | `dict[X, Y]`    |
  | `Tuple[X, ...]` | `tuple[X, ...]` |
  | `Set[X]`        | `set[X]`        |
  | `Type[X]`       | `type[X]`       |

- No business logic in FastAPI routes.
- Business exceptions inherit from
  `src/shared/exceptions/domain_exceptions.py`.
- `async/await` everywhere on I/O — no blocking calls.
- No `print()` in production — use `logging`.

### TypeScript (frontend)

- No `any` — type explicitly or use the types Orval generates.
- Server components by default, `"use client"` only when needed.
- One component = one responsibility. Extract complex hooks into `src/lib/`.
- Every clickable element carries the `cursor-pointer` class.

---

## What must never be done

- Commit `.env` files, secrets or API keys.
- Bypass the commit hooks (`--no-verify`).
- Push straight to `main`.
- Disable a failing test instead of fixing it.
- Work around an `import-linter` contract or a `boundaries` rule instead of
  fixing the design.
- Call FastAPI straight from the browser, going around the BFF.
- Write an API type by hand instead of regenerating the Orval client.
- Leave commented-out code, or `TODO`s with no ticket attached.
