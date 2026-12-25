using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NSubstitute;
using PupBudgetPlanner.Api.Controllers;
using PupBudgetPlanner.Application.SpreadsheetImports;

namespace PupBudgetPlanner.Api.Tests.Controllers;

/// <summary>The months a person brings in from a spreadsheet (F-040).</summary>
public sealed class ImportsControllerTests
{
    private static readonly Guid UserId = Guid.CreateVersion7();
    private static readonly IFormFile File =
        new FormFile(new MemoryStream(Encoding.UTF8.GetBytes("file")), 0, 4, "file", "Budget.xlsx");

    private readonly ISpreadsheetImportService imports = Substitute.For<ISpreadsheetImportService>();
    private readonly ImportsController controller;

    public ImportsControllerTests()
    {
        var person = new ClaimsPrincipal(
            new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, UserId.ToString())], "cookie"));
        controller = new ImportsController(imports)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = person } },
        };
    }

    [Fact]
    public void It_needs_a_signed_in_person_like_every_endpoint()
    {
        typeof(ImportsController).GetCustomAttributes(typeof(AllowAnonymousAttribute), inherit: true)
            .Should().BeEmpty();
    }

    [Fact]
    public async Task The_template_is_an_excel_file()
    {
        imports.TemplateAsync(UserId, Arg.Any<CancellationToken>()).Returns([1, 2, 3]);

        var file = await controller.Template(CancellationToken.None);

        file.FileContents.Should().Equal(1, 2, 3);
        file.FileDownloadName.Should().EndWith(".xlsx");
    }

    [Fact]
    public async Task A_refused_file_is_a_bad_request_that_says_why()
    {
        var problem = new ImportProblem(ImportProblemKind.Header, "2025");
        imports.PreviewAsync(UserId, Arg.Any<Stream>(), Arg.Any<CancellationToken>())
            .Returns(new ImportResult<ImportPreview>(null, problem));

        var answer = await controller.Preview(File, CancellationToken.None);

        answer.Result.Should().BeOfType<BadRequestObjectResult>()
            .Which.Value.Should().BeOfType<ImportProblemDetails>()
            .Which.Problem.Should().Be(problem);
    }

    [Fact]
    public async Task The_choices_come_as_json_with_the_file()
    {
        var category = Guid.CreateVersion7();
        IReadOnlyList<CategoryChoice>? sent = null;
        var saved = new ImportItem(Guid.CreateVersion7(), "Budget.xlsx", [2025], 3, DateTimeOffset.UnixEpoch);
        imports.ImportAsync(
                UserId,
                "Budget.xlsx",
                Arg.Any<Stream>(),
                Arg.Do<IReadOnlyList<CategoryChoice>>(choices => sent = choices),
                Arg.Any<CancellationToken>())
            .Returns(new ImportResult<ImportItem>(saved, null));

        var answer = await controller.Import(
            File,
            $$"""[{"group":"Health","category":"Emergency","categoryId":"{{category}}"},{"group":"Fun","category":"Chess","categoryId":null}]""",
            CancellationToken.None);

        answer.Result.Should().BeOfType<OkObjectResult>().Which.Value.Should().Be(saved);
        sent.Should().Equal(new CategoryChoice("Health", "Emergency", category), new CategoryChoice("Fun", "Chess", null));
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("null")]
    [InlineData("[null]")]
    [InlineData("""[{"group":"Health"}]""")]
    public async Task Broken_choices_save_nothing(string choices)
    {
        var answer = await controller.Import(File, choices, CancellationToken.None);

        answer.Result.Should().BeAssignableTo<ObjectResult>()
            .Which.Value.Should().BeOfType<ValidationProblemDetails>();
        imports.ReceivedCalls().Should().BeEmpty();
    }

    [Fact]
    public async Task Only_ones_own_import_is_removed()
    {
        var mine = Guid.CreateVersion7();
        imports.RemoveAsync(UserId, mine, Arg.Any<CancellationToken>()).Returns(true);

        (await controller.Remove(mine, CancellationToken.None)).Should().BeOfType<NoContentResult>();
        (await controller.Remove(Guid.CreateVersion7(), CancellationToken.None))
            .Should().BeOfType<ObjectResult>().Which.StatusCode.Should().Be(StatusCodes.Status404NotFound);
    }
}
