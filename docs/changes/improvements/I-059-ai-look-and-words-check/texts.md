# I-059: the words pass

Every text the app shows (`frontend/src/shared/i18n/locales/en.json`, 1 717 texts) and the server's messages, read
against `docs/DESIGN_RULES.md` §8 and the banned list (2026-12-22). No banned word, long dash or exclamation mark. The
server's messages follow the rules. The finds are groups; each gets one ruling on the canvas.

## 1. Flourishes on the empty pages

| Text | Today | Fix |
|---|---|---|
| `accounts.empty.title` | Where is your money? | No accounts yet |
| `accounts.empty.text` | Add each bank card, savings account and pocket of cash, in any currency. Each one becomes a card: solid, tinted, an envelope or plain, as you like. | Add your bank cards, savings accounts and cash, in any currency. |
| `transactions.list.emptyText` | Add an expense, an income or a transfer. The + is always at hand. | Add an expense, an income or a transfer. |
| `reports.emptyText` | Add an expense or an income. The report fills itself in as you go. The + is always at hand. | Add an expense or an income to see it here. |
| `reports.emptyText_their` | Nothing of {{name}}’s yet. The report fills itself in as {{name}} adds expenses and incomes. | {{name}} has no expenses or incomes yet. |
| `reports.emptyText_family` | Nothing of the family’s yet. The report fills itself in as you add expenses and incomes. | The family has no expenses or incomes yet. |
| `transactions.form.noAccounts` | Add an account first. The money has to come from somewhere, or go somewhere. | Add an account first. |
| `auth.about` | … Monthly and yearly reports build themselves, for you and your family. | … Monthly and yearly reports for you and your family. |

## 2. One name for the money kept for taxes

The jar is called *Taxes*, but the texts say "Taxes jar", "tax reserve" and "the reserve". Ruled: **Tax reserve**, as in F-039's
approved prototype. To change: `taxes.reset.text`, `taxes.reset.jar`, `taxes.reset.done`, `taxes.dialog.quarterHint`,
`taxes.due.noneQuarter`, `taxes.due.noneMonth` ("the Taxes jar"), and `taxes.form.fromQuarter`, `taxes.form.beyond`,
`taxes.jar.closedFull` ("the reserve").

Also two names for one thing: "dark mode" (`colorScheme.*`) and "Dark theme"; "Type delete" (People) and
"Type DELETE" (Settings).

## 3. Stiff openings

A sentence that starts with a bare "Shown again,", "Archived," or "Deleted,".

| Text | Today | Fix |
|---|---|---|
| `categories.sheet.hiddenText`, `categories.family.hiddenForMeText`, `hiddenEveryoneText` | Shown again, it’s back at the end of {{group}}. | If you show it again, it goes to the end of {{group}}. |
| `categories.family.privateWarn` | Shared with the family it stops being private. | If you share it, it’s no longer private. |
| `accounts.archive.stillHas` | Archived, that money is no longer in the {{currency}} total. | If you archive it, the {{currency}} total no longer counts that money. |
| `inviteLinks.confirmDelete.waitingOne`, `waitingMany` | Deleted, it stops working at once. Whoever has it can’t join with it. | If you delete it, nobody can join with it. |
| `taxes.month.changed` | Changed by hand. Worked out, it’s {{amount}}. | Changed by hand. The app’s sum is {{amount}}. |

## 4. "Lies"

| Text | Today | Fix |
|---|---|---|
| `jars.where.title` | Where the jar money lies | Where the jar money is |
| `jars.window.where`, `taxes.jar.where` | Where it lies | Where it is |
| `jars.move.onlyOn` | Only {{amount}} of the jar lies on {{account}}. | Only {{amount}} of the jar is on {{account}}. |

## 5. Over-explained

| Text | Today | Fix |
|---|---|---|
| `categories.sheet.hideWhy` | It has {{count}} transactions, so it’s hidden, not deleted. | It has {{count}} transactions, so it can only be hidden. |
| `categories.family.hideEveryoneAsk` | … so it’s hidden for everyone rather than deleted. | … so it can only be hidden for everyone. |
| `taxes.due.noneQuarter` | … says when the quarter is due and lets go of what’s left that day. | … shows when the quarter is due. What’s left after that day is free again. |
| `taxes.jar.noDue` | What it holds stays here until you close the quarter. | The money stays here until you close the quarter. |
| `categories.family.joinedLinked` | … are kept in step now. | … change together now. |

`budget.free.*`, `jars.split.hint` and `privacy.categories.lead` are long too. No short versions were shown on the canvas,
so they stay as they are.

## 6. "Tap" on the desktop

`taxes.pay.text` and `taxes.month.noIncome` say "Tap" on every device: "Select a tax to change it.", "Select it to add
the expected one". The iPhone install steps keep "Tap".

## 7. Errors that don't say what to do

`people.errors.load`, `people.errors.loadLinks`, `family.loadFailed`, `transactions.form.loadError`,
`transactions.list.error`, `transactions.totals.error`, `budget.error`, `jars.error`, `reports.error`,
`inviteLinks.loadFailed`, `cancelFailed`, `confirmCancel.failed`, `confirmDelete.failed`, `auth.invite.failed` and
`auth.startup.failed` stop at "Couldn’t load the …". The others go on: "Check the connection and try again." Fix: all do.

## 8. Period or not

- Messages after an action: most have none ("Name saved", "Link deleted"), some do (`family.nameSection.saved`,
  `family.leave.deleted`, `budget.deletePlan.done`, `taxes.dialog.saved` / `added` / `deleted`). Fix: none on a short
  one.
- Errors under a field: mixed too (`family.nameErrors`, `categories.names.empty`, `taxes.dialog.nameError` and
  `amountError` have none). Fix: a period, as the others.

## 9. Small ones

- `taxes.jar.closedFull`: "Closed: paid in full from the reserve." → "Closed. Paid in full from the tax reserve."
- `accounts.form.newSourceHint`: "e.g. Deposit" → "for example Deposit", as elsewhere.
- British spelling ("Colour", "card colour", "colour scheme"). Keep, or American; the owner decides.
- The income form's note example is an expense: "Silpo, lunch with Vlad". Fix: an income's, such as "October, bonus".

## Rulings

- Round 1 (2026-12-22): **1** the plain words; **2** the money kept for taxes is the **Tax reserve** everywhere (not the
  proposed "Taxes jar").
- Round 2 (2026-12-22): **3**, **4**, **5** and **6** the plain words.
- Round 3 (2026-12-22): **7**, **8** and **9** as proposed; American spelling ("Color", "Canceled").
