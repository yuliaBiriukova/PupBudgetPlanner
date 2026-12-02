# B-030 · Unit tests that fail on some dates: they depend on today's date

| | |
|---|---|
| Type | Bugfix |
| Priority | High (CI's unit job is red on every pull request) |
| Status | Done |
| Branch | `bugfix/B-030-date-dependent-unit-tests` |
| Found in | `develop` at `d72fb43`, local run on 2026-12-02, while checking I-036 (PR #118) |
| Approved | 2026-12-02 ("Approved, fix it"): the root cause and the planned fix; the same day the owner widened it to every date-dependent unit test found while fixing ("Fix all in B-030") |

## Steps to reproduce
1. On `develop`, on 2 December 2026 or later, run `npx vitest run src/features/jars/JarsPage.test.tsx
   src/features/reports/ReportsPage.test.tsx` in `frontend/`.
2. For the others, run the unit suite with the clock on another date (see "How the dates were checked").

## Expected
Every unit test passes on any day.

## Actual
Failing now (2 December 2026):
- `JarsPage.test.tsx` › "opens a jar with its pace, this month's plan and its history, folded": expects
  `Save 1\d 7\d\d ₴ a month to make it by Dec 2027`, the jar's window says "Save 20 154 ₴ a month".
- `ReportsPage.test.tsx` › "Reports on the phone › opens a category's transactions from the month": no link named
  "Rent" in the month.

They fail with I-036's changes stashed too, so no recent change caused them: the date did.

Found while fixing, failing on other dates (see below): one more Reports test every January, six Transactions tests
from 1 January 2027 (a seventh from February 2028), one `report.test.ts` test from 2028, and one Accounts test now and
then under the full suite's load.

## Root cause
The tests mix fixed test data with the real clock, so they could only pass on some days. The app is right.

- **Jars:** the test jar *Car* has a fixed goal month, `by: '2027-12'` (`jarsTestData.ts`), but the window works out
  its monthly pace from today's month (`perMonth` → `monthsLeft(by, thisMonth())`). The test's pattern
  `Save 1\d 7\d\d ₴` fits only 14 months left: 262 000 ₴ / 14 = 18 715 ₴, true in November 2026 only. In December
  13 months are left (20 154 ₴), and from January 2028 none, when the line goes away altogether.
- **Reports, Rent:** the test opens *last month*, but the fake report has an amount per calendar month
  (`reportsTestData.ts`), and Rent is 0 in July and November. A category with nothing in the month isn't listed, so
  there is no Rent link when last month is July or November: the test fails every August and December.
- **Reports, January's heading:** "opens a month from its heading" clicks `^Jan, open the month`. In January, January
  is the current month and its heading reads "Jan now, open the month": the test fails every January.
- **Transactions:** the page's tests open October 2026's fixed data (`twoMonths('2026-10-29')`) and look for receipts
  named "…, 1 Oct". In another year a receipt's title carries its year ("1 Oct 2026"): six tests fail from 1 January
  2027, and "shows a month as receipts by day" from February 2028.
- **`report.test.ts`:** its `NOW` is fixed (2026-11-04), but `fakeYearReport`'s first month defaults to January of
  *today's* year minus one; from 2028 all of 2026 is before the first entry and the year has no categories.
- **Accounts (not the date):** "says on a card with jar money what of it is free…" checked In total's "In jars" line
  right after the cards loaded, but In total comes with its own request. Under the full suite's load it sometimes
  hadn't answered yet (found on the 31 March run; the file passes alone on that date and on other month ends).

## Fix
Tests only; no app code changes.
- **Jars:** the test sets the clock to 15 November 2026 (`vi.useFakeTimers({ toFake: ['Date'] })` and
  `vi.setSystemTime`, only `Date` faked so the page's timers run as usual), the day the expected pace was written for,
  and expects the exact line "Save 18 715 ₴ a month to make it by Dec 2027". `monthsLeft` / `perMonth` already have
  their own tests with fixed months (`jars.test.ts`).
- **Reports, Rent:** the test opens October of last year instead of last month: always a past month the test data
  covers (it starts in January of last year), with Rent at 23 732 ₴.
- **Reports, January's heading:** the test takes the heading with or without "now": `^Jan(now)?, open the month`.
- **Transactions:** the file has one fixed day, `TODAY = '2026-11-20'` (after October 2026's data, and after
  1 November, which I-036's test expects to be a past day). `beforeEach` sets the clock to it the same way (only
  `Date` faked), and the file's own data built at import (`LATEST`, `RATES`) takes its dates from it: built from the
  real clock, "today's" transactions weren't on the page's today.
- **`report.test.ts`:** the test data's first month is given (`FIRST = '2025-01-01'`, the first month as of `NOW`).
- **Accounts:** the "In jars" line is waited for (`waitFor`), as I-033 asks of a check that follows a request.

## Tests
How the dates were checked: a `--require` script (kept out of the repo) moves the test processes' clock to a given
day, keeping it ticking. It makes the old Jars and Reports tests pass on 15 November 2026, so it does reach them.

- The five changed files (`JarsPage.test.tsx`, `ReportsPage.test.tsx`, `report.test.ts`, `AccountsPage.test.tsx`,
  `TransactionsPage.test.tsx`) pass today and with the clock on 10 Jan 2027, 31 Mar 2027, 5 Aug 2027, 20 Dec 2027 and
  1 Feb 2028.
- The full unit suite passes today; the changed files pass 3 runs in a row (`--repeats=2`).
