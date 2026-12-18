using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;
using PupBudgetPlanner.Api.Controllers;
using PupBudgetPlanner.Application.Taxes;
using PupBudgetPlanner.Domain.Taxes;

namespace PupBudgetPlanner.Api.Tests.Controllers;

public sealed class TaxesControllerTests
{
    private static readonly Guid Person = Guid.CreateVersion7();
    private static readonly Guid TaxId = Guid.CreateVersion7();
    private static readonly DateOnly Quarter = new(2026, 10, 1);

    private static readonly TaxSettingsItem Settings = new([], [], [], null, null, [], null);

    private static readonly SaveTaxRequest Request = new("Single tax", TaxKind.Percent, 5, TaxPaid.Quarter);

    private readonly ITaxService taxes = Substitute.For<ITaxService>();
    private readonly TaxesController controller;

    public TaxesControllerTests()
    {
        var services = new ServiceCollection().AddProblemDetails();
        services.AddMvcCore();
        controller = new TaxesController(taxes)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    RequestServices = services.BuildServiceProvider(),
                    User = new ClaimsPrincipal(new ClaimsIdentity(
                        [new Claim(ClaimTypes.NameIdentifier, Person.ToString())], "Test")),
                },
            },
        };
    }

    private static int? StatusOf(ActionResult<TaxSettingsItem> result) =>
        (result.Result as ObjectResult)?.StatusCode;

    [Fact]
    public async Task The_settings_are_the_signed_in_persons()
    {
        taxes.SettingsAsync(Person, Arg.Any<CancellationToken>()).Returns(Settings);

        var result = await controller.Get(CancellationToken.None);

        result.Result.Should().BeOfType<OkObjectResult>().Which.Value.Should().Be(Settings);
    }

    [Fact]
    public async Task A_change_done_answers_the_settings_as_they_are_now()
    {
        taxes.AddAsync(Person, Request, Arg.Any<CancellationToken>()).Returns(new TaxResult(TaxOutcome.Done, Settings));

        var result = await controller.Add(Request, CancellationToken.None);

        result.Result.Should().BeOfType<OkObjectResult>().Which.Value.Should().Be(Settings);
    }

    [Fact]
    public async Task The_preset_on_top_of_taxes_is_a_conflict()
    {
        taxes.UsePresetAsync(Person, Arg.Any<CancellationToken>()).Returns(new TaxResult(TaxOutcome.HasTaxes));

        StatusOf(await controller.UsePreset(CancellationToken.None)).Should().Be(StatusCodes.Status409Conflict);
    }

    [Fact]
    public async Task Closing_a_quarter_that_is_not_open_is_a_conflict()
    {
        taxes.CloseQuarterAsync(Person, Quarter, Arg.Any<CancellationToken>()).Returns(new TaxResult(TaxOutcome.NotOpen));

        StatusOf(await controller.CloseQuarter(Quarter, CancellationToken.None))
            .Should().Be(StatusCodes.Status409Conflict);
    }

    [Fact]
    public async Task Someone_elses_tax_is_not_found()
    {
        taxes.UpdateAsync(Person, TaxId, Request, Arg.Any<CancellationToken>()).Returns(new TaxResult(TaxOutcome.NotFound));
        taxes.DeleteAsync(Person, TaxId, Arg.Any<CancellationToken>()).Returns(new TaxResult(TaxOutcome.NotFound));

        StatusOf(await controller.Update(TaxId, Request, CancellationToken.None))
            .Should().Be(StatusCodes.Status404NotFound);
        StatusOf(await controller.Delete(TaxId, CancellationToken.None)).Should().Be(StatusCodes.Status404NotFound);
    }
}
