# 0039. Family categories: linked copies in every member's set

- Status: Accepted
- Date: 2026-12-09

## Context

F-035 lets a family keep the same categories: a group or category is **Family** (every member has it, a change to it is
for everyone) or **Mine** (only its person has it). Until now categories were personal (F-015, F-029), and the family
views merged them by group and name on every read (F-024), so a rename by one person split a row in two. The owner
accepted linked copies (Q-016, 2026-12-05) over one family-owned set and over a checkbox with nothing kept in step.

## Decision

**Data model.**

- `category_groups.family_link` and `categories.family_link` (uuid, null for Mine): every member's copy of a Family
  group or category carries the same link. Each person keeps their own rows, so their transactions keep pointing at
  their own categories and each person's order stays their own.
- A copy is Family only while **another current member's copy carries the same link**. Leaving a family (or being
  taken out of it) clears the leaver's links; nothing else needs cleaning: a link nobody else carries counts as Mine.
- `is_hidden_for_me_only` on both: *Hide for me* (Q-016 point 3) hides only the person's copy; *Hide for everyone*
  hides every copy (`is_archived` as before) and clears it. A group hidden for me takes its shown categories with it,
  and they come back with it.
- `categories.is_new_from_family` and `family_members.categories_note_open`: after joining, the Categories page shows
  a note on what came with the family, marked new, until the person closes it.

**Rules** live in `Domain/Categories/FamilySet` (pure, tested alone) on top of `CategorySet` (F-029):

- Adding a Family category (or group) adds a copy to every member's copy of the group; one they have of the same
  group and name is linked instead. A rename or a move reaches every copy (a move into a Mine group makes the group the
  family's first); a name that clashes in anyone's set stops the change.
- Removing a Family category for everyone deletes every copy when nobody has a transaction in any of them, otherwise
  hides every copy (Q-016 point 4). Removing a Family group for everyone leaves it, as theirs, with anyone who still has
  categories of their own shown in it.
- *Share with family* links or adds copies (the group too) and makes a private one not private; *Make it mine* clears
  the person's links, and the others keep their copies. Making a category or group private (F-030) clears its link:
  private ones stay Mine.
- **Joining**: when the one who started the family was alone, the groups and categories both have by group and name
  become Family (as the release did, Q-016 point 2); otherwise the family's Family ones come to the newcomer, theirs of
  the same group and name linked, the others added and marked new. Private ones stay Mine.
- All of a change's rows, everyone's, are saved in one `SaveChanges`: one database transaction.

**Family views.** `FamilyCategories` merges copies by the link first (whatever each person calls them), then by group
and name as before, so a rename keeps one row.

**Release.** The migration links, in every family of two or more, the groups every member has by kind and name and, in
them, the categories every member has by name; private ones stay Mine.

## Consequences

- No change for people without a family: every link they have counts as Mine.
- With three or more members, *Make it mine* leaves the others linked among themselves.
- Each person's place for a Family category is their own: a new copy goes at the end of the others' group.
- Rejected: one family-owned set (leaving would strand the leaver's transactions) and a one-off "also add for the
  family" (names drift apart again).
