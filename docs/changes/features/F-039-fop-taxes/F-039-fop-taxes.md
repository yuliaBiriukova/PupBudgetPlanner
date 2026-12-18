# F-039 · Taxes worked out from income and planned in the month (a ФОП's first)

| | |
|---|---|
| Type | Feature |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Done |
| Branch | `feature/F-039-fop-taxes` |
| Design | 🎨 Canvas `fafytib://canvas/pup-budget-planner/f039-fop-taxes` (rounds 1–4; the reset, rounds 5–8); before it, 3 prototype stories (tax settings, the month's tax on the Budget page, paying from the reserve, the hint when adding income) |
| Approved | 2026-12-18: the final prototype with rounds 2–4's changes, *Approve* on the canvas `f039-fop-taxes`, round 4 (description approved 2026-12-14); the reset empties the Taxes jar, *Approve* on round 8 (2026-12-18) |

## Goal

"Let's plan taxes calculation, because it's a percentage of the salary. In Ukraine we pay 6% of income + ЄСВ. This is
counted only for the money that comes to ФОП accounts or which is counted as Salary. Let's think how this can be
implemented to simplify budget planning with taxes" (owner, 2026-12-12).

Today taxes are a plain expense category (Home expenses → Taxes): the person works out 6% by hand, plans it as a budget
line each month and, as the tax is paid once a quarter, the paying month goes over while the others look better than
they are.

## Background (checked 2026-12-12)
- ФОП group 3 without VAT: single tax 5% of income (3% for VAT payers) plus the military levy 1% of the same income:
  6% together. Paid quarterly: the declaration within 40 days after the quarter, the payment within 10 days after that
  (Q4 2026: by 19 February 2027).
- ЄСВ: 22% of the minimum wage a month, owed whether or not there was income: 1 902,34 ₴ a month (5 707,02 ₴ a quarter)
  in 2026, 2 100,12 ₴ a month (6 300,36 ₴ a quarter) from 1 January 2027 (minimum wage 9 546 ₴, the 2027 budget law of
  10 December 2026). A ФОП can pay more. Paid quarterly by the 20th of the month after the quarter (Q4 2026: by
  20 January 2027), in parts during the quarter if wished.
- So the quarter has **two payments on different dates**: ЄСВ first, the 6% about a month later.
- Income in another currency is counted in hryvnias at the NBU rate of the day it came in.
- ЄСВ and the single tax are Ukrainian: other countries tax differently (a percentage, fixed sums, other periods). The
  app's taxes are built from general parts, with Ukraine's ФОП group 3 as a ready preset.

Sources: [Taxer: ЄСВ у 2026](https://taxer.ua/uk/kb/suma-yesv-u-2026),
[7eminar: ЄСВ для ФОП 2026](https://7eminar.ua/news/12401-jesv-dlya-fop-2026-skilki-platiti),
[sys2biz: зміни з 1 січня 2027](https://sys2biz.com.ua/news/zminy-z-1-sichnya-2027/),
[myfop: податковий календар ФОП 3 групи](https://myfop.com.ua/tax-calendar),
[bip.net.ua: податки ФОП у IV кварталі 2026](https://bip.net.ua/articles/podatki-fop-u-iv-kvartali-2026/).
To check once more against the law (ДПС) before building.

## Agreed (owner, 2026-12-12)
1. **What is taxed.** An account can be marked **Taxed** (a ФОП account); every income into it is taxed. An income
   category can be marked **Taxed** too. Salary is **not** marked by default; any category can be. Transfers are never
   income, so moving money from the ФОП account to a card isn't taxed twice.
2. **Taxes**, a page of its own in the sidebar after Accounts (owner, 2026-12-15, in place of a section in Settings),
   each person their own: a list of taxes, each one either
   - a **percentage of taxed income** (Ukraine: single tax 5%, military levy 1%), or
   - a **fixed sum a month** (Ukraine: ЄСВ),

   and how often each is paid (a quarter or a month). A **preset** "Ukraine, ФОП group 3" fills in the three with this
   year's ЄСВ (the app keeps the yearly amount; the person can change it). Anyone elsewhere adds their own.
3. **The month's tax** = each percentage × the month's taxed income (in the plan's currency at the day's NBU rate) + each
   fixed sum. It's the app's estimate to plan with.
4. **On the Budget page** the month's taxes are the **Taxes** row of the tax category's group (Home expenses), not a
   group of their own (owner, 2026-12-15), filled in by the app: "6% of 52 000 ₴ + ЄСВ 1 902 ₴ = 5 022 ₴".
   It comes out of what's left of the month like jar money (I-043), so the month's left is what is yours to spend. It
   can be **changed by hand** for the month (owner's answer 8): then it stays as typed, with *Back to the worked-out
   amount*.
5. **How a tax is paid: the person chooses**, per tax:
   - **Once a quarter (tax reserve):** each month's tax is set aside in a *Taxes* jar; the payment is paid from it
     (with I-053: taken out with *Add to … budget*, or the expense marked *Don't count in the budget*; which one is
     settled in F-039's design round), so the paying month doesn't go over. The owner's family pays this way, ЄСВ
     included.
   - **Every month:** the tax is the month's Taxes budget, and paying it is an expense against it.
   Switching takes effect **from the next month** (owner, 2026-12-12, answer 9 settled); what's already in the *Taxes*
   jar stays there until it's paid.
6. **The actual payment is a transaction.** The tax really paid can differ from the estimate: the person adds it as an
   expense in the tax category when it's paid (*Taxes* by default, another can be picked on the Taxes page).
7. **Paying from the reserve closes it** (owner's answer 6): when the quarter's tax is paid, its part of the jar is
   emptied completely; whatever the payments didn't use is released as free money (I-051). A quarter can be paid in
   several expenses on different days (ЄСВ by the 20th, the 6% by the 19th of the next month): it **stays open until
   its last due date** (owner, 2026-12-15), and every payment from the reserve until then draws from its money. It
   closes on that date, or sooner when its money is used up or the person closes it by hand (*Close the quarter* in
   the jar's window); what's left then is released in that month. A payment bigger than what's left takes all of it,
   and the rest counts against the paying month.
8. **The *Taxes* jar** is a jar like the others on the Jars page, marked "Tax reserve", filled only by the app; money
   can be taken out by hand.
9. **In a family** (owner's answer 10): a member's tax is planned in their own month **and** in the family's; the
   family's Taxes line adds up the members' taxes, each one's part shown as the family's other lines do. It works the
   same as a person's: the same reserve and payment.
10. **Quick-add:** adding income to a taxed account or category shows "Tax 6%: 3 120 ₴" under the amount.
11. **Reports:** unchanged: the payment is an expense in the tax category when it's paid.

## Acceptance criteria
- [x] Accounts and income categories can be marked **Taxed**; Salary isn't by default. Income into a taxed account or in
      a taxed category is taxed once; transfers never are.
- [x] **The Taxes page** (in the sidebar after Accounts, under More on the phone), each person their own: taxes that
      are a percentage of taxed income or a fixed sum a month, each paid quarterly (from the reserve) or monthly; the "Ukraine, ФОП group 3" preset (5% single tax, 1% military
      levy, ЄСВ at the year's amount: 1 902,34 ₴ in 2026, 2 100,12 ₴ from 2027), every value editable; the tax
      category (*Taxes* by default).
- [x] The month's **Taxes** row on the Budget page, in the tax category's group (Home expenses) and counted in that
      group and its part of *How … is planned*, not a group of its own: each percentage × the month's taxed income (in the plan's currency
      at the day's NBU rate) + each fixed sum, with how it's made ("6% of 52 000 ₴ + ЄСВ 1 902 ₴"). Fixed sums count in
      a month with no income too.
- [x] Before income comes in, the percentages count an optional **Expected taxed income** typed on the Taxes line
      (shown only to people with taxes, copied by *Start from …*); once taxed income comes in, what came in. Empty: only
      what came in.
- [x] The line can be changed by hand for the month, with *Back to the worked-out amount*.
- [x] It comes out of what's left of the month (as jar money, I-043) and counts as planned in the free money (I-051).
- [x] **Quarterly:** the month's tax goes into one *Taxes* jar (marked "Tax reserve", filled only by the app, money can
      be taken out by hand). The payment is one or more expenses in the tax category paid from it (I-053's boxes; F-038
      was dropped); it draws from the quarter before its date while that one is open (paid in January → October – December), else from its own date's quarter (owner, 2026-12-18), changeable in
      the form. The quarter stays open until its last due date (Oct – Dec: 19 February), so every payment from the
      reserve until then draws from its money; it closes on that date, when its money is used up, or by hand with
      *Close the quarter* in the jar's window, and what's left then is released as free money in that month. A payment
      bigger than what's left takes all of it and the rest counts against the paying month. The jar's window shows
      the payments so far, what's left and the due dates.
- [x] **Monthly:** the tax is the tax category's budget for the month; paying it is an expense against it.
- [x] Switching between the two takes effect from the next month; the reserve keeps what it holds until it's paid.
- [x] **Family:** a member's tax is planned in their month and in the family's; the family's Taxes line adds up the
      members', each one's part shown; income on a Hidden account is left out (Q-017).
- [x] **Quick-add:** income into a taxed account or category shows "Tax 6%: 3 120 ₴" under the amount.
- [x] Reports unchanged: the payment is an expense in the tax category on its date.

## Answers (owner, 2026-12-12, Q-020's last questions)
| # | Question | Answer |
|---|---|---|
| 1 | The month's tax before income comes in | An optional **Expected taxed income** on the month's Taxes line, shown only to people with taxes, copied by *Start from …*; empty: only from what came in |
| 2 | ЄСВ and the 6% on different dates | One reserve: they're almost always paid the same day, as one transaction or two |
| 3 | Which quarter a payment closes | The quarter before the payment's date: paid in January → October – December |
| 4 | A member's income on a Hidden account in the family's Taxes line | Left out, as everywhere in the family (Q-017) |
| 5 | ЄСВ and the 6% paid as two expenses about a month apart (asked in the design round, 2026-12-15) | The quarter stays open until its last due date; each payment draws from it, what's left is released when it closes (on that date, when used up, or by *Close the quarter*) |

## Design

### References (2026-12-15)
| Reference | What we take |
|---|---|
| [Acorns, estimated taxes](https://mobbin.com/screens/8b348e83-b976-4f9d-90b8-d49e7d9aa03c) | Each tax a line with its rate and amount, the rate underlined with a hint: the Taxes line's rows and the quick-add hint's dotted figure |
| [Contra, who pays the fee](https://mobbin.com/screens/94818079-f09f-420a-b75c-e58e72ac1b6b) | "Client pays $300, you receive $269" said right under the amount: variant 2's "You keep 48 880 ₴, tax 6%: 3 120 ₴" |
| [N26, income sorter](https://mobbin.com/screens/a159f496-541b-4456-b34f-cf5abcc70bf4) | *Percentage / Fixed amount* as one switch for money set aside from income: the tax's *% of income / A sum a month* |
| [Stripe, add tax rate](https://mobbin.com/screens/9f59ff57-3c19-4ad2-aaaa-35e37c199524) | A tax as a few fields (type, rate, name) in one dialog: variants 1 and 2's tax dialog |
| [Cleo, payday saver](https://mobbin.com/screens/9ac77fa7-fe98-4dcf-a9ef-067e63610bfb) | Ready choices first, your own after: the "Ukraine, ФОП group 3" preset with *Add a tax of my own*, and variant 3's "How are you taxed?" |
| [Cash App, savings](https://mobbin.com/screens/eaf22a2c-6924-4734-bf7c-51288f3cee22) | "Paychecks: 5% of each paycheck" as one row of a settings list: variant 1's tax rows |

### Brief
- **Who and when:** Olena, a ФОП of group 3: monthly she plans the month on the desktop, daily she adds an income or an
  expense on the phone. Quarterly she pays ЄСВ and the 6%, about a month apart.
- **The one job:** know what of the month's money is the state's, set it aside without thinking, and pay the quarter
  without the paying month going over.
- **The subject's world:** the tax receipt (квитанція) from the bank, the quarter's declaration, the spreadsheet row
  "Податки 6%".
- **One feeling:** calm: the taxes are taken care of before the month is spent.

### Round 1 (2026-12-15)
Prototype stories in *Prototypes / F-039 Taxes* (`frontend/src/prototypes/F-039-fop-taxes/`), the real app as Olena
with a fake API. Her *ФОП Privat* account is Taxed; this month 52 000 ₴ came into it, so her month's taxes are 6% of
52 000 ₴ + ЄСВ 1 902 ₴ = 5 022 ₴; her month's budget is 90 000 ₴ (I-053's month with room for the taxes). The *Taxes*
jar holds October's 4 782 ₴, November's 5 202 ₴ and December's 5 022 ₴; July – September was paid. In all three: the
month's taxes are planned as the *Taxes* jar, so they come out of what's left (the slip: "13 654 ₴ into jars, 5 022 ₴ to
taxes") and are a part of their own in *How the 90 000 ₴ is planned*; next month (›) has no income yet, for the expected
income; the *Taxes* jar is first on the Jars page, its glass with the receipt icon, "Tax reserve" under it and "Filled by
the app" in place of *Put in*; its window lists the quarter month by month with its two due dates, and a closed quarter
says what the payment released; a payment bigger than the reserve says how much counts in the month's budget. The
story's *start* control opens the Taxes page, the Jars page, Transactions or Settings; *taxes* off starts with none,
for the preset.

- [Variant 1: A line like the jars](http://localhost:6006/?path=/story/prototypes-f-039-taxes--variant-1&nav=false&panel=false&globals=viewport.value:!undefined):
  the app's own patterns. **Taxes page:** a *What you pay* section with a row per tax ("Single tax, paid once a quarter, from the
  tax reserve", 5%) opening its dialog (name; *% of income / A sum a month*; the amount, ЄСВ saying the app keeps it at
  the year's amount; *Once a quarter / Every month*); *What is taxed* (accounts and income categories as check boxes)
  and *Tax category* as sections of their own. **Budget:** a *Taxes* card after the groups, before Jars, as the Jars
  card: "5 022 ₴ set aside", its bar, "6% of 52 000 ₴ + ЄСВ 1 902 ₴ = 5 022 ₴", a row per tax; it opens *December's
  taxes*: the sum, the expected taxed income (before any came in) and the amount, changeable, with *Back to the
  worked-out amount*. **Quick-add:** "Tax 6%: 3 120 ₴" under an income's amount, the figure dotted with a hint per tax.
  An expense in Taxes has *Pay from the tax reserve (Oct – Dec 2026: 15 006 ₴)* in place of I-053's box, on by default,
  "What it doesn't use becomes December's free money."
- [Variant 2: A tax receipt](http://localhost:6006/?path=/story/prototypes-f-039-taxes--variant-2&nav=false&panel=false&globals=viewport.value:!undefined):
  **Budget:** the month's taxes on the app's receipt paper (Transactions' receipts), first in the month's column: a line
  per tax with dotted leaders, *Taxes 5 022 ₴* under a dotted rule, where it goes, *Change*. **Taxes page:** one *What you pay*
  section holding it all as the spreadsheet would: a small table (tax, how much, paid), *What is taxed* as pills to pick.
  **Paying** starts from the reserve: the *Taxes* jar's window has *Pay taxes*, which opens the quick-add form filled in
  (ФОП Privat, Taxes, the quarter's money, "Taxes for Oct – Dec 2026"). **Quick-add:** "You keep 48 880 ₴ Tax 6%:
  3 120 ₴".
- [Variant 3: Taxes first](http://localhost:6006/?path=/story/prototypes-f-039-taxes--variant-3&nav=false&panel=false&globals=viewport.value:!undefined):
  the risk. **Budget:** a strip in the accent's tint over the groups, "December's taxes come first", the amount big,
  changed where it is (the pencil makes it a field, then *Back to the worked-out amount*; the expected income is a field
  in the strip). **Taxes page:** "How are you taxed?" first (*ФОП group 3 / My own / No taxes*), then the taxes on the page,
  each a field and a switch, saved as typed. **Quick-add:** a tinted strip "Tax 6%: 3 120 ₴ goes into the tax reserve";
  an expense in Taxes asks *Paid from: Tax reserve / December's budget*, with the quarter as pills.

**Owner's comments on round 1 (2026-12-15):** Taxes is a page of its own, not a section in Settings: *Taxes* in the
sidebar after Categories (under More on the phone; after Accounts in the final prototype), the page laid out like
Settings with *What you pay*, *What is taxed* and *Tax category*; Settings has no Taxes. Done in all three stories.

Left out of round 1, to come in the final prototype: the family's Taxes line (each member's part, as the family's other
lines), and the Taxed box in the account form and the income category's sheet (the same as the Taxes page's *What is taxed*).

Found in the round's check: with the Taxes part, *How the 90 000 ₴ is planned* has eight parts, and on a phone (360 –
375 px) the gaps and the 4 px pieces pushed its Free piece out of the bar. In the prototype the parts may shrink (the
app's don't), so Free stays in; the build does the same.

### Final prototype (2026-12-15)

The owner's picks on round 1: Taxes after Accounts in the menu; Taxes is a category in Home expenses, so the month's
taxes are a row there, not a group of their own; the Taxes page with variant 1's sections, variant 2's pills for what
is taxed and variant 2's list of taxes, but looking plainly changeable. The rest (the quick-add hint,
paying from the reserve, the expense form) was left to Claude, from its recommendation.

- [Final prototype](http://localhost:6006/?path=/story/prototypes-f-039-taxes--final&nav=false&panel=false&globals=viewport.value:!undefined):
  **Menu:** *Taxes* after Accounts (under More on the phone, after Jars). **Budget:** the Home expenses card has a
  *Taxes* row after its categories: "5 022 ₴ set aside" (or "… to pay" for monthly taxes not paid yet), its bar, "6% of
  52 000 ₴ + ЄСВ 1 902 ₴, into the tax reserve"; it opens *December's taxes* (the sum, the expected taxed income, the
  amount by hand, *Back to the worked-out amount*). The group's line counts it (23 022 ₴ of 28 022 ₴, its left
  unchanged), and so does its part of *How the 90 000 ₴ is planned* (Home expenses 28 022 ₴); the slip still says
  "5 022 ₴ to taxes". **Taxes page:** *What you pay* is variant 2's table (Tax, How much, Paid), each row a button
  with a pencil at its end and the row tinted under the pointer, opening the tax's window (name, *% of income / A sum
  a month*, the amount, *Once a quarter / Every month*, Delete); *Add a tax* opens it empty; with no taxes the preset
  card (*Use these taxes* / *Add a tax of my own*). *What is taxed*: accounts and income categories as pills, with the Salary
  hint. *Tax category*: the category picker. **Quick-add:** "Tax 6%: 3 120 ₴" under an income's amount (variant 1). An
  expense in Taxes says *Paid from: Tax reserve / December's budget* (variant 3), the quarter it draws from and what
  stays for the quarter's other payments: "From Oct – Dec 2026: 15 006 ₴ in the reserve. 9 300 ₴ stays for the
  quarter's other payments; what's left on 19 February becomes February's free money" (or "It uses up the quarter's
  money and closes it"). **Taxes jar:** its window has *Pay taxes*, opening the expense filled in with what's left of
  the quarter (variant 2); under the quarter's months it lists each payment ("Paid 15 December −5 706 ₴"), then "Paid
  5 706 ₴ of 15 006 ₴, 9 300 ₴ left", the two due dates, and *Close the quarter*, which releases what's left now.

**On the canvas (I-055), 2026-12-16:** the final prototype moved from Storybook to the design canvas
`fafytib://canvas/pup-budget-planner/f039-fop-taxes`, round 1, unchanged: the desktop (the month, the Taxes page, the
*Taxes* jar) and the phone (adding an income or a tax payment), the question below, and *Approve*.
The owner's answers (2026-12-18): a payment draws from **the quarter still open** (below, settled); *Not yet*, with the
note "if user doesn't use ЄСВ or ФОП, will they see any notes?". They don't: with no taxes there is no hint under an
income, no *Paid from* in an expense and no Taxes row on the Budget page; only *Taxes* in the menu stays, opening the
preset. Round 2 shows such a person.
Round 2's answers (2026-12-18): *Not yet*, with two notes: a button to reset the tax settings in one click, and with
taxes of one's own no ФОП or ЄСВ notes (the due dates and "what's left on 19 February becomes February's free money").
So due dates show only for the preset's own taxes (ЄСВ, the single tax and the levy); a quarter of one's own taxes says
"What it holds stays here until you close the quarter", with *Close the quarter*, and the payment "… stays for the
quarter's other payments until you close it". Round 3 asks where the reset sits (its own *Start over* section at the
end, or under the list of taxes): one click clears the taxes and what is taxed, and the Taxes jar keeps its money until
it's paid.
Round 3's answers (2026-12-18): the reset is its own *Start over* section at the end of the Taxes page; *Not yet*, with
the note "Maybe add due date as a tax setting?". So round 4 makes the due date a setting of each tax, optional, kept as
a rule (a day, and how many months after the quarter's or the month's last month); the preset fills it in (ЄСВ the 20th
of the next month, the single tax and the levy the 19th of the month after next). The Taxes jar and the payment then
name each tax by its own due date, and a quarter is let go of on the last of them; a tax with none keeps "until you
close the quarter". Round 4 asks how the date is typed: the next due date picked on a calendar, or a day and "of the
next month / of the month after next / of the 3rd month after".
**Round 4's answers (2026-12-18): a day and a month after the quarter** ("Due after the quarter, by 25 of the next
month", with "Every quarter: by 25 January, then by 25 April, and so on." under it; for a monthly tax "Due by 25 of the
next month"), and **Approve**: the final prototype with rounds 2–4's changes is what gets built.

**The reset and the Taxes jar (on the PR, 2026-12-18).** The owner asked: "if tax settings are reset maybe release the
money from the Taxes jar?". Round 5 showed three ways (reset releases it; reset asks each time; the jar keeps it, as
built); the owner chose releasing it, with the note that the money just stays on the account and goes into no
month's budget. Round 6 showed it: *Reset tax settings* asks first (*Reset tax settings?*, the jar's sum, *Keep
settings* / *Reset*). Its line with the jar's and the account's sums was left out at the owner's word (it was only
there to show the change). Round 7's note asked for a check for made-by-AI words: round 8 has plainer words (the
section "Removes your taxes and what is taxed, and empties the Taxes jar. Its money stays on your account.", the
question "The 15 066 ₴ in the Taxes jar stays on your account. No month’s budget gets it.", the message "Tax settings
reset. The Taxes jar is empty.") and was approved.

**For the owner to settle:** a payment made before the quarter is over (in December, while July – September is closed
already) draws from the quarter it's in, October – December; the description says "the quarter before its date", which
here is the closed one. Proposed: the quarter before its date while it is open, else the date's own. **Settled (owner, 2026-12-18, canvas round 1): the quarter still open.**

## Tasks
- [x] Owner answers Q-020; acceptance criteria written (2026-12-12).
- [x] Owner approves the description (2026-12-14: "Approved as written"; built after F-038, owner's choice the same
      day; F-038 was then dropped for I-053, so the tax reserve's payment needs approving again).
- [x] References; 3 prototype stories in `frontend/src/prototypes/F-039-fop-taxes/` (round 1, 2026-12-15).
- [x] Final prototype from the owner's picks (2026-12-15).
- [x] The owner approves the final prototype (2026-12-18, canvas `f039-fop-taxes`, round 4, with rounds 2–4's changes:
      no ФОП notes for taxes of one's own, *Start over* with *Reset tax settings*, a due date per tax).
- [x] The reset empties the Taxes jar (the owner's comment on the PR; approved on the canvas, round 8, 2026-12-18).
- [x] Backend: the Taxed marks on accounts and categories, the taxes settings with the Ukrainian preset and its yearly
      ЄСВ, the month's tax in a person's and the family's month, the reserve jar and its closing payment; migrations.
- [x] Frontend: the Taxes page, the Taxed marks, the Budget page's Taxes line, the payment's parts, the quick-add hint.
- [x] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rules, an ADR for how the tax is counted and reserved.

## Build (2026-12-18)
- What is taxed is selected on the Taxes page (*What is taxed*: accounts and income categories), as the approved
  prototype shows, not in the account's and category's own windows.
- *When it's paid* in a tax's window is a plain select on the phone (*Which month*): Mantine's list moved under the
  finger in the phone's bottom sheet.
- The family's Taxes row is read-only: each member changes their own month's taxes.
- The Budget page's *Spent in the plan* counts what went into the Taxes jar, so *Still to spend* isn't the taxes.
- From the reviewer's reading, fixed before the PR: deleting one tax no longer stops the jar filling (only the
  last tax going keeps the open quarters, with the month, so later months still add); the jar's money lies only on a
  hryvnia account; a percentage keeps its decimals ("1,5"); after *Reset* the tax category stays, and a payment being changed keeps *Paid from*; a Taxes line planned by hand is replaced, not added to; the
  family's row names each member's part and counts what a payment took beyond its quarter; the slip says "to taxes";
  money taken out shows as "Taken out"; each action has its own error; a quarter closed by two pages at once no longer
  fails one of them.
- Left as they are: two quick taps on *What is taxed* can lose the first (the page answers with the settings each
  time); a due day at a month's end releases what's left in the next month.
- Tests: Domain (`TaxTests`), the validators, `TaxesController`; Vitest `taxes.test.ts`; E2E `taxes.spec.ts` (the
  preset, a due date, what is taxed and reset; a tax of one's own; an income's hint, the Budget row, the Taxes jar and
  *Pay taxes*); Storybook `Taxes/Taxes page` and `Taxes/Tax parts`.

## Notes
- Owner's request of 2026-12-12 (point 4), planned on `plan/budget-layout-jars-taxes`.
- The tax reserve depends on [I-053](../../improvements/I-053-spending-jar-money/I-053-spending-jar-money.md) (spending jar
  money without overspending the month; it replaced the dropped [F-038](../F-038-pay-from-a-jar/F-038-pay-from-a-jar.md)), and
  releasing what's left into free money on [I-051](../../improvements/I-051-free-money/I-051-free-money.md).
