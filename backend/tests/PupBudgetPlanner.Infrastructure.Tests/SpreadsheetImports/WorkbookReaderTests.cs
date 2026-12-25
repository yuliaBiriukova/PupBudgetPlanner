using System.IO.Compression;
using System.Text;
using PupBudgetPlanner.Application.SpreadsheetImports;
using PupBudgetPlanner.Infrastructure.SpreadsheetImports;

namespace PupBudgetPlanner.Infrastructure.Tests.SpreadsheetImports;

/// <summary>Excel files in and out (ADR 0049); the workbooks are made here, one part at a time.</summary>
public sealed class WorkbookReaderTests
{
    private const string Main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private const string Office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    private const string Sheet = """<sheet name="2025" sheetId="1" r:id="rId1"/>""";
    private readonly WorkbookReader reader = new();

    private Task<ImportResult<IReadOnlyList<WorkbookSheet>>> ReadAsync(byte[] file) =>
        reader.ReadAsync(new MemoryStream(file), TestContext.Current.CancellationToken);

    private static byte[] Zip(params (string Name, string Text)[] parts)
    {
        using var stream = new MemoryStream();
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Create))
        {
            foreach (var (name, text) in parts)
            {
                using var writer = new StreamWriter(zip.CreateEntry(name).Open(), new UTF8Encoding(false));
                writer.Write(text);
            }
        }

        return stream.ToArray();
    }

    /// <summary>A workbook as Excel saves it, with one sheet "2025" of <paramref name="rows"/> and shared texts.</summary>
    private static byte[] Workbook(string rows, string texts = "", string? sheets = null) => Zip(
        ("[Content_Types].xml", """
            <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
              <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
              <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
              <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
              <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
            </Types>
            """),
        ("_rels/.rels", $"""
            <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
              <Relationship Id="rId1" Type="{Office}/officeDocument" Target="xl/workbook.xml"/>
            </Relationships>
            """),
        ("xl/workbook.xml", $"""
            <workbook xmlns="{Main}" xmlns:r="{Office}"><sheets>{sheets ?? Sheet}</sheets></workbook>
            """),
        ("xl/_rels/workbook.xml.rels", $"""
            <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
              <Relationship Id="rId1" Type="{Office}/worksheet" Target="worksheets/sheet1.xml"/>
              <Relationship Id="rId2" Type="{Office}/sharedStrings" Target="sharedStrings.xml"/>
            </Relationships>
            """),
        ("xl/worksheets/sheet1.xml", $"""<worksheet xmlns="{Main}"><sheetData>{rows}</sheetData></worksheet>"""),
        ("xl/sharedStrings.xml", $"""<sst xmlns="{Main}">{texts}</sst>"""));

    [Fact]
    public async Task What_is_written_reads_back_the_same()
    {
        WorkbookSheet[] sheets =
        [
            new("2025",
            [
                new(1, new Dictionary<int, WorkbookCell> { [0] = new("Group"), [14] = new("Dec") }),
                new(3, new Dictionary<int, WorkbookCell> { [1] = new("Їжа & \"so on\""), [3] = new("9000.5", 9000.5m) }),
            ]),
            new("2026", []),
        ];

        var read = await ReadAsync(reader.Write(sheets));

        read.Problem.Should().BeNull();
        read.Value.Should().BeEquivalentTo(sheets, options => options.WithStrictOrdering());
    }

    [Fact]
    public async Task Shared_texts_numbers_and_the_saved_values_of_formulas_are_read()
    {
        var file = Workbook(
            """
            <row r="1"><c r="A1" t="s"><v>1</v></c><c r="B1" t="s"><v>0</v></c></row>
            <row r="4"><c r="D4"><v>1500</v></c><c r="E4"><f>D4*2</f><v>3000</v></c><c r="F4"><f>D4*3</f></c>
              <c r="G4" t="str"><f>"a"</f><v>a</v></c><c r="H4" t="e"><v>#REF!</v></c><c r="I4" s="1"/><c r="AA4"><v>7</v></c></row>
            """,
            "<si><t>Category</t></si><si><r><t>Gr</t></r><r><t>oup</t></r></si>");

        var rows = (await ReadAsync(file)).Value!.Single().Rows;

        rows.Select(row => row.Number).Should().Equal(1, 4);
        rows[0].Cells.Should().Equal(new Dictionary<int, WorkbookCell> { [0] = new("Group"), [1] = new("Category") });
        rows[1].Cells.Should().BeEquivalentTo(new Dictionary<int, WorkbookCell>
        {
            [3] = new("1500", 1500),
            [4] = new("3000", 3000),
            [5] = new("=D4*3"),
            [6] = new("a"),
            [7] = new("#REF!"),
        });
    }

    [Fact]
    public async Task Rows_and_cells_without_their_places_follow_the_ones_before()
    {
        var rows = (await ReadAsync(Workbook("<row><c><v>1</v></c><c><v>2</v></c></row><row><c><v>3</v></c></row>")))
            .Value!.Single().Rows;

        rows.Select(row => row.Number).Should().Equal(1, 2);
        rows[0].Cells[1].Number.Should().Be(2);
    }

    [Theory]
    [InlineData("")]
    [InlineData("Group,Category,Currency")]
    public async Task Something_else_than_a_workbook_is_refused(string text) =>
        (await ReadAsync(Encoding.UTF8.GetBytes(text))).Problem!.Kind.Should().Be(ImportProblemKind.NotExcel);

    [Fact]
    public async Task A_zip_of_something_else_and_a_damaged_sheet_are_refused()
    {
        (await ReadAsync(Zip(("readme.txt", "hello")))).Problem!.Kind.Should().Be(ImportProblemKind.NotExcel);
        (await ReadAsync(Workbook("<row><c>"))).Problem!.Kind.Should().Be(ImportProblemKind.NotExcel);
        (await ReadAsync(Workbook("""<row r="1"><c r="1"><v>1</v></c></row>""")))
            .Problem!.Kind.Should().Be(ImportProblemKind.NotExcel);
    }

    [Fact]
    public async Task Big_files_are_refused_packed_unpacked_and_by_their_rows()
    {
        var packed = await ReadAsync(new byte[WorkbookReader.MaxBytes + 1]);
        // Zeros pack to almost nothing
        var unpacked = await ReadAsync(Zip(("xl/big.xml", new string('0', WorkbookReader.MaxUnpackedBytes + 1))));
        var rows = await ReadAsync(Workbook(string.Concat(
            Enumerable.Repeat("<row><c><v>1</v></c></row>", WorkbookReader.MaxRows + 1))));

        new[] { packed, unpacked, rows }.Should().OnlyContain(read => read.Problem!.Kind == ImportProblemKind.TooBig);
    }

    [Fact]
    public async Task A_small_file_that_would_take_long_to_read_is_refused()
    {
        var sheets = await ReadAsync(Workbook("", sheets: string.Concat(Enumerable.Repeat(Sheet, WorkbookReader.MaxSheets + 1))));
        var cells = await ReadAsync(Workbook(
            $"<row>{string.Concat(Enumerable.Repeat("<c/>", WorkbookReader.MaxCells + 1))}</row>"));
        // One part as two sheets
        var twice = await ReadAsync(Workbook("<row><c><v>1</v></c></row>", sheets: Sheet + Sheet));

        sheets.Problem!.Kind.Should().Be(ImportProblemKind.TooBig);
        cells.Problem!.Kind.Should().Be(ImportProblemKind.TooBig);
        twice.Problem!.Kind.Should().Be(ImportProblemKind.NotExcel);
    }

    [Theory]
    [InlineData("""<row r="4294967295"><c><v>1</v></c></row>""")]
    [InlineData("""<row><c r="ZZZZZZZZZ1"><v>1</v></c></row>""")]
    public async Task A_place_no_sheet_has_is_refused(string rows) =>
        (await ReadAsync(Workbook(rows))).Problem!.Kind.Should().Be(ImportProblemKind.NotExcel);

    [Fact]
    public async Task How_a_text_is_pronounced_isnt_part_of_it()
    {
        var file = Workbook(
            """<row><c t="s"><v>0</v></c></row>""", "<si><t>Food</t><rPh sb=\"0\" eb=\"1\"><t>fuud</t></rPh></si>");

        (await ReadAsync(file)).Value!.Single().Rows.Single().Cells[0].Text.Should().Be("Food");
    }

    [Fact]
    public async Task Empty_styled_rows_dont_count_toward_the_limit()
    {
        var file = Workbook(
            string.Concat(Enumerable.Repeat("""<row><c s="1"/></row>""", WorkbookReader.MaxRows + 1))
            + "<row><c><v>1</v></c></row>");

        (await ReadAsync(file)).Value!.Single().Rows.Should().ContainSingle().Which.Number.Should().Be(1002);
    }

    [Fact]
    public async Task A_sheet_with_a_document_type_is_refused()
    {
        var file = Zip(("[Content_Types].xml", """<!DOCTYPE a [<!ENTITY b "c">]><Types/>"""));

        (await ReadAsync(file)).Problem!.Kind.Should().Be(ImportProblemKind.NotExcel);
    }
}
