# Product

## Problem

Today we track every expense and income daily in a mobile app (Monefy), and at the end of each month
copy category totals by hand into a Google Sheets spreadsheet — one sheet per person per year.
That is double work, and the free Monefy version has no custom categories and no multiple currencies.

## Goal

One web application where each person enters daily expenses, income and transfers, and the
monthly / yearly report (the same shape as the spreadsheet) is built automatically — per person and
for the whole family. Works well on a phone and on a desktop. While the app is for family and friends, only
people the owner invites can sign up (F-028); later it can open to everyone.

## Users

- **Person** — signs up, has their own accounts, categories and transactions.
- **Family** — a group of people. Each person belongs to at most one family. Family members can see
  each other's data and the combined family numbers, as each of them sets it (F-030).

## Features

### MVP

1. **Sign up / sign in** — email + password, and Google sign-in. Sign-up only with an invite link from the
   owner (the admin), who sees everyone with access and can block or delete an account.
2. **Accounts (where the money is)** — e.g. "Monobank UAH", "PrivatBank USD", "Cash EUR".
   Each account has one currency and an opening balance. Current balance per account and the
   total in the report currency.
3. **Categories** — every new user gets their own copy of the default categories (below), and can then add,
   rename, reorder and remove categories and groups; a removed category with transactions is hidden, not deleted
   (F-029).
4. **Transactions**
   - Expense: account, amount, category, date, note.
   - Income: account, amount, category, date, note.
   - Transfer: from account → to account. If the currencies differ (currency exchange), both
     amounts are entered (e.g. 100 USD → 4,150 UAH); the effective rate is calculated from them
     and the app suggests the target amount using the NBU rate.
   - List with filters (period, account, category, type); edit and delete.
   - Fast entry on mobile is a priority — this replaces Monefy.
5. **Reports** — monthly and yearly, same layout as the spreadsheet:
   category groups → categories as rows, months as columns, `Total` and `Avg`;
   summary rows `Total Income`, `Total Expenses`, `NET`, and balance at month end.
6. **Family** — create a family, invite a member with an invite link, accept the invitation.
   Switch any report / list between **Me**, **a family member**, and **Family (combined)**.
   Each person decides what the other members see of their money (F-030).
7. **Settings** — display name, report currency (default UAH).
8. **Installable on the phone** (PWA), responsive for mobile and desktop.
9. **Awake during the day** — the free server is kept awake 07:00–23:00 Kyiv time; at night the first
   request may take up to a minute.

### After MVP (candidates, in no fixed order)

- Integration tests (Testcontainers, in CI) — an idea without a milestone since M7 "Quality" became "Budgets"
  (2026-11-16).
- Email via Resend: email confirmation, password reset, invitations by email.
- Ukrainian localization.
- Import history from the Google Sheets spreadsheet (2025–2026; M10, F-040, done 2026-12-23).
- Dashboard with charts.
- A monthly budget (a total, groups and categories): what's left this month, a reminder on the 1st (M7, F-033, done
  2026-11-16).
- Saving jars: symbolic jars for goals that set money aside inside real accounts (M7, F-034, done 2026-11-27).
- Family planning (M14): categories the family shares (F-035), a family budget (F-036), family jars (F-037).
- An onboarding guide: a new person sees it once, over the app: four pages with an example each (accounts, transactions,
  the budget, reports), one more in a family (what the family sees), then the first account's form (M15, F-041, done
  2026-12-31). People from before it don't get it.
- Export of reports to Excel.
- Automatic import of card transactions from the Monobank personal API.
- Transfer fees as part of a transfer.

### Out of scope

- Recurring transactions — not needed.

## Domain glossary

| Term | Meaning |
|------|---------|
| Account | A place where money is stored: bank account or cash. Has exactly one currency. |
| Transaction | Expense, Income or Transfer. |
| Category group | Top-level grouping for the report: Income, Home expenses, Daily living, … |
| Category | A row in the report, e.g. Groceries. Belongs to a group. Owned by one person. |
| Report currency | Currency in which reports are shown (default UAH). |
| Family | A group of people who see each other's finances. |
| Jar | A saving goal (a car, an apartment) that sets money aside inside real accounts; one currency, a goal and a month, both optional (F-034). |
| Free money | What of an account is not in jars: its balance less its jar money. |
| Added to the budget | An income that raises its month's budget by its amount, tied to it (I-049); or money taken out of a jar to spend that month (I-053). |
| Not counted | An expense left out of its month's budget, still in the reports and the account's balance (I-053). |
| Free (the month's) | What of the month's budget nothing has claimed yet: the budget less what's planned and what was spent beyond the plan (I-051). |
| Taxed | Income into an account or in an income category marked so on the Taxes page; its taxes are worked out each month (F-039). |
| Tax reserve | The *Taxes* jar the app fills with each month's quarterly taxes, one per person; its quarters are paid from it (F-039). |

## Business rules

1. **Exchange rates.** Amounts in other currencies are converted into the report currency with the
   official **NBU rate on the transaction date**. Past months therefore never change when the rate
   changes (the spreadsheet recalculated everything with *today's* rate).
2. **Transfers are not income or expense.** They only move money between accounts. A bank commission
   is entered as a separate expense in the "Bank commission" category.
3. **Balance of an account** = opening balance + income − expenses ± transfers.
4. **Balance at month end** in reports = sum of all account balances at the last day of the month,
   converted with the NBU rate of that day: what is really on the accounts, not "start + NET" as the
   spreadsheet worked it out. An account counts from its opening date's month, an archived one until the month
   before it was archived; this month's is the balance now, as on the Accounts page. The gap between the
   balance's change and NET (rates, exchanges, new accounts, imported months: rule 17) is the report's "Other changes" row (F-021).
   Before the month of the first account's opening there is no balance: both rows are empty there, not 0 (F-040).
5. **Categories are personal**, but every user starts from the same default set. The family report
   merges categories that have the same group and name.
6. **One family per person.** A person can leave a family; the family owner can remove members.
7. **Average** in the yearly report = total ÷ number of months that already passed in that year
   (the spreadsheet always divided by 12), this month included, counted from the person's first month with data
   (F-021).
8. **Jars are not accounts and not spending** (F-034). Money put into a jar stays on its account: the balance,
   reports and the balance at month end don't change, only what of the account is free. A month's plan may set money
   aside for jars within its total, but money put into jars doesn't count as spent. It does come out of what's left
   of the month (I-043): the month's left is its budget − spent − its taxes set aside − the money put into jars by hand during it (*Put in*
   less *Take out*, never below zero; a take-out added to the budget isn't in it, rule 15, nor a *Put in* marked *Don't
   count in December's budget*: money earned before the month, B-045) and its saved money put into
   jars; spending past that shows the month over.
   A planned jar line not filled yet doesn't count, nor do moves between jars. A person's month counts their own jars,
   the family's month the family's jars; the family's month has saved money too, both ways (its members' income, B-033),
   which goes into the family's jars. The mark is on the *Put in* form, off every time, and on each of your own *Put in*
   lines in the jar's history, where it can be changed later.
   Each person has their own order of the jars they see, the family's among their own (I-056): they drag them on the
   Jars page, and every list of jars follows it. A new jar is at the end.
9. **A plan keeps its currencies** (I-041, I-042). The month's total, a group's and a category's budget are each kept
   in a currency, the report currency by default (a salary in dollars, rent in dollars). Changing the report currency
   changes no plan's amounts, past or future. A budget in another currency counts the month's expenses in it, each at
   the NBU rate of its day; the levels are compared with each other at today's NBU rate. The month's saved money, the
   Transactions box and the quick-add line stay in the report currency, a dollar total counted at today's rate.
10. **Every planned month has its budget: what you expect to earn** (I-044). A month is planned only with it:
    *Start from* a month copies its budget, *Start empty* asks for it first. It can be changed, never removed, and a
    group's, category's or jar's budget can't plan a month without it. The slip says how much came in against it
    ("Income so far: 32 000 ₴ of 45 000 ₴"); income above it doesn't change it ("2 000 ₴ more than planned"), the
    extra shows in saved money, unless that income is added to the budget (rule 14). The family's month the same, with what the family expects to earn together, and its
    income is its members' income while in the family, less what is on a Hidden account or in a private category (B-033).
11. **Saved money is never money already spent** (B-032). The month's saved money "left of the budgets" is its budget
    less everything it spent, over a group's budget or outside the plan included, never below zero. The other way,
    income minus expenses, is as in the report. Both are less the taxes the month set aside (B-054): that money can't go
    into another jar. Only what one of them saved can go into jars.
12. **A plan may be bigger than its budget** (I-050, changes Q-013's rule). A category's budget may make its group's
    categories more than the group's own budget, and the groups and jars may add up to more than the month's budget; a
    month's or group's budget may be lowered under what is planned in it. The dialog warns in orange ("This makes
    December 32 $ over budget.") and saves; the slip says in red "Over the budget by 32 $" (I-051, rule 13).
13. **The month's free money** (I-051). The Budget page's slip shows what of the month's budget is free: its budget
    less what's planned (the groups and the jars) and what was spent beyond the plan. A planned line (a group with its
    own budget, else a category with one) counts as the larger of its budget and its spending; spending in a category
    no budget covers (no budget of its own, in a group without one) counts in full. Spending outside the plan that still
    fits in the free money isn't "over", it only lowers the free money. Only when the plan and the spending beyond it
    come to more than the month's budget does the slip say, in red, "Over the budget by …". A category over its budget
    inside a group with its own budget takes nothing more of the month while the group fits. Money put into jars by hand
    isn't part of it (rule 8: it comes out of what's left). A person's and the family's month alike; quick-add and the
    Transactions box keep "left".
14. **An income can be added to the month's budget** (I-049). The income form (adding and changing) has *Add to
    December's budget* right under the amount, with the budget and what it becomes in brackets: off on every new
    income, never on by itself, shown only when the income's month is planned. On, the month's budget is what was
    planned plus that income, in the budget's currency at the NBU rate of the income's day. The raise stays tied to
    the income: changing its amount or date changes it, deleting it takes it off; deleting the month's plan clears it.
    When the family's month is planned too, it raises both, the person's own and the family's (I-053, the owner's
    review of PR #148); the family's month counts its members' incomes added to it while they are in the family. The slip's budget figure is then dotted, and its
    hint lists *Planned*, each income added and the *Budget*; "Income so far" counts the income as any other. The
    budget's editor changes what was planned. A budget kept in another currency than the report currency (I-042)
    with something added to it in a third one (a hryvnia gift in a dollar budget, or money taken out of a hryvnia jar,
    rule 15) is summed in the report currency, each part on its own (I-060): the planned part at today's NBU rate, each
    part added at the NBU rate of its day. Then the brackets are in the report currency ("(53 755 ₴ → 55 755 ₴)"), the
    slip says "Left of 55 755 ₴", and the hint lists each part in its own currency (*Planned* $1 300, *Gifts* + 2 000 ₴,
    *Budget* 55 755 ₴); the editor still shows and saves $1 300. With every part in the budget's own currency it is
    summed in it, as before.
15. **Spending jar money doesn't make the month look overspent** (I-053). Two boxes, each for its own case:
    - The jar's *Take out* window has *Add to December's budget* (the take-out's month), with the budget and what it
      becomes in brackets: off every time, shown only when that month is planned. On, the month's budget is raised by
      the amount, in the budget's currency at the NBU rate of the day (in the report currency when the parts are in
      different currencies, rule 14, I-060), and the take-out isn't in rule 8's *Put in* less
      *Take out*, so the money isn't counted twice. It raises both months, the person's own and the family's, each if it
      is planned, whichever jar it comes from (the owner, 2026-12-14); with both planned the box says "Add to December's
      budgets" with *Yours* and *The family's* amounts. In the family's month another member's own jar isn't named. A
      take-out can't be changed; deleting a month's plan clears that month's raise only. The budget's hint lists it ("Taken out of
      New laptop + 32 000 ₴") and the jar's history says "…, added to December's budget".
    - The expense form (adding and changing) has *Don't count in December's budget* under the amount: off on every new
      expense, shown only when its month is planned. On, the expense is left out of the month's budget: its category,
      group, *Spent*, the free money, the quick-add line and the Transactions box, a person's month and the family's.
      It still counts in the Transactions list, the reports, the account's balance and the month's saved money
      "income minus expenses". The slip says "34 000 ₴ not counted" beside *Spent*, its hint listing them; the
      Transactions row has a small crossed-out calculator.
    Money added to the budget raises the month, not a group: spent in a group with its own budget, it can still turn
    that group red.
16. **Taxes are worked out from taxed income and planned in the month** (F-039, [ADR 0046](decisions/0046-taxes-counted-and-reserved.md)).
    - The Taxes page holds a person's own taxes: each a percentage of the month's taxed income or a fixed sum a month,
      paid quarterly or monthly, with an optional due date ("by the 19th, two months after the quarter"). *Use these
      taxes* adds Ukraine's ФОП group 3: Single tax 5%, Military levy 1%, ЄСВ at the year's sum (1 902 ₴ in 2026,
      2 100 ₴ from 2027, kept by the app), all quarterly. What is taxed: the accounts and income categories selected;
      income is taxed once, a transfer never. The tax category (*Taxes* by default) holds the payments. *Reset tax
      settings* asks first, then removes the taxes and what is taxed and empties the tax reserve: its money stays on the
      account, free to spend, and no month's budget gets it. The tax category stays.
    - The month's taxes are each percentage × the month's taxed income (in UAH at the NBU rate of its day), or of the
      *Expected taxed income* typed for the month before any comes in, plus each fixed sum. They can be typed by hand
      for the month, with *Back to the worked-out amount*. They show as the tax category's row on the Budget page
      ("6% of 52 000 ₴ + ЄСВ 1 902 ₴") and count in its group and the plan, in place of a budget planned for the
      category by hand. The slip says "5 022 ₴ to taxes".
    - Monthly taxes are the tax category's budget for the month. Quarterly taxes go into the tax reserve (a jar
      filled only by the app) and count as planned and done in the row, out of what's left of the month.
    - A payment is an expense in the tax category, *Paid from* the tax reserve or the month's budget. From the reserve
      it draws from the quarter before while that one is open, else from its own quarter, and isn't spending of the
      month up to what the quarter has left; the rest is. A quarter stays open until its last due date, until its money
      is used up, or until *Close the quarter*; what it has left then is that month's free money.
      A payment from an account in another currency counts in hryvnias at the NBU rate of its day, also in the form's
      text (B-038). When a saved payment is changed, the text counts the quarter as before that payment (B-039).
    - Switching a tax between quarterly and monthly counts from next month; a changed rate or sum, or a deleted tax,
      is worked out again for every month. Money taken out of the jar by hand shows there as "Taken out". The family's Taxes row adds up its members' (read-only there), leaving
      out income on a Hidden account. Income into a taxed account shows "Tax 6%: 3 120 ₴" under the amount in the
      form, in the account's currency (B-037). Reports don't change: a payment is an expense on its date.
17. **Imported months count in the reports only** (F-040, [ADR 0048](decisions/0048-imported-entries-in-their-own-table.md)).
    A person fills in the app's Excel template, a sheet per year, and imports it from Settings. Each category's total for
    a month becomes one entry on the month's last day, in its own currency, at the NBU rate of that day.
    - Balances, budgets, jars and taxes don't change, and the Transactions page doesn't list the entries. Since the
      balance stays, the report's "Other changes" takes an imported month's NET back out; before the first account both rows are empty.
    - Categories match by group and name, ignoring capital letters. For each other one the person selects one of theirs
      or creates it, only for themselves. A category with imported entries can be hidden, not deleted.
    - Text, a sum below zero, or a month that hasn't started is skipped and named before saving. A month that already has
      entries by hand is pointed out: the import adds to it.
    - A year is imported once. An import is removed as a whole; the categories it created stay.
    - The family sees imported months in its reports, less the private categories.

## Default categories

A generic set every person gets when they sign up, family included (F-032, agreed with the owner 2026-11-16;
names and Gifts' place changed in I-040, 2026-12-09).
Every group ends with "Other". People add, rename and remove their own in Categories (F-029).

| Group | Categories |
|-------|-----------|
| Income | Salary, Side income, Gifts, Other |
| Home expenses | Rent, Bills, Home supplies, Electronics, Bank fees, Gifts, Taxes, Delivery, Service & repair, Other |
| Daily living | Food, Toiletries, Clothing, Eating out, Transportation, Self-care, Sport, Other |
| Car | Gas, Parking, Service & repair, Insurance, Other |
| Health | Doctor/Dentist, Medicine, Therapy, Other |
| Entertainment | Activities, Books, Games, Hobbies, Vacation, Other |
| Subscriptions | Music & streaming, Phone, Software, Other |

> Until F-032 the default was the 2026 spreadsheet's set (Yulia's and Vlad's sheets merged), with some personal
> categories (Bank commission, English / Piano lessons, Driving, Spotify, Emergency). Accounts made before F-032
> keep the set they got; nothing in them was changed.
>
> Until I-040 the set had Tax and Services in Home expenses, Gifts in Daily living, Fuel and Service & repairs in
> Car. Accounts made before I-040 keep those names; in a family mixing members from before and after, a pair like
> Fuel and Gas shows as two "Only yours" categories until one is renamed and shared (F-035).
