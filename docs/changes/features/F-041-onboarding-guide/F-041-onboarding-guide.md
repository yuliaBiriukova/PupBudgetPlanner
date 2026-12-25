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
owner on 2026-12-25, as "an onboarding guide or something". Its form is a tour (Q-023, below).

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

### Answered by the owner on the canvas
Round 1, 2026-12-25 (questions 1, 3 and 6; picks sent with Send, not an approval to build):
- **Form:** a tour that points at parts of the screen, not the checklist and guide page Claude proposed.
- **Who:** only new people. Someone who joins a family by signing up is new too, so they see it.
- **Order:** before the Ukrainian UI (M12).

Round 2, 2026-12-25 (the tour's path, question 4):
- **Path:** through the pages. Each stop opens its page and points at the real button: *Add your first account* on
  Accounts, the + on Transactions, *Start empty* on Budget, then More.
- **Opened again:** a *Show the tour* row in Settings, before Import.

Round 3, 2026-12-25 (question 5):
- **Joining a family:** one more stop, on *What the family sees* on the Family page.
- **Desktop:** shown, no note. The + is the sidebar's *Add transaction*; the last stop points at the person's name.

Round 4, 2026-12-25 (the final prototype and this plan): **not yet**. The owner asked for no changes and wants it built
later. It isn't approved: before building, ask for the approval again; round 4 has the prototype to start from.

## The tour
| Stop | Page | Points at | With data already there (opened again) |
|------|------|-----------|-----------------------------------------|
| Start with an account | Accounts | *Add your first account* | *Add account* |
| Add what you spend | Transactions | the + (desktop: the sidebar's *Add transaction*) | the same |
| Plan the month | Budget | *Start empty* | *Change budget* |
| You choose what they see (only in a family) | Family | *What the family sees* | the same |
| The rest is in More (desktop: under your name) | Transactions | *More* (desktop: the name) | the same |

- A card by the lit part has the stop's title, one or two sentences, "1 of 4", *Skip* and *Next*; the last one has *Done*.
- It starts by itself once, when a new person first opens the app. *Skip*, *Done*, Esc and Back end it for good, on every
  device. People who have an account in the app before this change never get it by themselves.
- *Show the tour* in Settings starts it at any time.

## Acceptance criteria
- [ ] A new person sees the tour once, right after signing up; also when they signed up with a family's invite link.
- [ ] Each stop opens its page and points at its part, on the phone and on the desktop.
- [ ] Someone in a family gets the stop on what the family sees; others don't.
- [ ] *Skip*, *Done*, Esc and Back end it; it doesn't come back by itself on any device.
- [ ] People who already use the app don't get it by themselves.
- [ ] *Show the tour* in Settings opens it, also with accounts and a planned month.
- [ ] A stop whose part can't be shown (the page didn't load) is passed over; the tour never blocks the app.
- [ ] It works in light and dark, with a keyboard and a screen reader: focus stays in the card and goes back after it.

## Tasks
- [x] Q-023 answered on the canvas; the plan, the criteria and the tests updated with the answers.
- [x] References and 3 variants (round 1).
- [ ] The final prototype approved.
- [ ] Backend: when the person ended the tour, kept with their account, with its migration (people already there count as
      having ended it); read with the signed-in person, set when the tour ends.
- [ ] Frontend: the tour over the app's shell, its stops, the row in Settings; stories and i18n texts.
- [ ] E2E: `newPerson` ends the tour, so the other tests don't meet it.
- [ ] PRODUCT.md and DESIGN_RULES "Screen decisions".

## Design
References:
- [Headspace](https://mobbin.com/screens/ac582969-f8bf-4e48-b0f2-1004ab899907) (Mobbin): a tour card over the dimmed
  screen, its arrow on the part it explains, "1 of 3" and Next.
- [Rakuten](https://mobbin.com/screens/59565d84-046f-4602-90fe-41bf0c1ab0fd) (Mobbin): setup steps with a short hint
  and a tick each; used for the checklist, which was not chosen.

Design canvas: `fafytib://canvas/pup-budget-planner/f041-onboarding-guide` (round 1: the form, who sees it,
before or after M12; round 2: its path, where it is opened again;
round 3: joining a family, the desktop; round 4: the final prototype and the plan, for approval)
Chosen variant: a tour of the screen (round 1) · Final prototype approved: —

## Tests
- Unit: the stops with and without a family, with and without data, on both sizes; Next, Skip, Done, Esc; a part that isn't
  there; the backend keeps that the tour ended, and people from before the change don't get it.
- E2E (Playwright): a new person goes through the tour; skipped, it stays away after a reload; opened again from Settings.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): every state.

## Notes
- E2E tests sign up new people all the time: whatever shows on the first visit must not cover what they click.
- A later change to a button the tour points at must update its stop too.
- Not in the tour: how jars, taxes, reports and the import work. Their pages say it themselves.
