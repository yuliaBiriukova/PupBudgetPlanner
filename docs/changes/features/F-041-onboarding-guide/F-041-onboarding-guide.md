# F-041 · Onboarding guide

| | |
|---|---|
| Type | Feature |
| Milestone | M15 — Onboarding |
| Priority | Medium (proposed by Claude) |
| Status | Todo |
| Branch | `feature/F-041-onboarding-guide` (planned on `plan/onboarding-guide`) |
| Design | 🎨 3 variants on the design canvas required (the first visit, the guide, where it is opened again) |
| Approved | — |

## Goal
A new person understands how Pup Budget works and sets it up without someone explaining it to them. Asked by the
owner on 2026-12-25, as "an onboarding guide or something": its form is still open (Q-023).

## Today
- After signing up a person lands on Transactions, with the default categories and no accounts. A transaction needs an
  account, so the form can only say "Add an account first."
- The empty pages (Accounts, Transactions, Budget, Jars, Reports) each say what to do on that page. Nothing says in
  which order to start, or how the pages work together.
- Some rules can't be guessed: a transfer isn't an expense, jar money stays on its account, a month's budget is what
  you expect to earn, the family sees what each person allows.

## What a person should understand
1. **Accounts:** where the money is; one currency each, with the balance to start from.
2. **Transactions:** expenses, income and transfers; a transfer only moves money.
3. **Categories:** a ready set to change as they like.
4. **Budget:** plan the month from what you expect to earn, then see what's left.
5. **Reports:** built by themselves from the transactions.
6. **When they need it:** jars, taxes, the family and its privacy, the spreadsheet import, the app on the phone's home
   screen.

## To decide with the owner (Q-023, on the canvas)

| # | Question | Claude's proposal |
|---|----------|-------------------|
| 1 | Its form: a checklist of first steps, a guide page to read, a tour that points at parts of the screen, or a mix | A short checklist that opens the real forms, plus a guide page with a short section per topic. No tour: it is skipped easily, and every change of a screen can break it |
| 2 | Which steps are in the checklist | Add an account, add the first transaction, plan the month. Jars, taxes and the family are only in the guide |
| 3 | Who sees the checklist | New people, until the steps are done or they close it. People who already use the app only get the guide page |
| 4 | Where the guide is opened again | A row in Settings |
| 5 | Someone who came with a family's invite link | The same steps, plus a line on what the family sees and where to change it |
| 6 | Before or after the Ukrainian UI (M12) | Before; its texts are i18n keys, so M12 translates them with the rest |

## Acceptance criteria
To be made exact once Q-023 is answered.
- [ ] A new person sees what to do first right after signing up, and can get from there to their first transaction.
- [ ] The guide explains each topic in "What a person should understand" in short, simple words.
- [ ] It can be skipped, doesn't come back by itself on any device, and can be opened again at any time.
- [ ] A person who already has accounts and transactions isn't asked to start from the beginning.
- [ ] It works on a phone and on a desktop, in light and dark, with a keyboard and a screen reader.

## Tasks
- [ ] Q-023 answered on the canvas; the plan, the criteria and the tests updated with the answers.
- [ ] References, 3 variants, the final prototype approved.
- [ ] Backend, if the chosen form needs it: keep per person what was done or closed, with its migration.
- [ ] Frontend: the first visit, the guide and the way back to it, with their states, stories and i18n texts.
- [ ] The empty pages' texts checked against the guide, so they say the same.
- [ ] PRODUCT.md and DESIGN_RULES "Screen decisions".

## Design
References: —
Design canvas: `fafytib://canvas/pup-budget-planner/f041-onboarding-guide` (not started)
Chosen variant: — · Final prototype approved: —

## Tests
- Unit: which steps show as done, closing it, a person with data already, someone who joined a family.
- E2E (Playwright): a new person goes from sign-up through the first steps; closed, it stays closed after a reload;
  opened again from its place in the app.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): every state.

## Notes
- E2E tests sign up new people all the time: whatever shows on the first visit must not cover what they click.
- A later change to how a page works must update the guide's text too.
