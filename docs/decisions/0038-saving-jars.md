# 0038. Saving jars: money set aside inside real accounts, a history of moves, and jars in the month's plan

- Status: Accepted (amended by I-039, 2026-12-09: jars in any currency in the month's plan)
- Date: 2026-11-27

## Context

F-034 lets a person save for goals (a car, an apartment) in **jars**. The owner chose option B (Q-014): a jar is
symbolic, it sets money aside inside the person's real accounts, so account balances keep matching the bank and each
account says how much of it is free. Money goes in from an account, comes out back to one, moves between jars, and
the Budget page can put the month's saved money into jars. The month's plan (F-033) gets an amount per jar, counted
within its total (Q-015) but not as spending (owner, 2026-11-27).

## Decision

**Data model.**

- `jars` — the person's jars: name, icon and colour (enums stored as text), currency, optional `goal` (whole) and
  `target_month` (its first day), note, `created_at`, `closed_at`. A jar is never deleted: closing it keeps its
  history, takes it off the list and frees its money; deleting the person deletes their jars.
- `jar_moves` — every move into or out of a jar: `jar_id`, `account_id`, `date` (Kyiv's), `kind` (`PutIn`,
  `TakeOut`, `MovedIn`, `MovedOut`, `SavedMoney`), `amount` in the jar's currency (negative out) and `account_amount`
  in the account's, `other_jar_id` for a move between jars and `month` for a month's saved money. The jar's history
  names each line from its kind, so the texts stay in the app's i18n.
- Only moves are stored. **What is in a jar** (the sum of `amount`), **where it lies** (per account) and **what of an
  account is in jars** (the sum of `account_amount` over the open jars' moves) are worked out on each read, as the
  balances are (ADR 0022). An account's **free** money is its balance less that; below zero when spending ate into the
  jar money, shown as "… overspent" on its card.
- **Another currency** (Q-014, 1): putting in from an account in another currency converts at today's NBU rate; the
  move keeps both amounts. Taking out takes the account amount's **share** (taking out everything leaves nothing on the
  account, whatever the rate went in at). Moving between jars keeps to jars of one currency; the money stays on its
  account.
- An account with jar moves counts as used: it can't be deleted or change its currency, as with transactions.
- `jar_budgets` — the month's plan per jar (`budget_month_id`, `jar_id`, `amount`, `order`), copied with the rest when
  a month starts from the last one (only open jars). `BudgetPlan` counts them within the total beside the groups; the
  total's overflow says "The groups and jars add up to …". Closing a jar takes it out of this month's plan and later
  ones.
- **A jar in another currency in the plan** (I-039, replacing "only a jar in the month's currency"): its `amount` is
  kept in the **jar's currency** ($100). The total's rule counts it in the month's at **today's NBU rate**, checked when
  a line is saved; as before only what a change makes worse is refused, so the rate moving later never blocks other
  lines. Planning a jar whose currency has no rate today is refused (409); one already planned then counts as nothing.
  `MonthBudget.jarRates` gives the page today's rates for the person's jar currencies, so it shows "$100 ≈ 4 135 ₴" and
  checks the same rule; `BudgetJarLine` names the jar's currency, and *set aside of planned* compares in it.
- `MonthBudget` adds the month's **income**, its **jars** (planned, set aside this month; the month's saved money counts in its own month's
  plan whenever it goes in, B-053) and its **saved money** two
  ways: what's left of the groups' budgets (nothing over counted; a group without its own budget with its categories'
  sum) and income minus expenses, with what went into jars from that month's saved money already. Money put into
  jars is **not spending**: Spent and Left don't change; *Not in any group* is what's left after the groups and jars.
- `AccountItem.inJars` and `AccountsTotal.inJars` (at the same rates as the total) give the Accounts and Jars pages
  their split. In a family view someone else's account says what of it is in jars only when it is shared in full
  (F-030), so a balance-only card doesn't tell their jars.

**API** (personal, no `who`): `GET /api/jars` (the open jars with their places, history and this month's plan),
`POST /api/jars`, `PUT /api/jars/{id}` (the currency stays once money went in), `POST /api/jars/{id}/close`,
`POST /api/jars/{id}/moves` (`In` typed in the account's currency, `Out` / `Move` in the jar's; only as much as the jar
has on that account comes out), `POST /api/jars/saved-money` (a month's saved money split across jars, each part typed
in the month's currency and from an account in the month's currency or the jar's; a jar in another currency gets it at
today's NBU rate, I-039; together not more than the chosen way's amount less what went in before, counted back in the
month's currency),
`PUT /api/budget/jars/{id}`.

## Consequences

- Balances, reports and the balance at month end don't change: jar moves are not transactions.
- Putting in more than an account's free money is allowed (the form warns); the account then shows it overspent.
- The reminder on the 1st is unchanged: the saved money is offered on the Budget page, by a past month's *… is over*
  card at the end of its Jars card.
- A shared family jar is left for later.

## Update (B-032, 2026-12-11): saved money is what's left of the month's budget

"Left of the budgets" added each group's leftover floored at zero, so one group's overspending never took from
another's leftover and spending in groups with nothing planned wasn't counted: a month that spent 14 000 of its
13 000 could put 4 000 into jars. Now it is the month's total less all the month's spending, never below zero, in the
report currency (a total kept in another currency at today's NBU rate, I-042). Every planned month has a total
(I-044). Income minus expenses is unchanged.

## Update (I-043, 2026-12-11): jar money comes out of what's left of the month

Q-014's "jar money isn't an expense, the month's spent and left don't change" let a person put 15 000 of a 20 000
month into a jar, spend 10 000 more and still read "within the month". Now the month's jar money comes out of what's
left of it: the money put into jars by hand during the month (*Put in* less *Take out*, by the day of the move) and the
month's saved money put into jars (by the month it was), never below zero. It still isn't spending: *Spent*, reports
and balances don't change. Moves between jars and planned jar lines not filled yet don't count.

- **Whose month** (owner, 2026-12-11): a person's month counts their own jars and their own month's saved money
  (into any jar, a family one too); the family's month counts the family's jars, whoever put the money in, and the
  family's month's saved money. A jar move gets a `for_family` flag for the family's saved money.
- **One number for both**: the API's saved money `intoJars` is this jar money, so the saved money card offers only
  what the month's left still has, and the page takes the same number out of the month's left.
- **The family's month** gets saved money: what's left of its budget (it has no income), put into the family's jars
  from each person's own accounts.
