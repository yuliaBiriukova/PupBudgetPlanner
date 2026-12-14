# F-039 · Taxes worked out from income and planned in the month (a ФОП's first)

| | |
|---|---|
| Type | Feature |
| Milestone | M7 — Budgets (the family's plan too, M14) |
| Priority | Medium |
| Status | Todo |
| Branch | `feature/F-039-fop-taxes` |
| Design | 🎨 3 prototype stories required (tax settings, the month's tax on the Budget page, paying from the reserve, the hint when adding income) |
| Approved | — (description approved 2026-12-14; the final prototype comes first, after I-053) |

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
2. **Settings → Taxes**, each person their own: a list of taxes, each one either
   - a **percentage of taxed income** (Ukraine: single tax 5%, military levy 1%), or
   - a **fixed sum a month** (Ukraine: ЄСВ),

   and how often each is paid (a quarter or a month). A **preset** "Ukraine, ФОП group 3" fills in the three with this
   year's ЄСВ (the app keeps the yearly amount; the person can change it). Anyone elsewhere adds their own.
3. **The month's tax** = each percentage × the month's taxed income (in the plan's currency at the day's NBU rate) + each
   fixed sum. It's the app's estimate to plan with.
4. **On the Budget page** a **Taxes** line of its own, filled in by the app: "6% of 52 000 ₴ + ЄСВ 1 902 ₴ = 5 022 ₴".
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
   expense in the tax category when it's paid (*Taxes* by default, another can be picked in Settings).
7. **Paying from the reserve closes it** (owner's answer 6): when the quarter's tax is paid, its part of the jar is
   emptied completely; whatever the payment didn't use is released as free money in the month it's paid (I-051). A
   payment bigger than the reserve takes all of it, and the rest counts against the paying month.
8. **The *Taxes* jar** is a jar like the others on the Jars page, marked "Tax reserve", filled only by the app; money
   can be taken out by hand.
9. **In a family** (owner's answer 10): a member's tax is planned in their own month **and** in the family's; the
   family's Taxes line adds up the members' taxes, each one's part shown as the family's other lines do. It works the
   same as a person's: the same reserve and payment.
10. **Quick-add:** adding income to a taxed account or category shows "Tax 6%: 3 120 ₴" under the amount.
11. **Reports:** unchanged: the payment is an expense in the tax category when it's paid.

## Acceptance criteria
- [ ] Accounts and income categories can be marked **Taxed**; Salary isn't by default. Income into a taxed account or in
      a taxed category is taxed once; transfers never are.
- [ ] **Settings → Taxes**, each person their own: taxes that are a percentage of taxed income or a fixed sum a month,
      each paid quarterly (from the reserve) or monthly; the "Ukraine, ФОП group 3" preset (5% single tax, 1% military
      levy, ЄСВ at the year's amount: 1 902,34 ₴ in 2026, 2 100,12 ₴ from 2027), every value editable; the tax
      category (*Taxes* by default).
- [ ] The month's **Taxes** line on the Budget page: each percentage × the month's taxed income (in the plan's currency
      at the day's NBU rate) + each fixed sum, with how it's made ("6% of 52 000 ₴ + ЄСВ 1 902 ₴"). Fixed sums count in
      a month with no income too.
- [ ] Before income comes in, the percentages count an optional **Expected taxed income** typed on the Taxes line
      (shown only to people with taxes, copied by *Start from …*); once taxed income comes in, what came in. Empty: only
      what came in.
- [ ] The line can be changed by hand for the month, with *Back to the worked-out amount*.
- [ ] It comes out of what's left of the month (as jar money, I-043) and counts as planned in the free money (I-051).
- [ ] **Quarterly:** the month's tax goes into one *Taxes* jar (marked "Tax reserve", filled only by the app, money can
      be taken out by hand). The payment is one or more expenses in the tax category paid from it (I-053's boxes; F-038
      was dropped); it closes the quarter before its date (paid in January → October – December), changeable in the
      form. Every payment from the reserve on that day draws from the quarter's money; at the day's end what's left of
      the quarter's money is released as free money in that month. A payment bigger than the reserve takes all of it
      and the rest counts against the paying month.
- [ ] **Monthly:** the tax is the tax category's budget for the month; paying it is an expense against it.
- [ ] Switching between the two takes effect from the next month; the reserve keeps what it holds until it's paid.
- [ ] **Family:** a member's tax is planned in their month and in the family's; the family's Taxes line adds up the
      members', each one's part shown; income on a Hidden account is left out (Q-017).
- [ ] **Quick-add:** income into a taxed account or category shows "Tax 6%: 3 120 ₴" under the amount.
- [ ] Reports unchanged: the payment is an expense in the tax category on its date.

## Answers (owner, 2026-12-12, Q-020's last questions)
| # | Question | Answer |
|---|---|---|
| 1 | The month's tax before income comes in | An optional **Expected taxed income** on the month's Taxes line, shown only to people with taxes, copied by *Start from …*; empty: only from what came in |
| 2 | ЄСВ and the 6% on different dates | One reserve: they're almost always paid the same day, as one transaction or two |
| 3 | Which quarter a payment closes | The quarter before the payment's date: paid in January → October – December |
| 4 | A member's income on a Hidden account in the family's Taxes line | Left out, as everywhere in the family (Q-017) |

## Tasks
- [x] Owner answers Q-020; acceptance criteria written (2026-12-12).
- [x] Owner approves the description (2026-12-14: "Approved as written"; built after F-038, owner's choice the same
      day; F-038 was then dropped for I-053, so the tax reserve's payment needs approving again).
- [ ] References; 3 prototype stories in `frontend/src/prototypes/F-039-fop-taxes/`; final prototype; approval.
- [ ] Backend: the Taxed marks on accounts and categories, the taxes settings with the Ukrainian preset and its yearly
      ЄСВ, the month's tax in a person's and the family's month, the reserve jar and its closing payment; migrations.
- [ ] Frontend: Settings → Taxes, the Taxed marks, the Budget page's Taxes line, the payment's parts, the quick-add hint.
- [ ] Tests (unit, E2E, screenshots); docs: PRODUCT.md business rules, an ADR for how the tax is counted and reserved.

## Notes
- Owner's request of 2026-12-12 (point 4), planned on `plan/budget-layout-jars-taxes`.
- The tax reserve depends on [I-053](../../improvements/I-053-spending-jar-money/I-053-spending-jar-money.md) (spending jar
  money without overspending the month; it replaced the dropped [F-038](../F-038-pay-from-a-jar/F-038-pay-from-a-jar.md)), and
  releasing what's left into free money on [I-051](../../improvements/I-051-free-money/I-051-free-money.md).
