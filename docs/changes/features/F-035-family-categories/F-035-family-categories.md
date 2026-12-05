# F-035 · Family categories

| | |
|---|---|
| Type | Feature |
| Milestone | M14 — Family planning |
| Priority | Medium |
| Status | Todo |
| Branch | `feature/F-035-family-categories` (planned on `plan/family-categories-budget-jars`) |
| Design | 🎨 3 prototype stories required (Family / Mine on the Categories page, "Share with family", what joining a family adds) |
| Approved | — |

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
- [ ] A person in a family sees each group and category marked Family or Mine on the Categories page.
- [ ] Adding a Family category (or group) adds it for every member; renaming, moving and hiding it changes it for
      everyone; a Mine one changes only for its person.
- [ ] "Share with family" and "Make it mine" turn one into the other; same-named ones are linked, not doubled.
- [ ] Joining a family adds its Family categories to the newcomer's; leaving keeps the person's categories as Mine.
- [ ] The family views (Reports, Transactions, Budget) show a Family category as one row, also after a rename.
- [ ] People without a family see no change.

## Tasks
- [x] Answers to Q-016 (owner, 2026-12-05).
- [ ] References and 3 prototype stories (`frontend/src/prototypes/F-035-family-categories/`); final prototype
      approved by the owner (I-003).
- [ ] Data: a family link on groups and categories; the rules in `CategorySet` / the `Family` aggregate; migration
      linking the existing same-named ones (point 2).
- [ ] API: changes to a Family category applied to every member's copy in one transaction; joining and leaving.
- [ ] `FamilyCategories` merges by the link.
- [ ] UI: Family / Mine on the Categories page, Share / Make it mine, the add form's choice.
- [ ] Storybook stories; ADR (linked copies vs. one family-owned set).

## Design
References: — · Prototype stories: — · Chosen variant: — · Final prototype approved: —

## Tests
- Unit (backend): adding, renaming, hiding a Family category for all; sharing and linking same-named ones; joining
  and leaving; merging by the link after a rename.
- Unit (frontend): Family / Mine marks, Share and Make it mine.
- E2E (Playwright): two family members; one adds a Family category, the other picks it in the quick-add form; a rename
  keeps one row in the family report.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- **Options considered:** (A) one category set owned by the family: leaving would leave the person's transactions
  pointing at categories they no longer have; (B) a checkbox "also add for the family" with nothing kept in step:
  renames drift apart again. Linked copies keep today's model and keep them in step.
- Comes before F-036 (the family budget plans Family categories).
- Privacy (F-030): `IsPrivate` groups and categories stay Mine; sharing one asks first.
