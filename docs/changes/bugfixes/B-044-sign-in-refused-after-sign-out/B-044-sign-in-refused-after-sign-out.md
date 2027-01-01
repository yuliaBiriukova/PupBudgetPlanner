# B-044 · Signing in right after signing out is refused

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (approved by the owner: a second try works, but on a slow connection the first one fails) |
| Status | Done |
| Branch | `bugfix/B-044-sign-in-refused-after-sign-out` |
| Found in | The E2E run of F-041, 2026-12-31: "creates an account with an invite link, signs out and signs in again" failed now and then |
| Approved | 2027-01-01, by the owner in chat ("Approve, build it"); the two additions below the same day ("Approve both") |

## Steps to reproduce
1. On a slow connection (the answer to `/api/auth/me` takes a second), sign out.
2. Sign in again at once, before that second has passed (a password manager fills the form).

## Expected
The person is signed in.

## Actual
"Couldn't sign you in. Try again in a moment." The server answered 400. Seen 3 times of 3 with the answer held back for a
second, and in about 1 run of 20 of the E2E test without that.

## Cause
Every sign-in carries an antiforgery token, which the app gets by asking who is signed in (`/api/auth/me`). After signing
out the app remembers "nobody" at once (`useSignOut` in `authApi.ts`) and asks for the new token without waiting for it.
`useSignIn` waits only until the app knows who is signed in, and "nobody" is already known, so it sends the old person's
token, which the server refuses. `useRegister` waits the same way.

## Fix
- While the app is asking who is signed in, `useSignIn` and `useRegister` wait for that answer, then send. The button shows
  that it is working meanwhile, as it does now. When nothing is being asked, nothing changes.
- Signing out stays as quick as it is.

## Added to it (approved 2027-01-01)
1. **Signing in after deleting an account.** The next sign-in in the same tab was refused every time, until the page was
   reloaded (found in this change's review). Deleting the account (`DeleteAccountSection.tsx`) remembers "nobody" and never
   asks for a new token. Fix: what it remembers counts as old, as after signing out, so the sign-in page asks again.
2. **Two calendar tests, red since New Year** (`transactions.spec.ts`). They look for last month's receipt by its day and
   month, but the app adds the year to another year's day ("Tuesday, 15 Dec 2026"). Fix in the tests: they expect the year
   then. The app is right and stays as it is.

## Tasks
- [x] `authApi.ts`: one helper that waits for the token (`antiforgeryToken`), used by sign-in and sign-up.
- [x] The new E2E test signs out by itself: F-041 makes the E2E helper `signOut` wait for the token, which would hide
  this bug. Once both are merged, that wait is not needed any more; it does no harm.
- [x] `DeleteAccountSection.tsx`: the token asked for again after deleting.
- [x] `transactions.spec.ts`: the year in another year's receipt.

## Tests
- Unit: sign-in and sign-up send nothing while the person is being asked for, then send the new token.
- E2E: with `/api/auth/me` held back after signing out, signing in at once works. It fails before the fix.
- Unit and E2E: after deleting an account, someone else signs in in the same tab. They fail before the fix.
