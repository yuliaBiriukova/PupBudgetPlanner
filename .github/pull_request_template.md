<!-- Title: <ID>: <short description>, e.g. "F-012: Add expense form".
     Planning PR (plan/… branch): "Plan: <short description> (<IDs>)"; it carries only docs, the planned changes
     stay Todo, and the build-related checklist items below don't apply. -->

## Summary

<!-- One or two sentences: what this PR does and why. -->

## Changes

<!-- Short list of what was changed. -->
-

## Related

- Change: <!-- link to docs/changes/<type>/<ID-name>/<ID-name>.md -->

## Testing

<!-- What was tested and how (unit, Playwright, manual). -->
-

## Checklist

- [ ] Owner approved the change (and its final prototype) before implementation; date in its description file
- [ ] Latest `develop` pulled into the branch
- [ ] Build and all tests pass
- [ ] Tests of the old behaviour searched and updated; changed tests passed 3 runs in a row (I-033, I-054)
- [ ] Changed screens checked in Playwright screenshots (phone and desktop, light and dark), or no UI changes
- [ ] Playwright output folders cleaned
- [ ] Test accounts and data removed from shared databases (owner's own untouched), or none were created
- [ ] Change marked `Done` in its description file and the backlog; roadmap and progress updated
