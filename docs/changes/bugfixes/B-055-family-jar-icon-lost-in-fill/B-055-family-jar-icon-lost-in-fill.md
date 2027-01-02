# B-055 · A family jar's icon is lost in your part of the jar

| | |
|---|---|
| Type | Bugfix |
| Priority | Medium (proposed: a visible defect; the jar still works) |
| Status | Done |
| Branch | `bugfix/B-054-taxes-counted-as-left`, in one PR with B-054 |
| Found in | Owner, 2027-01-02, production: the Jars page |
| Design | 🎨 Canvas `fafytib://canvas/pup-budget-planner/b055-family-jar-icon` |
| Approved | 2027-01-02, by the owner: **Build** on the canvas `b055-family-jar-icon`, round 1 |

## Steps to reproduce
Fill a family jar so high that your part, or the line at the top of the money, comes up to the icon.

## Expected
The icon can be seen at any level.

## Actual
The icon and your part have nearly the same colour, so the covered half of the icon is gone, and the line at the top of the
money runs through it.

## Root cause
The icon always stands at the top of the glass, in the jar's text colour (`--jar-text`). Your part is filled with the jar's
strong colour (`--jar`), and so is the line at the top of the money. A jar of your own is filled with the light tint, so there only the
line crosses the icon.

## Fix
In a family jar the icon is drawn a second time in the surface's colour, cut to your part, so each half of it stands out from
what is behind it. The line at the top of the money is gone in family jars. A jar of your own stays as it is.

## Design
Round 1 (2027-01-02, **Build**): *Changes color* (proposed), *On a small circle*, *Next to the name*, *As today*. The owner's pick:
*Changes color*.

## Tests
- [x] Unit: a family jar has the light copy of the icon, a jar of your own doesn't.
- [x] Story: family jars filled up to the icon and over it.
- [x] Screenshots of five colours at 375 and 1440 px, light and dark.

## Notes
- No references were looked up: it is a repair of the app's own drawing.
- In a jar of your own the line at the top of the money still crosses the icon at some levels; the owner didn't report it.
