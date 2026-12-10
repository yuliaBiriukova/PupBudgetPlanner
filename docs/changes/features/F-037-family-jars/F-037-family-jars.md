# F-037 · Family jars

| | |
|---|---|
| Type | Feature |
| Milestone | M14 — Family planning |
| Priority | Medium |
| Status | Done |
| Branch | `feature/F-037-family-jars` (planned on `plan/family-categories-budget-jars`) |
| Design | 🎨 3 prototype stories required (family jars on the Jars page, a family jar with each member's part and history, putting money in) |
| Approved | 2026-12-10 — the final prototype (variant 1), owner: "prototype for f-037 is approved, build it" |

## Goal
The family saves for a shared goal (an apartment, a vacation) in one jar that every member puts money into, and sees
how close the goal is and who put in how much. Asked by the owner on 2026-12-03; F-034 agreed "personal jars for now;
a shared family jar later".

## Today
Jars are personal (F-034): a jar sets money aside inside the person's own accounts (account balances don't change, the
account shows how much is free), has one currency, an optional goal and target month, and can be planned in the
person's month (F-033).

## Agreed (Claude's proposal of 2026-12-03, accepted by the owner 2026-12-05, Q-018)
- A jar is either **mine** or **the family's**. A family jar works like a personal one (F-034: money set aside inside
  real accounts, one currency, goal, target month, progress, history) but every member sees it and puts money into it
  **from their own accounts**.
- It shows the total saved, the goal and each member's part ("Yulia 40,000 · Vlad 25,000"), and a history of who put
  in or took out what, and when.
- **Taking out:** each person takes out only what is on their own accounts (the money stays where it really is, so
  only its owner can free it).

### Q-018 (owner accepted Claude's proposals, 2026-12-05)

| # | Question | Answer |
|---|----------|----------|
| 1 | Who creates, edits and closes a family jar | Anyone in the family |
| 2 | A personal jar turned into a family one | Allowed ("Share with family"), with its money and history; back only while no one else has put money in |
| 3 | Money set aside from a **Hidden** account (F-030) | Allowed; the others see the amount and who put it in, not the account |
| 4 | Someone leaves the family | Their part stays theirs: offered to move it into a personal jar with the same name, or to free it. The last one to leave keeps the jar as personal |
| 5 | Planning it in the month | In a person's own plan as "my part this month" now; in the family's plan (F-036) once that is built |
| 6 | The month's saved money (F-034, splitting into jars) | Family jars are offered next to personal ones |

**Point 5 changed by the owner (2026-12-10, while building):** "My jars show in my budget plan and family jars in
family budget plan". Your own month's *Jars* card plans only your own jars; the family's month (F-036) has a *Jars* card
of its own that plans the family's jars, and anyone in the family changes it. Point 6 stays as agreed: the month's saved
money is your own, so splitting it into jars still offers the family's jars next to yours (your money goes into your
part); the family's month has no saved-money card.

## Acceptance criteria
- [x] A person in a family creates a family jar; every member sees it on the Jars page next to their own.
- [x] Each member puts money into it from their own accounts and takes out what is on them; their accounts show it as
      in jars, as with personal jars.
- [x] The jar shows the total, progress to the goal, each member's part and the history with who did what.
- [x] Leaving the family keeps the person's money theirs (point 4).
- [x] A family jar is planned in the family's month (owner, 2026-12-10: point 5 above); your own month plans your own
      jars.
- [x] People without a family see no change.

## Tasks
- [x] Answers to Q-018 (owner, 2026-12-05).
- [x] References and 3 prototype stories (`frontend/src/prototypes/F-037-family-jars/`); final prototype approved by
      the owner on 2026-12-10 (I-003). The prototype stories were deleted with the build; the real stories replace them.
- [x] Data: a jar owned by a family (`Jar.FamilyId`, `SharedAt`); each move's person is its account's owner; the family
      month's jar lines (`family_jar_budgets`); leaving, the last one leaving, a deleted account and a deleted family.
- [x] API: family jars in the jar reads and moves; each member only moves money on their own accounts; Share with
      family (`POST /api/jars/{id}/share`), Make it mine (`POST /api/jars/{id}/make-mine`), the family month's jar
      plan (`PUT /api/budget/family/jars/{id}`), leaving with `keepJarParts`.
- [x] UI: family jars on the Jars page, members' parts, Share with family, the family month's *Jars* card, the leave
      dialog's choice.
- [x] Storybook stories; ADR [0041](../../../decisions/0041-family-jars.md).

## Design

### References (2026-12-10)
- [PayPal pool](https://mobbin.com/screens/328f3e01-26f1-4efe-a5b7-be456aab3276) — the pool's balance, "amount received of
  the goal" with its bar, then activity: the total first, who paid in below.
- [Cash App pool](https://mobbin.com/screens/1efab65b-1b31-47e1-bf58-c7f838bff7e2) — activity rows with each person's
  picture and "+ $1": who did what in one glance.
- [Copilot goal](https://mobbin.com/screens/05aab1e8-fbad-4e62-8a25-9503b57af6ae) — "Contributions" by account under
  the goal: where the money sits, as our "Where it lies".
- [Monzo pot](https://mobbin.com/screens/6313ef32-34a5-4e7b-8e8a-84523ef5f6e3) — activity with initials in a circle,
  the goal bar with the date left; the initials taken for the history and the parts.
- [N26 spaces](https://mobbin.com/screens/5360090e-5d43-40e9-9311-36954062399f) — a shared space sits in the same list
  as one's own, marked "Shared with Katie": variant 1's "With Andriy".
- [Chime family group](https://mobbin.com/screens/f43cc47c-879d-4fa7-8111-0a66b0d8f6e0) — history in words
  ("You added …", "… paid you"): our lines "Andriy put in from Salary card".

### Brief
- **Who and when:** the couple, on the phone after payday putting money in; on the desktop now and then to see how close
  the goal is and who has put in what.
- **The one job:** see the shared goal's progress and each one's part, and put your own part in.
- **The subject's world:** one glass jar on the shelf at home that both drop money into (F-034's drawn jars).
- **Feeling:** "we're doing it together", fair and calm, nobody's money hidden in the total.
- **The bold element:** the jar's glass itself showing whose money is in it.

### Round 1: prototype stories (2026-12-10)
All three on the real app as Olena in a family with Andriy: two family jars (the Apartment, hers shared with the family,
Andriy's part partly from a Hidden account; Italy in September, which Andriy started) next to her own four. In every
variant a family jar's window shows each one's part, where the money lies (Andriy's Hidden account as "A hidden account
of Andriy's"), the history with who did what, and "You can take out only your …"; Take out offers only Olena's
accounts. New jar starts with *Mine / The family's*; a personal jar's pencil has *Share with family* at the end of the
form, a family jar's says who saves in it and *Make it mine* is off while Andriy has money in it.

| Variant | Thesis | Link |
|---|---|---|
| 1 Layers in the glass | One shelf, the family's jars first; a family jar's glass is filled in layers, your part at the bottom in the jar's colour and Andriy's over it in its tint, with "With Andriy" under it; the window has "Who put in what" with shares | [Variant 1](http://localhost:6006/?path=/story/prototypes-f-037-family-jars--variant-1&nav=false&panel=false&globals=viewport.value:!undefined) |
| 2 Two shelves | "The family's" shelf with each one's part under every jar, then "Only yours" after a dashed rule (as F-035's categories); the summary adds what is in the family's jars together; the window shows Everyone / You / Andriy, one person's money and history at a time | [Variant 2](http://localhost:6006/?path=/story/prototypes-f-037-family-jars--variant-2&nav=false&panel=false&globals=viewport.value:!undefined) |
| 3 Your part, the family's in the lens | The page follows Whose money, as the Budget page does (F-036): on Me a family jar is your part (filled) of everyone's (a dashed line), so the shelf and the summary are only your money; Family shows the family's jars whole with each one's part and a band; the window opens with your part | [Variant 3](http://localhost:6006/?path=/story/prototypes-f-037-family-jars--variant-3&nav=false&panel=false&globals=viewport.value:!undefined) |

Not in the prototypes, proposed as written: planning (Q-018 point 5) — your own month's *Jars* card offers a family jar
as "your part this month", and the family's month (F-036) gets a *Jars* card with the family's jars; leaving the family
(point 4) asks on the Family page what to do with your part (a personal jar with the same name, or free it).

### Final prototype (2026-12-10, approved)
The owner picked variant 1 without changes ("Variant 1"). Its story was deleted with the build (the links above and
this one no longer open); the screens it drew are now the app's own stories (see "Built").

- **Jars page:** one shelf, the family's jars first, then your own and the dashed *New jar*. A family jar's glass is
  filled in layers to the progress: your part at the bottom in the jar's colour, the others' over it in its tint with
  the jar's colour as its top line; under the goal the members' initials and "With Andriy". *Set aside* and *Free to
  spend* stay your own money (your part of family jars included); *Where the jar money lies* stays your accounts.
- **A family jar's window:** "Saved together" and the total, a bar split by who put the money in, the goal and what is
  to go, "Together, save … a month to make it by …", your plan for the month; *Who put in what* (each one's colour,
  share and amount); *Where it lies* with each one's initial (your accounts named, another's as "Salary card,
  Andriy's", a Hidden one as "A hidden account of Andriy's"); *History* folded, each line in words with the person's
  initial ("Andriy put in from Salary card", "You shared Apartment with the family", "Andriy started the jar");
  "You can take out only your …: Andriy's part stays on his accounts, and only he can free it"; *Take out* (your
  accounts only) and *Put in*.
- **New jar:** *Mine / The family's* at the top, a line saying who sees it and puts money in.
- **Edit:** a jar of yours ends with "Only you save in it" and *Share with family* (then *Save and share*); a family jar
  with "You and Andriy save in it" and *Make it mine*, off while anyone else has money in it; *Close jar* frees each
  one's money on their own accounts.
- Not drawn, as proposed above: planning (your month's *Jars* card offers a family jar as your part; the family's month
  gets a *Jars* card) and leaving the family (your part becomes a personal jar or is freed).

References: above · Prototype stories: above · Chosen variant: 1 "Layers in the glass" (2026-12-10) · Final prototype
approved: 2026-12-10 ("prototype for f-037 is approved, build it")

## Built (2026-12-10)
As the final prototype, with what it didn't draw:
- **Planning** (point 5 as the owner changed it): the family's month has a *Jars* card that plans the family's jars,
  without the saved-money card; your own month's card offers only your own jars.
- **Leaving the family:** with money of yours in the family's jars, the leave dialog asks "Your money in the family's
  jars": *Keep it in jars of my own* (a jar of yours with the same name, the default) or *Make it free to spend*; it stays
  on your accounts either way. The last one leaving is told the family's jars become their own. Removing someone keeps
  their part in jars of their own; deleting an account or the family closes or hands over its jars (ADR 0041).
- **Texts:** another person is "their" in the app's words ("…stays on their own accounts, and only they can free it"),
  not "his"; the history ends with who started the jar or shared it with the family, and when.
- **Who is listed:** everyone in the family, also before they put money in; someone who left only while they still have
  money in the jar.

Stories: *Jars / Jars page* —
[In family](http://localhost:6006/?path=/story/jars-jars-page--in-family&nav=false&panel=false&globals=viewport.value:!undefined),
[In family, desktop](http://localhost:6006/?path=/story/jars-jars-page--in-family-desktop&nav=false&panel=false&globals=viewport.value:!undefined),
[Family jar window](http://localhost:6006/?path=/story/jars-jars-page--family-jar-window&nav=false&panel=false&globals=viewport.value:!undefined),
[New family jar](http://localhost:6006/?path=/story/jars-jars-page--new-family-jar&nav=false&panel=false&globals=viewport.value:!undefined),
[Share with family](http://localhost:6006/?path=/story/jars-jars-page--share-with-family&nav=false&panel=false&globals=viewport.value:!undefined);
*Budget / Budget page* — [Family jars](http://localhost:6006/?path=/story/budget-budget-page--family-jars&nav=false&panel=false&globals=viewport.value:!undefined).

## Tests
- Unit (backend): a family jar's parts by whose account the money is on, taking out only one's own, sharing and making
  it one's own again, leaving (keep or free), the family month's jar lines.
- Unit (frontend): the family's jars first with "With Andriy"; the window's parts, places (a Hidden account unnamed)
  and history; New jar for the family; Share with family and Make it mine; the family month plans only the family's
  jars; the leave dialog's choice.
- E2E (Playwright, `e2e/family-jars.spec.ts`): Olena adds a family jar and puts money in, Andriy puts money in from his
  own account, both parts show; Andriy leaves keeping his part in a jar of his own.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- After F-034 (done). Independent of F-035; its link to the family's plan comes with F-036.
