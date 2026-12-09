# F-035 · Family categories

| | |
|---|---|
| Type | Feature |
| Milestone | M14 — Family planning |
| Priority | Medium |
| Status | Done |
| Branch | `feature/F-035-family-categories` |
| Design | 🎨 3 prototype stories required (Family / Mine on the Categories page, "Share with family", what joining a family adds) |
| Approved | 2026-12-09, the final prototype (owner: "the prototype for f-035 is approved, build it") |

## Goal
When one person in the family adds a category (Pets), the others get it too, so everyone enters the family's money in
the same categories and the family's reports and budget (F-036) line up. Asked by the owner on 2026-12-03.

## Today
- Categories are personal (PRODUCT.md, business rule 5): everyone gets their own copy of the default set and changes
  it alone (F-029).
- The family views (F-024) merge categories of the same group and name on each read (`FamilyCategories`). A category
  only one person has shows only their money; one the other spells differently ("Pet" / "Pets") is two rows; a rename
  by one person splits a merged row in two.

## Agreed (Claude's proposal of 2026-12-03, accepted by the owner 2026-12-05, Q-016)
- A group or category is either **Family** or **Mine**.
  - **Family:** every member has it. Adding, renaming, moving to another group or hiding it is done for everyone.
  - **Mine:** only the person has it, as today (Piano lessons).
- **Linked copies, not one shared row:** each person keeps their own rows (their transactions keep pointing at them),
  and a family's copies carry the same link. So:
  - leaving the family only drops the link: the person keeps their categories, as Mine;
  - **joining** a family adds its Family categories to the newcomer's set; ones they already have with the same group
    and name are linked, not doubled;
  - the order of categories stays each person's own;
  - the family views merge by the link (and by group and name for Mine ones, as today), so a rename doesn't split a row.
- "Share with family" on a Mine category or group makes it Family (added for the others, or linked to theirs of the
  same name); "Make it mine" takes it back (the others keep their copies as Mine).

### Q-016 (owner accepted Claude's proposals, 2026-12-05)

| # | Question | Answer |
|---|----------|----------|
| 1 | Who changes Family categories | Anyone in the family (a couple), not only its owner |
| 2 | The categories people have when F-035 is released | Those every member has with the same group and name become Family, linked; everything else stays Mine until someone shares it |
| 3 | Hiding a Family category only for yourself (Car, for someone who doesn't drive) | Allowed: "Hide for me" keeps it for the others; "Hide for everyone" as today's hide |
| 4 | A Family category someone has transactions in is removed by another member | Hidden for everyone, as F-029 hides a category with transactions; nobody's transactions change |

## Acceptance criteria
- [x] A person in a family sees each group and category marked Family or Mine on the Categories page.
- [x] Adding a Family category (or group) adds it for every member; renaming, moving and hiding it changes it for
      everyone; a Mine one changes only for its person.
- [x] "Share with family" and "Make it mine" turn one into the other; same-named ones are linked, not doubled.
- [x] Joining a family adds its Family categories to the newcomer's; leaving keeps the person's categories as Mine.
- [x] The family views (Reports, Transactions, Budget) show a Family category as one row, also after a rename.
      (Reports and Transactions; the family's Budget comes with F-036 and uses the same merge.)
- [x] People without a family see no change.

## Tasks
- [x] Answers to Q-016 (owner, 2026-12-05).
- [x] References and 3 prototype stories (`frontend/src/prototypes/F-035-family-categories/`), 2026-12-09.
- [x] Final prototype approved by the owner (I-003), 2026-12-09.
- [x] Data: a family link on groups and categories; the rules in `CategorySet` / `FamilySet`; migration
      `AddFamilyCategories` linking the existing same-named ones (point 2).
- [x] API: changes to a Family category applied to every member's copy in one transaction; joining and leaving.
- [x] `FamilyCategories` merges by the link.
- [x] UI: Family / Mine on the Categories page, Share / Make it mine, the add form's choice.
- [x] Storybook stories; [ADR 0039](../../../decisions/0039-family-categories-linked-copies.md).
- [x] Prototype stories deleted (the real stories replace them).

## Design

### References (Mobbin, 2026-12-09)
- [Google Maps, saved lists](https://mobbin.com/screens/79846716-141d-468b-afad-a3b7cadebad5): a shared list is told
  apart by a small people icon in its own line, the private ones plain. Taken: mark the exception with a small icon,
  not every row.
- [Medium, your lists](https://mobbin.com/screens/9a490c97-0ed4-4904-8774-51ad5a65568f): a lock after a private list's
  count. Taken: the private category (F-030) keeps a lock.
- [Up, "by myself or with …"](https://mobbin.com/screens/fa212667-c4a4-4884-b612-a2dc7bcbc55c): who it's for as two
  plain choices with the other person's name. Taken: "You and Andriy" / "Only me" (Variant 1).
- [Apple Music, collaboration](https://mobbin.com/screens/2b526743-686c-48b3-bf4d-09b122eeb9b4): sharing is a row of its
  own with what it does and one button to stop it. Taken: "Share with family" / "Make it mine" as a row (Variants 2, 3).
- [Buddy, categories by person](https://mobbin.com/screens/16e9392b-852a-4952-b709-cc806fcbab95) and
  [Brex, my / all members' expenses](https://mobbin.com/screens/1bec3e82-7d91-4969-afcf-5cbfb8402845): the couple's
  categories with each one's part, and a switch between mine and everyone's. Taken: the switch of Variant 3.

### Round 1 (2026-12-09): three ways to show Family and Mine
*Prototypes / F-035 Family categories*, the real Categories page with the family's categories kept in the prototype.
Olena is in a family with Andriy: the default set is the family's; Piano lessons, English lessons (Andriy has one too,
so sharing links them) and the private Therapy are only hers, and so is the group Car; Games is hidden only for her.
Controls: *inFamily* off shows the page as today; *justJoined* on shows the note after joining
(`&args=justJoined:!true` on a link) with Pets and Cleaning marked new.

In every variant: a Family category's sheet has *Hide for me* (Andriy keeps it) and *Hide for everyone* (*Delete for
everyone* when neither has used it), asked again in the sheet; a group's sheet the same; a hidden-for-me tag says "for
you"; sharing a private category warns that it stops being private.

| Variant | Thesis | Link |
|---|---|---|
| 1: Mine is marked | Family is the usual look; a small person mark on what is only yours (tags and groups), "5 only yours" in the summary. The sheet has *Who has it*: *You and Andriy* / *Only me*, with what the choice does under it. | [open](http://localhost:6006/?path=/story/prototypes-f-035-family-categories--mine-is-marked&nav=false&panel=false&globals=viewport.value:!undefined) |
| 2: Two runs | Each family group's tags in two runs: "The family's: Andriy has them too" with the couple's initials, then "Only yours", each with its own + Add, so where you tap decides. The sheet has a row *Only you have it* → *Share with family* (or *Make it mine*), asked again. | [open](http://localhost:6006/?path=/story/prototypes-f-035-family-categories--two-runs&nav=false&panel=false&globals=viewport.value:!undefined) |
| 3: Family | Mine switch | A switch at the top, *The family's 29* / *Only mine 5*, shows one set at a time with whose it is; + Add adds to the set shown. The sheet as in Variant 2. The risk: in *Only mine* most groups say "No categories". | [open](http://localhost:6006/?path=/story/prototypes-f-035-family-categories--family-mine-switch&nav=false&panel=false&globals=viewport.value:!undefined) |

Chosen variant: **Variant 2 "Two runs"**, as it is (owner, 2026-12-09).

### Final prototype (approved 2026-12-09)
[Final prototype](http://localhost:6006/?path=/story/prototypes-f-035-family-categories--final&nav=false&panel=false&globals=viewport.value:!undefined): Variant 2. In a family, each family group's tags come in two runs: "The family's: Andriy has
them too" with the couple's initials, then "Only yours" after a dashed rule; each run ends with its own + Add, so a new
category is the family's or only yours by where it was added, and its sheet says which ("Andriy gets it too" / "Only
you have it"). A group only yours has a person mark after its name and one run. The summary counts the ones only
yours. A category's or group's sheet has a row *You and Andriy have it* → *Make it mine*, or *Only you have it* →
*Share with family*, asked again with what it does (a same-named one of Andriy's is linked; a private one stops being
private). A Family one has *Hide for me* and *Hide for everyone* (*Delete for everyone* when neither has used it); a
tag hidden only for you says "for you". After joining a family, a note says what came with it (marked new) and how many
of yours are now kept in step. Without a family the page is as today.

## Tests
- Unit (backend): adding, renaming, hiding a Family category for all; sharing and linking same-named ones; joining
  and leaving; merging by the link after a rename.
- Unit (frontend): Family / Mine marks, Share and Make it mine.
- E2E (Playwright): two family members; one adds a Family category, the other picks it in the quick-add form; a rename
  keeps one row in the family report.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

Done (2026-12-09):
- Backend: `FamilySetTests` (19, the domain rules), `CategoriesOverviewTests`, `FamilyCategoriesTests` (merging by the
  link after a rename), `CategoriesControllerTests` (Hide for me, a group's share and Make it mine).
- Frontend: `CategoriesPage.test.tsx`, "in a family (F-035)": the two runs and marks, adding to the family's run,
  Share asked again, Hide for me, the joined note closed.
- E2E: `e2e/family-categories.spec.ts`: Olena adds a family category on the Categories page, Andriy picks it in the
  quick-add form and spends in it, Olena renames it, the family report has one row with his money; through the API,
  a Mine one stays hers, Share / Make it mine, Hide for me leaves Andriy's.

## Notes
- **Options considered:** (A) one category set owned by the family: leaving would leave the person's transactions
  pointing at categories they no longer have; (B) a checkbox "also add for the family" with nothing kept in step:
  renames drift apart again. Linked copies keep today's model and keep them in step.
- Comes before F-036 (the family budget plans Family categories).
- Privacy (F-030): `IsPrivate` groups and categories stay Mine; sharing one asks first. Making a Family one private
  on the Privacy page makes it Mine (its link is dropped; the others keep their copies).
- The migration links the groups and categories every member of a family of two or more has with the same group and
  name (Q-016 point 2). It ran on the `dev` database when the API started on 2026-12-09; on production it runs with
  the release.
