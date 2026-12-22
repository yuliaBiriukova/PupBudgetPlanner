# I-059: the look pass (anti AI look)

Every page story (all pages, dialogs, empty, loading and error states) shot at phone and desktop width, light and dark
where the story has it, and looked at against `docs/DESIGN_RULES.md` and the banned list (2026-12-22).

## Against the banned list

Nothing new: no gradients, glow, default font, eyebrow labels, emoji icons, fade-ups or rows of the same card by reflex.
The one near case is the invite links' tinted circle with an icon on every row; it shows the link's status, so the
proposal is to keep it.

## Finds

What still looks unplanned: the library's defaults, and one thing drawn in several ways.

| # | Page | Find | Fix to show |
|---|------|------|-------------|
| 1 | Transactions, phone | After scrolling, the slip at the top is wider than the screen ("Dec 2026", two amounts): the arrow back to the top is cut off (it ends at 399 px of 375). | The month without its year on the phone, as on Budget (I-051). |
| 2 | Reports, People, Invite links | A page that couldn't load has three looks: a red box with an icon (seven pages), a red box without it (Reports), plain grey text (People, Invite links). | The red box with the icon everywhere, "Try again" under the text. |
| 3 | Date calendars (account, jar, transaction) | Weekend days are red: the library's default. Red means an expense in this app, and this red has too little contrast (3.03, needs 4.5). | The ordinary text color. |
| 4 | Budget, a month not planned | The empty state is centered; every other page's is at the left. | At the left. |
| 5 | Budget | A percent is written two ways side by side: "46 %" and "6%"; a small share is "0 %" in one list, "<1%" in the other. | "46%" and "<1%" everywhere. |
| 6 | Budget and tax dialogs | An amount typed in a field stands at the right; DESIGN_RULES §5 says the left, as in the jar and account forms. | At the left. |
| 7 | New jar, Edit jar, phone | "Select a month" wraps to two lines in its field. | A shorter placeholder: "Month". |
| 8 | Category and group sheets | An error has no alert icon, a blue border and red typed text, unlike the other forms. | The shared error look: red border, icon, red message. |
| 9 | Create account from an invite link | The invite box touches the "Your name" label. | The gap the family invite has. |
| 10 | Transaction form | Weekday names differ: "Mo Tu" in the form, "Mon Tue" and "M T" in the calendar. | Small; keep, or one style where there is room. |
| 11 | Family switcher, phone | With three people "Family" is cut to "Fam…". | Small; to be drawn. |
| 12 | Transaction form's calendar, phone | The month arrows and the month's name are 42 px high; a touch target is 44 px (design check). | 44 px. |

## Rulings

- Round 1 (2026-12-22): **1** the month without its year on the phone; **2** the red box with the icon on every page.
- Round 2 (2026-12-22): **3** weekend days in the ordinary text color; **6** a typed amount starts at the left.
- Round 3 (2026-12-22): **8** the other forms' error look; **5**, **7**, **9** and **12** as proposed; **10** and **11** stay as
  they are. **4** the owner likes the words in the middle and asked to see that on every empty page on the desktop
  (round 4). The list of fixes was approved, but the build waits for round 4: the canvas asked for another round.
- Round 4 (2026-12-22, approved): **4** the words in the middle on every empty page (Accounts, Transactions, Reports, Jars with
  its tile, Budget as today); Taxes keeps its offer card.
