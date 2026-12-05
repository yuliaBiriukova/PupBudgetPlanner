# F-037 · Family jars

| | |
|---|---|
| Type | Feature |
| Milestone | M14 — Family planning |
| Priority | Medium |
| Status | Todo |
| Branch | `feature/F-037-family-jars` (planned on `plan/family-categories-budget-jars`) |
| Design | 🎨 3 prototype stories required (family jars on the Jars page, a family jar with each member's part and history, putting money in) |
| Approved | — |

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

## Acceptance criteria
- [ ] A person in a family creates a family jar; every member sees it on the Jars page next to their own.
- [ ] Each member puts money into it from their own accounts and takes out what is on them; their accounts show it as
      in jars, as with personal jars.
- [ ] The jar shows the total, progress to the goal, each member's part and the history with who did what.
- [ ] Leaving the family keeps the person's money theirs (point 4).
- [ ] A family jar can be planned in a person's month (and in the family's, after F-036).
- [ ] People without a family see no change.

## Tasks
- [x] Answers to Q-018 (owner, 2026-12-05).
- [ ] References and 3 prototype stories (`frontend/src/prototypes/F-037-family-jars/`); final prototype approved by
      the owner (I-003).
- [ ] Data: a jar owned by a family; each move keeps its person (by the account); leaving and the last member.
- [ ] API: family jars in the jar reads and moves; each member only moves money on their own accounts.
- [ ] UI: family jars on the Jars page, members' parts, Share with family.
- [ ] Storybook stories; ADR if the jar model changes.

## Design
References: — · Prototype stories: — · Chosen variant: — · Final prototype approved: —

## Tests
- Unit (backend): two members put money in, each takes out only theirs, parts and progress, leaving the family, a
  Hidden account's money unnamed.
- Unit (frontend): family jar with members' parts, Share with family.
- E2E (Playwright): two members fill one family jar; both see the total and their parts.
- Screens checked in Playwright screenshots (phone / desktop, light / dark).

## Notes
- After F-034 (done). Independent of F-035; its link to the family's plan comes with F-036.
