using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Spreadsheet;
using PupBudgetPlanner.Application.SpreadsheetImports;

namespace PupBudgetPlanner.Infrastructure.SpreadsheetImports;

/// <summary>
/// <c>.xlsx</c> files with the Open XML SDK (ADR 0049). The file is untrusted: its size is checked packed and unpacked
/// before it is opened, its parts are read as a stream, and no formula, macro or link in it is ever followed.
/// </summary>
internal sealed class WorkbookReader : IWorkbookReader
{
    public const int MaxBytes = 2 * 1024 * 1024;
    public const int MaxUnpackedBytes = 10 * 1024 * 1024;
    public const int MaxRows = 1000;
    public const int MaxSheets = 50;

    /// <summary>Of a sheet, empty ones too: some programs save every cell of a page.</summary>
    public const int MaxCells = 200_000;

    private const string Relationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

    /// <summary>The same in a file saved as "Strict Open XML".</summary>
    private const string StrictRelationships = "http://purl.oclc.org/ooxml/officeDocument/relationships";

    /// <summary>What the template has; anything to its right is the person's own notes.</summary>
    private static readonly int Columns = TemplateParser.Header.Count;

    public async Task<ImportResult<IReadOnlyList<WorkbookSheet>>> ReadAsync(
        Stream file, CancellationToken cancellationToken)
    {
        using var copy = new MemoryStream();
        if (!await CopyAsync(file, copy, MaxBytes, cancellationToken))
        {
            return Refused(ImportProblemKind.TooBig);
        }

        try
        {
            if (!await FitsUnpackedAsync(copy, cancellationToken))
            {
                return Refused(ImportProblemKind.TooBig);
            }

            copy.Position = 0;
            using var document = SpreadsheetDocument.Open(copy, isEditable: false);
            return SheetsOf(document, cancellationToken);
        }
        catch (Exception exception) when (exception is OpenXmlPackageException or InvalidDataException or XmlException
            or FileFormatException or FormatException or OverflowException or ArgumentException or InvalidOperationException
            or KeyNotFoundException)
        {
            // Not a zip, a zip of something else, or a damaged workbook: the same to the person
            return Refused(ImportProblemKind.NotExcel);
        }
    }

    public byte[] Write(IReadOnlyList<WorkbookSheet> sheets)
    {
        using var stream = new MemoryStream();
        using (var document = SpreadsheetDocument.Create(stream, SpreadsheetDocumentType.Workbook))
        {
            var workbookPart = document.AddWorkbookPart();
            var list = new Sheets();
            workbookPart.Workbook = new Workbook(list);
            workbookPart.AddNewPart<WorkbookStylesPart>().Stylesheet = Styles();

            var id = 0u;
            foreach (var sheet in sheets)
            {
                var part = workbookPart.AddNewPart<WorksheetPart>();
                part.Worksheet = new Worksheet(
                    new SheetViews(new SheetView(
                        new Pane
                        {
                            VerticalSplit = 1,
                            TopLeftCell = "A2",
                            ActivePane = PaneValues.BottomLeft,
                            State = PaneStateValues.Frozen,
                        })
                    { WorkbookViewId = 0 }),
                    new Columns(
                        new Column { Min = 1, Max = 2, Width = 26, CustomWidth = true },
                        new Column { Min = 3, Max = (uint)Columns, Width = 11, CustomWidth = true }),
                    new SheetData(sheet.Rows.Select(RowOf)));
                id++;
                list.Append(new Sheet { Id = workbookPart.GetIdOfPart(part), SheetId = id, Name = sheet.Name });
            }
        }

        return stream.ToArray();
    }

    private static ImportResult<IReadOnlyList<WorkbookSheet>> SheetsOf(
        SpreadsheetDocument document, CancellationToken cancellationToken)
    {
        if (document.WorkbookPart is not { } workbook || NamesOf(workbook) is not { } names)
        {
            return Refused(ImportProblemKind.NotExcel);
        }

        if (names.Count > MaxSheets)
        {
            return Refused(ImportProblemKind.TooBig);
        }

        var texts = SharedTexts(workbook);
        var sheets = new List<WorkbookSheet>();
        var read = new HashSet<OpenXmlPart>();
        foreach (var (name, id) in names)
        {
            cancellationToken.ThrowIfCancellationRequested();
            // A chart sheet has no cells
            if (workbook.GetPartById(id) is not WorksheetPart part)
            {
                continue;
            }

            // Excel never does it; a small file could name one big part many times and be read for minutes
            if (!read.Add(part))
            {
                return Refused(ImportProblemKind.NotExcel);
            }

            if (RowsOf(part, texts) is not { } rows)
            {
                return Refused(ImportProblemKind.TooBig);
            }

            sheets.Add(new WorkbookSheet(name, rows));
        }

        return new ImportResult<IReadOnlyList<WorkbookSheet>>(sheets, null);
    }

    /// <summary>The parts are read piece by piece and never loaded whole: a small file can unpack into millions of them.</summary>
    private static XmlReader Open(OpenXmlPart part) => XmlReader.Create(
        part.GetStream(FileMode.Open, FileAccess.Read),
        new XmlReaderSettings { CloseInput = true, DtdProcessing = DtdProcessing.Prohibit });

    /// <summary>The sheets' names and part ids, one over the limit at most; null when it has no list of sheets.</summary>
    private static List<(string Name, string Id)>? NamesOf(WorkbookPart workbook)
    {
        using var xml = Open(workbook);
        List<(string, string)>? names = null;
        while ((names?.Count ?? 0) <= MaxSheets && xml.Read())
        {
            if (xml is { NodeType: XmlNodeType.Element, LocalName: "sheets" })
            {
                names = [];
            }
            else if (names is not null && xml is { NodeType: XmlNodeType.Element, LocalName: "sheet" } &&
                (xml.GetAttribute("id", Relationships) ?? xml.GetAttribute("id", StrictRelationships)) is { } id)
            {
                names.Add((xml.GetAttribute("name") ?? string.Empty, id));
            }
        }

        return names;
    }

    /// <summary>The filled rows; null when there are too many of them, or of cells.</summary>
    private static List<WorkbookRow>? RowsOf(WorksheetPart part, List<string> texts)
    {
        var rows = new List<WorkbookRow>();
        Dictionary<int, WorkbookCell>? cells = null;
        var number = 0;
        var column = -1;
        var read = 0;
        using var xml = Open(part);
        while (xml.Read())
        {
            if (xml is { NodeType: XmlNodeType.Element, LocalName: "row" })
            {
                // Both the row's number and a cell's place may be left out: then they follow the ones before
                number = xml.GetAttribute("r") is { } index
                    ? int.Parse(index, NumberStyles.None, CultureInfo.InvariantCulture)
                    : checked(number + 1);
                column = -1;
                cells = null;
            }
            else if (xml is { NodeType: XmlNodeType.Element, LocalName: "c" })
            {
                read++;
                if (read > MaxCells)
                {
                    return null;
                }

                column = xml.GetAttribute("r") is { } reference ? ColumnOf(reference) : column + 1;
                var type = xml.GetAttribute("t");
                if (CellOf(type, ContentOf(xml), texts) is not { } value || column >= Columns)
                {
                    continue;
                }

                if (cells is null)
                {
                    if (rows.Count == MaxRows)
                    {
                        return null;
                    }

                    cells = [];
                    rows.Add(new WorkbookRow(number, cells));
                }

                cells[column] = value;
            }
        }

        return rows;
    }

    private static WorkbookCell? CellOf(string? type, CellContent content, List<string> texts)
    {
        var (raw, formula, text) = content;
        if (type == "inlineStr")
        {
            return TextCell(text);
        }

        if (type == "s")
        {
            return int.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out var index) && index < texts.Count
                ? TextCell(texts[index])
                : null;
        }

        if (string.IsNullOrEmpty(raw))
        {
            // A formula is never worked out: without its saved value it is only named
            return formula is null ? null : new WorkbookCell($"={formula}");
        }

        return type is null or "n" && decimal.TryParse(raw, NumberStyles.Float, CultureInfo.InvariantCulture, out var value)
            ? new WorkbookCell(raw, value)
            : new WorkbookCell(raw);
    }

    private static WorkbookCell? TextCell(string? text) => string.IsNullOrWhiteSpace(text) ? null : new WorkbookCell(text);

    private static List<string> SharedTexts(WorkbookPart workbook)
    {
        var texts = new List<string>();
        if (workbook.SharedStringTablePart is not { } part)
        {
            return texts;
        }

        using var xml = Open(part);
        while (xml.Read())
        {
            if (xml is { NodeType: XmlNodeType.Element, LocalName: "si" })
            {
                texts.Add(ContentOf(xml).Text);
            }
        }

        return texts;
    }

    /// <summary>What a cell (or a shared text) holds: its saved value, its formula and its own text, runs joined.</summary>
    private readonly record struct CellContent(string? Value, string? Formula, string Text);

    /// <summary>Reads to the end of the element the reader is on.</summary>
    private static CellContent ContentOf(XmlReader xml)
    {
        if (xml.IsEmptyElement)
        {
            return new CellContent(null, null, string.Empty);
        }

        var depth = xml.Depth;
        var value = new StringBuilder();
        var text = new StringBuilder();
        StringBuilder? formula = null;
        StringBuilder? into = null;
        var isReading = false;
        while (xml.Read() && xml.Depth > depth)
        {
            switch (xml.NodeType)
            {
                case XmlNodeType.Element:
                    // How a text is pronounced (Japanese) isn't part of it
                    isReading = xml.LocalName == "rPh" ? !xml.IsEmptyElement : isReading;
                    into = xml.LocalName switch
                    {
                        "v" => value,
                        "f" => formula ??= new StringBuilder(),
                        "t" when !isReading => text,
                        _ => null,
                    };
                    break;
                case XmlNodeType.EndElement:
                    isReading = isReading && xml.LocalName != "rPh";
                    into = null;
                    break;
                case XmlNodeType.Text or XmlNodeType.CDATA or XmlNodeType.Whitespace or XmlNodeType.SignificantWhitespace:
                    into?.Append(xml.Value);
                    break;
            }
        }

        return new CellContent(value.ToString(), formula?.ToString(), text.ToString());
    }

    /// <summary>"AB12" → 27: the column's letters as a number from 0.</summary>
    private static int ColumnOf(string reference)
    {
        var column = 0;
        foreach (var letter in reference.TakeWhile(char.IsAsciiLetter))
        {
            column = checked((column * 26) + char.ToUpperInvariant(letter) - 'A' + 1);
        }

        return column > 0 ? column - 1 : throw new FormatException($"No column in '{reference}'.");
    }

    /// <summary>Unpacks every part to nowhere, counting: the sizes written in the file can't be trusted.</summary>
    private static async Task<bool> FitsUnpackedAsync(MemoryStream file, CancellationToken cancellationToken)
    {
        file.Position = 0;
        using var archive = new ZipArchive(file, ZipArchiveMode.Read, leaveOpen: true);
        var left = MaxUnpackedBytes;
        var buffer = new byte[81920];
        foreach (var entry in archive.Entries)
        {
            await using var part = entry.Open();
            int read;
            while ((read = await part.ReadAsync(buffer, cancellationToken)) > 0)
            {
                left -= read;
                if (left < 0)
                {
                    return false;
                }
            }
        }

        return true;
    }

    private static async Task<bool> CopyAsync(
        Stream from, MemoryStream to, int limit, CancellationToken cancellationToken)
    {
        var buffer = new byte[81920];
        int read;
        while ((read = await from.ReadAsync(buffer, cancellationToken)) > 0)
        {
            if (to.Length + read > limit)
            {
                return false;
            }

            to.Write(buffer, 0, read);
        }

        return true;
    }

    private static Row RowOf(WorkbookRow row) => new(row.Cells.OrderBy(cell => cell.Key).Select(cell =>
        cell.Value.Number is { } number
            ? new Cell
            {
                CellReference = ReferenceOf(cell.Key, row.Number),
                CellValue = new CellValue(number),
            }
            : new Cell
            {
                CellReference = ReferenceOf(cell.Key, row.Number),
                DataType = CellValues.InlineString,
                StyleIndex = row.Number == 1 ? 1u : 0u,
                InlineString = new InlineString(new Text(cell.Value.Text) { Space = SpaceProcessingModeValues.Preserve }),
            }))
    {
        RowIndex = (uint)row.Number,
    };

    /// <summary>The template has 15 columns, so one letter is enough.</summary>
    private static string ReferenceOf(int column, int row) => string.Create(
        CultureInfo.InvariantCulture, $"{(char)('A' + column)}{row}");

    /// <summary>The plain style (0) and the bold one of the first row (1); Excel wants the two fills it reserves.</summary>
    private static Stylesheet Styles() => new(
        new Fonts(new Font(), new Font(new Bold())),
        new Fills(
            new Fill(new PatternFill { PatternType = PatternValues.None }),
            new Fill(new PatternFill { PatternType = PatternValues.Gray125 })),
        new Borders(new Border()),
        new CellStyleFormats(new CellFormat()),
        new CellFormats(new CellFormat(), new CellFormat { FontId = 1, ApplyFont = true }));

    private static ImportResult<IReadOnlyList<WorkbookSheet>> Refused(ImportProblemKind kind) =>
        new(null, new ImportProblem(kind));
}
