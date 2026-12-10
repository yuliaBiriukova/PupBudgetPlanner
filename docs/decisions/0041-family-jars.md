# 0041. Family jars: one jar owned by the family, each move its account owner's

- Status: Accepted
- Date: 2026-12-10

## Context

F-037 lets a family save for a shared goal in one jar (Q-018). A jar (F-034, ADR 0038) sets money aside inside real
accounts: its moves say how much of an account is meant for the goal, and the account's balance doesn't change. In a
family jar every member puts money in from their own accounts and only takes out what is on them; the others see each
one's part, but not another's Hidden account (F-030). A personal jar can be shared with the family and made one's own
again while nobody else has put money in; someone who leaves keeps their part. The owner decided on 2026-12-10 that a
person's own jars are planned in their own month and the family's jars in the family's month (F-036), not in both.

## Decision

**One jar, owned by the family.** `jars` gets a nullable `family_id` (set null when the family is deleted) and
`shared_at`. A family jar is listed and changed by everyone in that family; `user_id` keeps who started it or shared it
(its history says so). No new move table: a move's person is the owner of its account, so each one's part
(`JarParts.Of`) is what lies on their accounts. Moves are only ever on the signed-in person's own accounts, so the
existing checks keep each one from taking out another's money.

**What a member sees.** `JarItem` gets a `family` part (who started or shared it and when, each person's part with where
it lies, whether it can be yours again). The jar's `saved` and history are everyone's; its `places` are only yours.
Another member's Hidden account has no id or name in the parts and the history, and its line is in the jar's currency.
A move to or from another member's own jar doesn't name that jar.

**Whose it is.** *Share with family* sets the family; *Make it mine* clears it only when every move is on your
accounts (put in and taken out again still counts as theirs, Q-018 point 2). Either way the jar leaves the plans of the
side it left from this month on.

**Planning.** A person's month plans only their own jars (as before). The family's month gets `family_jar_budgets`
(month, jar, amount, order), copied into a new month while the jar is open, counted within the total with jars in other
currencies at today's rate, as a person's month does (I-039); what was set aside is everyone's moves in the month.
A month's saved money (F-034) can go into family jars too (Q-018 point 6): it comes from your own accounts.

**Leaving and deleting.**

- Someone who leaves chooses: their part becomes a jar of their own with the same name (moves *Moved out* / *Moved in*
  on the same accounts) or is freed (*Take out*). Someone taken out by the owner keeps it as a jar of their own.
- The last one to leave keeps the family's open jars as their own.
- When a family is deleted any jar still its own is closed. When an account is deleted, the family's jars it started
  are handed to the family's owner, so they aren't deleted with it; the other jar of a move is now set null when that
  jar is deleted (it was *no action*), since it can be another person's.

## Consequences

- No new tables for moves, and the Accounts page, Set aside and Free to spend need no change: they already count jar
  money by account.
- A family jar's history and parts need the members' names and account settings on every read: a few more queries.
- Someone who left the family keeps their past lines in the family jar's history, so the family still sees who put in
  what before they left.
