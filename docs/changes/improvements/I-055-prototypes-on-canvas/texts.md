# I-055 · Texts: the made-by-AI words pass

Every text the app shows (`frontend/src/shared/i18n/locales/en.json`, 1 575 texts; the privacy policy's 65 are left
for last), read against the banned list's word tells (design setup, step 5). The owner asked for all pages and texts
(canvas *Prototypes on the canvas*, round 7, 2026-12-16).

**Clean already:** no long dashes, exclamation marks, puffed-up words, "not just X", "it's not X, it's Y", Title Case
(only the app's name), straight quotes, "Oops" or "Something went wrong". So the finds are mostly two names for one
thing, and a few house habits.

Each group gets one ruling on the canvas; the fixes are made after the ruling, in this change.

## 1. Errors that don't say what failed

"That didn't go through" names nothing; every other error says what couldn't be done ("Couldn't save the jar. Check
the connection and try again.").

| Text | Today | Fix |
|---|---|---|
| `accounts.errors.save` (account dialog: save, archive, delete) | That didn't go through. Try again in a moment. | One text for each: Couldn't save / archive / delete the account. Check the connection and try again. |
| `categories.errors.save` (category and group sheets) | That didn't go through. Try again in a moment. | Couldn't save the category. Check the connection and try again. |
| `settings.errors.save` (your name) | That didn't go through. Try again in a moment. | Couldn't save your name. Check the connection and try again. |
| `settings.delete.errors.failed` | That didn't go through. Try again in a moment. | Couldn't delete your account. Check the connection and try again. |
| `people.errors.action` (block, unblock, delete) | That didn't go through. Try again in a moment. | Couldn't change the accounts. Check the connection and try again. |
| `family.failed` (family actions) | That didn't go through. Try again. | Couldn't change the family. Check the connection and try again. |
| `privacy.failed` | That didn't go through. Try again. | Couldn't save what the family sees. Check the connection and try again. |
| `auth.errors.unknown` | That didn't go through. Try again in a moment. | Couldn't sign you in. Try again in a moment. |

## 2. One name for each thing

| Text | Today | Fix |
|---|---|---|
| `settings.delete.lead` | This deletes everything you keep in Pup: | This deletes everything you keep in Pup Budget: |
| `settings.delete.whatGoesFallback`, `settings.delete.moneyStays` | … only Pup's record of it goes. | … only Pup Budget's record of it goes. |
| `settings.reminderUnsupported` | This browser can't show Pup's notifications. | This browser can't show Pup Budget's notifications. |
| `settings.reminderBlocked`, `budget.reminder.blocked` | Notifications are blocked for Pup in this browser. … | Notifications are blocked for Pup Budget in this browser. … |
| `inviteLinks.pickAll.*`, `inviteLinks.pickAllLinks` | Select all waiting links | Pick all waiting links (the app says *pick* everywhere else) |
| `accounts.form.end.deleteText` | Remove it for good. This can't be undone. | Delete it for good. This can't be undone. |
| `accounts.delete.text` | It's removed from Pup Budget for good. … | It's deleted from Pup Budget for good. … |
| `auth.errors.network` | … Check your connection and try again. | … Check the connection and try again. (as the other 20) |

## 3. Voice and stock phrases

| Text | Today | Fix |
|---|---|---|
| `auth.errors.emailUnavailable` | We couldn't create an account with this email. | Couldn't create an account with this email. (the app never says "we") |
| `notFound.description` | The page you are looking for does not exist. | There's no page at this address. |
| `reports.table.net` | NET | Net (typed in capitals; the other rows are sentence case) |

## 4. Awkward wording

| Text | Today | Fix |
|---|---|---|
| `budget.hero.over`, `budget.hero.overMade` | Over of 50 000 ₴ | Over the 50 000 ₴ |
| `budget.hero.notSpent`, `budget.hero.notSpentMade` | Not spent of 50 000 ₴ | Unspent of 50 000 ₴ |
| `reports.heat.level2` | half more | half as much again |
| `transactions.totals.spentPicked` | Spent, on what's picked | Spent on what's picked |

## Rulings, round 8 (2026-12-16)

- **Errors (group 1):** say what failed, as in the table (draft *Says what failed*).
- **One name (group 2):** Pup → Pup Budget, Remove → Delete, "your connection" → "the connection": yes. *Pick*: no,
  the other way round: "Use Select everywhere instead of pick" (owner's note). The rewrites are below; they go to the
  owner as a tick list in round 9.
- **Word fixes (groups 3 and 4):** all six, as in the tables. `transactions.totals.spentPicked` becomes "Spent on
  what's selected" (both rulings).

### Pick → Select

| Text | Today | Fix |
|---|---|---|
| `people.pickAll` | Pick all shown | Select all shown |
| `people.pick`, `inviteLinks.pick` | Pick {{name}} | Select {{name}} |
| `people.errors.tooMany` | Pick at most {{max}} people at a time. | Select at most {{max}} people at a time. |
| `people.bulk.label`, `inviteLinks.bulk.label` | Picked people / links | Selected people / links |
| `people.bulk.picked_*`, `inviteLinks.bulk.picked`, `inviteLinks.pickedHere` | {{count}} picked | {{count}} selected |
| `people.bulk.clear`, `inviteLinks.bulk.clear` | Clear the picks | Clear the selection |
| `inviteLinks.confirmCancel.others_*` | The other picked link(s) … | The other selected link(s) … |
| `family.leave.heirMissing`, `settings.delete.errors.heir` | Pick who looks after the family | Select who looks after the family |
| `accounts.archived.text`, `accounts.archive.text` | … the account pickers … | … where you select an account … |
| `accounts.form.pickYours` | Pick one of yours instead | Select one of yours instead |
| `accounts.form.pickDate`, `jars.form.byPlaceholder` | Pick a date / a month | Select a date / a month |
| `accounts.validation.bank` | Pick your bank or type its name. | Select your bank or type its name. |
| `accounts.validation.date` | Pick the opening date. | Select the opening date. |
| `transactions.form.pickDay` | Pick a day in the calendar | Select a day in the calendar |
| `transactions.form.pickAccount` | Pick an account | Select an account |
| `transactions.errors.category`, `budget.dialog.pickCategory` | Pick a category. | Select a category. |
| `transactions.errors.to` | Pick the account the money goes to. | Select the account the money goes to. |
| `transactions.totals.noIncome*Picked` | … on what's picked. | … on what's selected. |
| `budget.dialog.noRate` | … pick another currency … | … select another currency … |
| `privacy.categories.choose` | Choose categories | Select categories (asked: "choose" is the same act) |

Round 9 (2026-12-16): the owner kept every row ticked, so all of them change.

The keys keep their names (`pick…`): only the words change. The privacy policy's "you have chosen" stays (prose).

## 5. Colons joining two thoughts (a house habit)

79 texts join two thoughts with a colon, and 17 with a semicolon: "No connection: you can look, not save", "A jar sets
money aside for a goal inside your accounts: the money stays where it is." The colon took the long dash's place when
dashes went. The banned list names "colon-then-reveal". One ruling for all: keep them, or split each into two
sentences where the second thought stands on its own ("No connection. You can look, not save.").

**Ruling, round 10 (2026-12-16): split them** (draft *Short sentences*, drawn on the Family page).

**What stays.** A colon before a label's value (`Sort: {{order}}`, `Date:`, `NBU: …`, `Whose money: {{name}}`,
`{{group}}: <b>…</b>`, `Clear account: {{name}}`), a list (`everything in it: accounts, transactions, …`, `a card:
solid, tinted, an envelope or plain`, `the same budget (…), groups and categories`, `not it, its transactions or its
total`, the budget bar's parts) and an example (`Search: zloty, GBP`, `As you call it: Mono black, …`,
`Other changes: the rates, …`). These are not two thoughts.

**What changes** (`{{…}}` stand for names and amounts; the words around them are as today):

| Text | Today | Fix |
|---|---|---|
| `wake.offline` | No connection: you can look, not save | No connection. You can look, not save |
| `pwa.install.lead` | … without the browser's bars: at once, even while the server sleeps at night. | … without the browser's bars. It opens at once, even while the server sleeps at night. |
| `auth.wake.note` | It sleeps at night; this takes up to a minute. | It sleeps at night. This takes up to a minute. |
| `people.newLink.once` | Copy it now: Pup Budget can't show this link again. … | Copy it now. Pup Budget can't show this link again. … |
| `family.means.see` | … and the family's report; each of you decides … | … and the family's report. Each of you decides … |
| `family.means.leave` | Anyone can leave at any time; nothing of theirs is deleted. | Anyone can leave at any time. Nothing of theirs is deleted. |
| `family.members.text` | Each sees the others' money as they set it below; each changes only their own. | … below. Each changes only their own. |
| `family.invite.text` | … for 7 days. Send it in any messenger; it works for someone new to the app too. | … Send it in any messenger. It works for someone new to the app too. |
| `family.inviteDialog.send` | … for one person: they join the {{name}} family, … | … for one person. They join the {{name}} family, … |
| `family.remove.nothingDeleted` | Nothing is deleted: their accounts and transactions stay theirs. … | Nothing is deleted. Their accounts and transactions stay theirs. … |
| `family.joinPage.newNote` | … you join the family: you'll see {{names}}'s money, … | … you join the family. You'll see {{names}}'s money, … |
| `categories.sheet.hiddenText_*` | … when you add a transaction; shown again, it's back … | … when you add a transaction. Shown again, it's back … |
| `categories.family.shareTwin_one` | {{others}} has one of the same name: the two are linked, nothing doubles. … | {{others}} has one of the same name. The two are linked, so nothing doubles. … |
| `categories.family.shareTwin_other` | … keeps it, linked: nothing doubles. … | … keeps it, linked, so nothing doubles. … |
| `categories.family.hideForMeRow_*` | {{others}} keeps it; your transactions keep it too. | {{others}} keeps it. Your transactions keep it too. |
| `categories.family.deleteEveryoneAsk_*` | Neither of you has used it: it's deleted for both of you. | Neither of you has used it, so it's deleted for both of you. |
| `categories.family.privateLack_*` | It's private: {{others}} doesn't see what's spent in it. | It's private. {{others}} doesn't see what's spent in it. |
| `categories.family.privateWarn_*` | … it stops being private: {{others}} sees what's spent in it. | … it stops being private. {{others}} sees what's spent in it. |
| `categories.family.joinedAdded` | You're in the {{family}} family now: {{names}} came with it, marked new. | You're in the {{family}} family now. {{names}} came with it, marked new. |
| `categories.empty.text` | … Try again; if they're still missing, tell Yulia. | … Try again. If they're still missing, tell Yulia. |
| `settings.delete.admin` | … can't be deleted here: without you nobody could be invited. | … can't be deleted here. Without you, nobody could be invited. |
| `settings.delete.whatGoesFallback`, `settings.delete.moneyStays` | The money itself stays in your banks: only Pup's record of it goes. | The money itself stays in your banks. Only Pup Budget's record of it goes. |
| `settings.reminderInstallFirst` | … on your home screen: install it from More first. | … on your home screen. Install it from More first. |
| `transactions.form.noOtherAccount` | Add another account first: a transfer goes between two of yours. | Add another account first. A transfer goes between two of yours. |
| `transactions.form.noAccounts` | Add an account first: the money has to come from somewhere, or go somewhere. | Add an account first. The money has to come from somewhere, or go somewhere. |
| `transactions.errors.save` | … try again: nothing you typed is lost. | … try again. Nothing you typed is lost. |
| `transactions.list.emptyText` | Add an expense, an income or a transfer: the + is always at hand. | … a transfer. The + is always at hand. |
| `transactions.list.emptyText_their` | Nothing of {{name}}'s yet: what {{name}} adds shows here. | Nothing of {{name}}'s yet. What {{name}} adds shows here. |
| `transactions.totals.ratesMissing`, `reports.ratesMissing` | … aren't counted: there is no NBU rate for their day yet. | … aren't counted. There is no NBU rate for their day yet. |
| `transactions.totals.left` | {{share}}% of what came in is spent; {{left}} left. | {{share}}% of what came in is spent. {{left}} left. |
| `budget.free.spentInHint` | What was spent within budgets: each planned category or group up to its budget. | What was spent within budgets. Each planned category or group counts up to its budget. |
| `budget.free.notYetHint` | What's planned and not spent yet: the rest of each budget. | What's planned and not spent yet. That is the rest of each budget. |
| `budget.free.notYetHint_jars` | … not spent yet: the rest of each budget, and {{jars}} planned for jars. | … not spent yet. That is the rest of each budget, and {{jars}} planned for jars. |
| `budget.free.freeHint`, `budget.free.freeHint_jars` | … beyond the plan: money nothing is set aside for yet. | … beyond the plan. This is money nothing is set aside for yet. |
| `budget.free.overHint`, `budget.free.overHint_jars` | … come to {{all}}: {{free}} more than the {{budget}} budget. | … come to {{all}}. That is {{free}} more than the {{budget}} budget. |
| `budget.dialog.onlyTotal` | {{group}} has no budget of its own: this counts only in the month's budget. | … of its own. This counts only in the month's budget. |
| `budget.dialog.noRate` | No NBU rate for {{currency}} today: pick another currency or try later. | No NBU rate for {{currency}} today. Select another currency or try later. |
| `budget.banner.text_family` | … family plan; it's planned for everyone. | … family plan. It's planned for everyone. |
| `budget.reminder.text` | … On this device only; the banner in the app stays for everyone. | … On this device only. The banner in the app stays for everyone. |
| `jars.empty` | … inside your accounts: the money stays where it is. | … inside your accounts. The money stays where it is. |
| `jars.move.someFree` | {{account}} has {{amount}} free: the rest would be money already spent. | {{account}} has {{amount}} free. The rest would be money already spent. |
| `jars.move.noFree` | {{account}} has no free money: {{amount}} of its jar money is already spent. | {{account}} has no free money. {{amount}} of its jar money is already spent. |
| `jars.move.hint` | The money stays on {{account}}: its balance doesn't change, … | The money stays on {{account}}. Its balance doesn't change, … |
| `jars.move.hintMove` | The money stays on {{account}}: only its jar changes. | The money stays on {{account}}. Only its jar changes. |
| `jars.form.closeText` | For a goal that is reached or given up: the jar leaves the list, its history is kept. | For a goal that is reached or given up. The jar leaves the list, and its history is kept. |
| `jars.form.shared` | {{name}} is the family's now: {{names}} sees it | {{name}} is the family's now. {{names}} sees it |
| `jars.close.text` | The jar leaves the list; its history is kept. | The jar leaves the list. Its history is kept. |
| `jars.saved.nothing` | Nothing to put into jars: more was spent than is left or came in. | Nothing to put into jars. More was spent than is left or came in. |
| `jars.saved.nothingMore` | Nothing more to put into jars: what was saved is in jars already. | Nothing more to put into jars. What was saved is in jars already. |
| `jars.split.tooMuch` | {{over}} more than the {{saved}} saved: lower an amount. | {{over}} more than the {{saved}} saved. Lower an amount. |
| `jars.split.hint` | Money put into jars isn't spent: it stays on the account, … | Money put into jars isn't spent. It stays on the account, … |
| `jars.family.onlyYours` | You can take out only your {{amount}}: {{names}}'s money stays … | You can take out only your {{amount}}. {{names}}'s money stays … |
| `reports.emptyText` | Add an expense or an income: the report fills itself in as you go. … | Add an expense or an income. The report fills itself in as you go. … |
| `reports.emptyText_their`, `reports.emptyText_family` | Nothing of {{name}}'s yet: the report fills itself in … | Nothing of {{name}}'s yet. The report fills itself in … |
| `privacy.text_*` | … A change counts at once; nothing is deleted or moved. | … A change counts at once. Nothing is deleted or moved. |
| `privacy.transactions.TotalsText` | How much went on each category in a month or a year; no lines, no notes | … in a month or a year. No lines, no notes |
| `inviteLinks.confirmDelete.waiting*` | … stops working at once: whoever has it can't join with it. | … stops working at once. Whoever has it can't join with it. |

## 6. The privacy policy

Read last (its 65 texts). Clean of the other tells; the colon ruling (round 10) gives these:

| Text | Today | Fix |
|---|---|---|
| `privacyPolicy…what.blocks.1.items.1` | … stored only as a secure hash: nobody, including the person running the app, can read it; | … stored only as a secure hash. Nobody, including the person running the app, can read it; |
| `privacyPolicy…why.blocks.0` | … the National Bank of Ukraine; Pup Budget sends it nothing about you. | … the National Bank of Ukraine. Pup Budget sends it nothing about you. |
| `privacyPolicy…who.blocks.0.items.2.text` | … could technically reach other data too; they do not look at your money data … | … could technically reach other data too. They do not look at your money data … |
| `privacyPolicy…choices.blocks.0.items.2.text` | … at any time; it is done at once. … | … at any time. It is done at once. … |
| `privacyPolicy…choices.blocks.0.items.1.lead` | Choose what your family sees | Select what your family sees (the round 9 ruling) |

Stay: "asks Google for nothing else: not your contacts, files, mail or calendar" (a list) and "anything else about
your data: {{contact}}" (a label). The policy's "Last updated" date moves to the day these ship, as the policy says.
