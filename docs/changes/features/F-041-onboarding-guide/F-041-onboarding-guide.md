# F-041 · Onboarding guide

| | |
|---|---|
| Type | Feature |
| Milestone | M15 — Onboarding |
| Priority | Medium (proposed by Claude) |
| Status | Done |
| Branch | `feature/F-041-onboarding-guide` (planned on `plan/onboarding-guide`) |
| Design | 🎨 3 variants on the design canvas required (the first visit, the guide) |
| Approved | 2026-12-31, by the owner on the canvas `f041-onboarding-guide` (round 18: Approve) |

## Goal
A new person understands how Pup Budget works and sets it up without someone explaining it to them. Asked by the
owner on 2026-12-25, as "an onboarding guide or something". Its form is a few pages with one example, then the first account (Q-023, below).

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

Round 5, 2026-12-26 (the form again; sent with Send, not an approval to build): the owner wants the guide to make clear what a person needs to do.
In the tour of round 4 one could press *Next* to its end with nothing set up. Four to compare on the phone:
- **Set up together** (Claude's proposal): three steps named at the start. Each lights the app's real button and says what
  to tap and why; the person adds their own account, expense and month's budget, and after each a card says what happened
  ("250 ₴ is taken from Mono black"). It ends with what to do each day.
- **A list of steps** on Transactions, the next one open with its reason and button, until all three are done or hidden.
- **An example first:** three pages with one example (accounts, an expense, what is left), then the first account's form.
- **The earlier tour**, as in round 4.

Answer: **an example first**; the owner wants to see each step separately. It replaces round 1's tour.

Round 6, 2026-12-26 (each step on its own; sent with Send): step 1 *Add what you have*, step 2 *Write down what you spend*
(now with the plus and the minus to tap), step 3 *See what you can still spend* (says to give each category a part).
The owner's notes:
- Step 1: it isn't obvious that one must add an account; show where it is.
- Step 2: "+ then −" looks weird, try something else; show where it is.
- Step 3: the same as step 1; show the planning of the budget.
- Add a step about reports.

Round 7, 2026-12-26 (the steps redrawn; sent with Send): four steps, *First, add an account*, *Add what you spend*, *Plan
the month*, *See where the money goes*. Each has a line on why, what to do in two or three numbered lines, and a picture
of the app's page with its bottom bar, the same numbers on the places to tap. The plus is drawn with its three buttons
open and named. After the last step the first account's form opens.
The owner: "I don't like any of this. Looks out of brand." Its small drawn screens in a frame and its number dots are not
used again.

Round 8, 2026-12-26 (three directions in the app's own look; sent with Send), the same four steps in each:
- **Your real pages** (Claude's proposal): the app's real pages filled with an example, under the sign-in page's charcoal
  band with the words; the place to tap has the accent ring.
- **One receipt:** one page, a till receipt with four lines, what to do on the left and where on the right.
- **Big numbers:** charcoal pages where an example's figures tell the step; the bottom bar shows where.

The owner sent *Your real pages* with the note "bring back the version I selected in round 1". They meant
round 5's *An example first* (see round 9).

Round 9, 2026-12-26 (round 1's tour again; sent with Send), three to compare on the phone:
- **With your later notes** (Claude's proposal): the same tour, its words say what to do and where, the last stop is
  reports in More, and its last button opens the form for the first account.
- **As it was in round 1.**
- **Your notes, over filled pages:** the same words, each stop over its own page filled with an example.

The owner sent the first one with the note "I meant the "example first" look". So the guide is **an example first**, in
round 5's look; the tour of the screen is out.

Round 10, 2026-12-26 (round 5's look with round 6's notes; sent with Send): four steps, *First, add an account*, *Add what
you spend*, *Plan the month*, *See where the money goes*, then the first account's form. Two ways to show where to tap:
- **In the app's bottom bar** (Claude's proposal): the app's own bar stays in sight with the place lit; the plus shows in
  its step.
- **In a line under the words**, with the place's icon.

The owner sent the second one with the note "Instead of line show the menu above Next button. Show me the comparison".

Round 11, 2026-12-27 (sent with Send), the comparison: the app's menu **above *Next*** with the place lit, in step 2 the
plus over it (Claude's proposal); the line under the words; the menu at the bottom, below *Next*.

Answer: **above *Next***, with three changes: light *Transactions* in the menu in step 2 too; put a shadow on the menu's
other options, so the lit one stands out; "remove Account block from step 1".

Round 12, 2026-12-27 (sent with Send): the first two are drawn. Which block the third means is asked, each drawn: the
balance in step 2 (Claude's proposal), both cards in step 1, or the second card in step 1.

Answer: **the balance in step 2** goes; one more transaction in step 2.

Round 13, 2026-12-27 (the final prototype and this plan, for approval): the phone and the computer for
someone who joined a family, and the guide opened again from Settings.
Answer: **approve with changes**, and another round first, so nothing is built yet. The phone: "they" becomes "your
family". The computer: "should be fullscreen and menu should be the same as in the app". Settings: yes. All of it: "check
the wordings for AI slop".

Round 14, 2026-12-30 (the final prototype again with these changes, for approval). Every text is rewritten
in plain words that say what to do; the plan is the same.
Answer: **not yet**. The computer: *Back* and *Next* keep the phone's order; *Add transaction* must stand out; the last
page opens the menu under your name with Family lit. The phone: should step 2 name income and transfer; step 3 is about
the budget; Reports, and Family, under More should be better. Settings: "maybe instead of onboarding guide we'd add a user
manual as a separate feature?".

Round 15, 2026-12-31 (sent with Send). Drawn: the computer's three changes; step 2 with an expense, an
income and a transfer; step 3 is *Plan your budget*; More is drawn open with the page lit. Asked:
- **Where Reports are on the phone:** in the menu, five places with smaller names (Claude's proposal), or under More as
  today. The first changes the app's menu (I-058), so it would be an improvement of its own, built before the guide.
- **The guide or a user manual:** both, the manual as its own feature later (Claude's proposal), only the manual, or only
  the guide.
Answer: **Reports stay under More**: only *More* is lit in the menu, and the words say Reports are there, as on the family
page. **Both** the guide and a manual; the manual is [F-042](../F-042-user-manual/F-042-user-manual.md), designed when it
is started. On the computer *Add transaction*'s ring and the opened menu's white border are not right yet: other looks.

Round 16, 2026-12-31 (sent with Send). On the computer, each drawn:
- **Add transaction:** with a label beside it, "This button is on every page", as the phone says of the plus (Claude's
  proposal), or in the look of the menu's lit row.
- **The opened menu on the family page:** as in the app, with Family in the open page's look (Claude's proposal), or in
  the shade without a border, Family lit.
The phone with round 15's answers is shown too.
Answer: **the label**, but without the tooltip's bubble ("we do not use such things"); **the menu in the shade**, without a
border; the phone is good.

Round 17, 2026-12-31 (the final prototype and this plan, for approval). The label is plain words beside
the button, as the phone has beside the plus. The Settings text uses the steps' new names.
Answer: **not yet**. The computer: the words beside *Add transaction* go; the row the button is in is lit, with the menu
rows' corners. The phone: ok. Settings: **no guide there**, "because we'll have user manual later" (F-042).

Round 18, 2026-12-31 (the final prototype and this plan again, for approval).
Answer: **approved**; the computer: ok.

## The guide
Full pages over the app, one example on each: a picture made of the app's own parts, a title, one or two sentences, and
the app's menu with the place lit and its other options in the shade.

| Page | The picture | Lit in the menu |
|------|-------------|-----------------|
| First, add an account | Two account cards, a bank card and cash | Accounts |
| Add your transactions | A receipt with an expense, an income and a transfer | Transactions, with the plus over the menu ("The plus is on every page") |
| Plan your budget | What you expect to earn, divided between categories, and what is free | Budget |
| Check your reports | What was spent in the month, by category | More (computer: Reports) |
| You choose what your family sees (only in a family, the last one) | What the family sees: transactions, accounts, private categories | More (computer: the row with your name, its menu open on Family) |

- "1 of 4" and *Skip* are at the top; *Back* and *Next* at the bottom. The last page has *Add your first account*, which
  opens the first account's form on Accounts.
- **Phone:** the menu is above *Next*. **Computer:** the guide fills the window. The app's own sidebar
  stays in sight, in the shade, with the place lit (on its page the row of *Add transaction* too, with the menu rows' corners); on the
  family page the menu under the person's name is open, in the shade without a border, *Family* lit. The words are at the left and the
  picture at the right, one under the other in a narrow window. The words name the computer's places.
- The menu and the pictures are only to look at: a tap on them does nothing.
- It starts by itself once, when a new person first opens the app. *Skip*, the last button, Esc and the phone's Back end
  it for good, on every device. People who have an account in the app before this change never get it by themselves.
- It can't be opened again: Settings has no row for it (round 17). Later the user manual (F-042) is there for that.

## Acceptance criteria
- [x] A new person sees the guide once, right after signing up; also when they signed up with a family's invite link.
- [x] Each page shows its example and lights its place in the menu, on the phone and on the computer.
- [x] The last button opens the form for the first account.
- [x] Someone in a family gets the page on what the family sees; others don't.
- [x] *Skip*, the last button, Esc and Back end it; it doesn't come back by itself on any device.
- [x] People who already use the app don't get it by themselves.
- [x] On a low phone (600 px) every page fits or scrolls, with *Next* in reach.
- [x] It works in light and dark, with a keyboard and a screen reader: focus stays in the guide, and the app
      can be used again after it.

## Tasks
- [x] Q-023 answered on the canvas; the plan, the criteria and the tests updated with the answers.
- [x] References and 3 variants (round 1).
- [x] The final prototype approved (round 18, 2026-12-31).
- [x] Backend: when the person ended the guide, kept with their account, with its migration (people already there count as
      having ended it); read with the signed-in person, set when the guide ends.
- [x] Frontend: the guide over the app's shell, its pages; stories and i18n texts.
- [x] E2E: `signUpThroughApi` ends the guide, so the other tests don't meet it; tests that sign up on the page skip it.
- [x] PRODUCT.md and DESIGN_RULES "Screen decisions".

## Design
References:
- [Headspace](https://mobbin.com/screens/ac582969-f8bf-4e48-b0f2-1004ab899907) (Mobbin): a tour card over the dimmed
  screen, its arrow on the part it explains, "1 of 3" and Next.
- [Rakuten](https://mobbin.com/screens/59565d84-046f-4602-90fe-41bf0c1ab0fd) (Mobbin): setup steps with a short hint
  and a tick each; used for the checklist, which was not chosen.
- [Monarch](https://mobbin.com/screens/03aae06d-d2f8-40fd-9646-d097571ca6dd) (Mobbin): the setup steps on the home page,
  ticked as they are done, and a way to hide them; for round 5's list.
- [Cleo](https://mobbin.com/screens/11d798f8-7610-4f9e-9501-54edde995aad) (Mobbin): each step has a line on why; for
  round 5's opening card.

Design canvas: `fafytib://canvas/pup-budget-planner/f041-onboarding-guide` (round 1: the form, who sees it,
before or after M12; round 2: its path, where it is opened again;
round 3: joining a family, the desktop; round 4: the final prototype and the plan, for approval; round 5: which form makes
clear what to do; round 6: the example's three steps, one by one;
round 7: the four steps with where to tap; round 8: three directions
in the app's look; round 9: round 1's tour again; round 10: the example's
four steps, where to tap; round 11: the menu above Next, compared; round 12: the lit menu,
which account block goes; round 13: the final prototype and the plan, for approval; round 14: the same with the owner's changes; round 15: Reports on the phone, a user manual;
round 16: *Add transaction* and the opened menu on the computer; round 17: the
final prototype and the plan, for approval; round 18: the same with the owner's changes)
Chosen variant: an example first (round 5, again in round 9) · Final prototype approved: 2026-12-31 (round 18)

## Tests
- Unit: the pages with and without a family, on both sizes; what is lit in the menu; Next, Back, Skip, Esc, the last
  button; the backend keeps that the guide ended, and people from before the change don't get it.
- E2E (Playwright): a new person goes through the guide to the first account's form; skipped, it stays away after a
  reload.
- Screens checked in Playwright screenshots (phone / desktop, light / dark): every state.

## Notes
- E2E tests sign up new people all the time: whatever shows on the first visit must not cover what they click.
- The guide uses the app's own menu and icons, so they follow a later change; its words must be updated by hand.
- Not in the guide: how jars, taxes and the import work. Their pages say it themselves.

## How it is built
- **Server:** `users.guide_ended_at`; the migration sets it for everyone already there. `CurrentUser.showGuide` says
  whether to show the guide, `POST /api/me/guide/end` ends it.
- **App:** `features/guide`, shown by `SignedInLayout` over the shell, which is inert under it. It closes at once and
  tells the server after; when the server can't be told, the guide comes back the next time the app opens.
- The last button goes to Accounts, which opens its form for a new account.
- Found on the way: after a reload with a pop-up open, the browser kept that pop-up's Back step for good. The page takes it
  over now (`popupHistory.ts`).
