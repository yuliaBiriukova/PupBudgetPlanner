# 0049. Reading `.xlsx` files with the Open XML SDK

- Status: Accepted
- Date: 2026-12-23

## Context

F-040 reads one kind of workbook, the app's own template, and writes that template. An uploaded file is untrusted: it
can be huge once unpacked, hold macros or formulas, or not be a workbook at all.

## Decision

- **`DocumentFormat.OpenXml`** (Microsoft, MIT). ClosedXML is easier to write with but brings several more packages for
  styles and formulas the import doesn't need; EPPlus needs a paid license for some uses; reading the XML by hand means
  owning the format's odd cases.
- **Limits, checked before the workbook is opened:** 2 MB for the file and 10 MB for its parts unpacked, counted while
  unpacking rather than read from the file's own sizes. Then at most
  50 sheets, each with 1000 filled rows and 200 000 cells, and no part of the file named by two sheets.
- **The parts are streamed** with `XmlReader`, not loaded as the SDK's objects: a 50 KB file can unpack into millions of
  empty cells, which took hundreds of megabytes as objects. The SDK finds the parts and writes the template.
- **Nothing in the file is run.** Formulas are never worked out: the value saved with the cell is read, and a formula
  saved without one is reported as skipped. Macros, links and pictures are never looked at. Only `.xlsx` is read.
- **The library stays in Infrastructure** behind `IWorkbookReader`, which gives plain sheets of cells. What the cells mean
  is worked out in Application, without files, so it is tested without them.

## Consequences

- One new package on the server.
- `.xls`, `.ods` and `.csv` files are refused with a message. Google Sheets and LibreOffice both save `.xlsx`.
