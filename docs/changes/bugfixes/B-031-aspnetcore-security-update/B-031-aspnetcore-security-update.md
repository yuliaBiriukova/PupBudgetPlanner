# B-031 · The backend doesn't build: ASP.NET Core Identity 10.0.14 has a known vulnerability

| | |
|---|---|
| Type | Bugfix |
| Priority | High (CI's Backend and E2E jobs are red on every pull request) |
| Status | Done |
| Branch | `bugfix/B-031-aspnetcore-security-update` |
| Found in | CI of PR #129 (I-041) on 2026-12-10, `develop` at `56ed61f` |
| Approved | 2026-12-10 ("Approved, build it"): the root cause and the planned fix |

## Steps to reproduce
1. On `develop`, run `dotnet restore` in `backend/` (or push any branch: CI's Backend job).

## Expected
The backend restores, builds and its tests run.

## Actual
The restore fails on every project that uses Identity:

```
error NU1902: Warning As Error: Package 'Microsoft.AspNetCore.Identity.EntityFrameworkCore' 10.0.14 has a known
moderate severity vulnerability, https://github.com/advisories/GHSA-47j5-f64q-w7xc
```

(also for `Microsoft.Extensions.Identity.Core` 10.0.14, which it brings in). The E2E job fails too: it builds the same
backend.

## Root cause
No change of ours: on 2026-12-10 at 01:02 UTC GitHub published
[GHSA-47j5-f64q-w7xc](https://github.com/advisories/GHSA-47j5-f64q-w7xc) (CVE-2026-136581, an ASP.NET Core denial of
service, moderate) for ASP.NET Core 10.0.0 – 10.0.15. NuGet's audit warns about a package with a known vulnerability
(NU1902), and the backend treats warnings as errors (`Directory.Build.props`), so the restore stops. PR #129's earlier
run passed because it ran before the advisory.

## Fix
`backend/Directory.Packages.props`: the Microsoft packages on 10.0.14 move together to **10.0.16**, the first fixed
version (Identity, Google sign-in, OpenAPI, Data Protection and EF Core), so they stay on one servicing version.
Nothing else changes: the Docker images use the floating `10.0` tags (the patched runtime), and the SDK rolls forward
(`global.json`). The audit stays on as an error: it is what caught this.

## Tests
- [x] `dotnet restore` passes with NuGet's audit; `dotnet build` with no warnings.
- [x] All backend unit tests pass.
- [x] CI's Backend and E2E jobs are green on the PR.
