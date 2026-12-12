using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;
using PupBudgetPlanner.Api.Controllers;
using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Domain.Budgets;

namespace PupBudgetPlanner.Api.Tests.Controllers;

public sealed class FamilyBudgetControllerTests
{
    private static readonly Guid Person = Guid.CreateVersion7();
    private static readonly Guid Groceries = Guid.CreateVersion7();
    private static readonly DateOnly December = new(2026, 12, 1);

    /// <summary>9 December 2026 in Kyiv.</summary>
    private sealed class EarlyDecember : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => new(2026, 12, 9, 10, 0, 0, TimeSpan.Zero);
    }

    private readonly IFamilyBudgetService budgets = Substitute.For<IFamilyBudgetService>();
    private readonly FamilyBudgetController controller;

    public FamilyBudgetControllerTests()
    {
        var services = new ServiceCollection().AddProblemDetails();
        services.AddMvcCore();
        controller = new FamilyBudgetController(budgets, new BudgetMonthQueryValidator(new EarlyDecember()))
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

    [Fact]
    public async Task The_month_asked_for_is_the_family_of_the_signed_in_person()
    {
        var month = FamilyBudgetBuilder.NoFamily(December, "UAH");
        budgets.MonthAsync(Person, December, Arg.Any<CancellationToken>()).Returns(month);

        var result = await controller.Month("2026-12", CancellationToken.None);

        result.Result.Should().BeOfType<OkObjectResult>().Which.Value.Should().Be(month);
    }

    [Fact]
    public async Task A_month_after_next_is_a_mistake_in_the_month()
    {
        var result = await controller.Month("2027-02", CancellationToken.None);

        result.Result.Should().BeAssignableTo<ObjectResult>().Which.Value.Should().BeOfType<ValidationProblemDetails>()
            .Which.Errors.Should().ContainKey("month");
        await budgets.DidNotReceive().MonthAsync(Arg.Any<Guid>(), Arg.Any<DateOnly>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Anyone_in_the_family_changes_a_category_by_their_own_copy()
    {
        budgets.SetCategoryAsync(Person, December, Groceries, 14_000, null, Arg.Any<CancellationToken>())
            .Returns(BudgetResult.Done);

        (await controller.SetCategory(Groceries, new SetBudgetRequest("2026-12", 14_000), CancellationToken.None))
            .Should().BeOfType<NoContentResult>();
    }

    [Fact]
    public async Task Someone_not_in_a_family_has_no_familys_budget_to_change()
    {
        budgets.SetTotalAsync(Person, December, 60_000,
            Arg.Is<string?>(currency => currency == null), Arg.Any<CancellationToken>())
            .Returns(new BudgetResult(BudgetOutcome.NoFamily));

        var result = await controller.SetTotal(new SetBudgetRequest("2026-12", 60_000), CancellationToken.None);

        result.Should().BeOfType<ObjectResult>().Which.StatusCode.Should().Be(StatusCodes.Status404NotFound);
    }

    [Fact]
    public async Task A_group_budget_that_doesnt_fit_says_what_goes_over()
    {
        var group = Guid.CreateVersion7();
        budgets.SetGroupAsync(Person, December, group, 9_000,
            Arg.Is<string?>(currency => currency == null), Arg.Any<CancellationToken>())
            .Returns(new BudgetResult(BudgetOutcome.Overflow, new BudgetOverflow(group, 14_000, 9_000)));

        var result = await controller.SetGroup(group, new SetBudgetRequest("2026-12", 9_000), CancellationToken.None);

        result.Should().BeAssignableTo<ObjectResult>().Which.Value.Should().BeOfType<ValidationProblemDetails>()
            .Which.Errors["amount"].Should().Equal(
                "Its categories add up to 14,000, 5,000 more than the group's 9,000.");
    }

    [Fact]
    public async Task Starting_a_month_someone_else_planned_first_is_a_conflict()
    {
        budgets.StartAsync(Person, December, true, null, null, Arg.Any<CancellationToken>())
            .Returns(new BudgetResult(BudgetOutcome.AlreadyPlanned));

        var result = await controller.Start(new StartMonthRequest("2026-12", true), CancellationToken.None);

        result.Should().BeOfType<ObjectResult>().Which.StatusCode.Should().Be(StatusCodes.Status409Conflict);
    }

    [Fact]
    public async Task Starting_the_familys_month_empty_takes_what_the_family_expects_to_earn()
    {
        budgets.StartAsync(Person, December, false, 90_000, null, Arg.Any<CancellationToken>())
            .Returns(BudgetResult.Done);

        var result = await controller.Start(new StartMonthRequest("2026-12", false, 90_000), CancellationToken.None);

        result.Should().BeOfType<NoContentResult>();
    }

    [Fact]
    public async Task Copying_a_family_month_without_a_budget_says_it_is_needed()
    {
        budgets.StartAsync(Person, December, true, null, null, Arg.Any<CancellationToken>())
            .Returns(new BudgetResult(BudgetOutcome.BudgetRequired));

        var result = await controller.Start(new StartMonthRequest("2026-12", true), CancellationToken.None);

        result.Should().BeAssignableTo<ObjectResult>().Which.StatusCode.Should().Be(StatusCodes.Status400BadRequest);
    }

    [Fact]
    public async Task Deleting_the_familys_month_deletes_the_plan_of_the_signed_in_persons_family()
    {
        budgets.DeleteAsync(Person, December, Arg.Any<CancellationToken>()).Returns(BudgetResult.Done);

        var result = await controller.Delete("2026-12", CancellationToken.None);

        result.Should().BeOfType<NoContentResult>();
    }

    [Fact]
    public async Task Someone_not_in_a_family_cant_delete_a_family_plan()
    {
        budgets.DeleteAsync(Person, December, Arg.Any<CancellationToken>())
            .Returns(new BudgetResult(BudgetOutcome.NoFamily));

        var result = await controller.Delete("2026-12", CancellationToken.None);

        result.Should().BeAssignableTo<ObjectResult>().Which.StatusCode.Should().Be(StatusCodes.Status404NotFound);
    }

    [Fact]
    public async Task Deleting_a_family_month_not_planned_is_not_found()
    {
        budgets.DeleteAsync(Person, December, Arg.Any<CancellationToken>())
            .Returns(new BudgetResult(BudgetOutcome.NotPlanned));

        var result = await controller.Delete("2026-12", CancellationToken.None);

        result.Should().BeAssignableTo<ObjectResult>().Which.StatusCode.Should().Be(StatusCodes.Status404NotFound);
    }

    [Fact]
    public async Task Deleting_the_familys_month_needs_a_month()
    {
        var result = await controller.Delete("2026-13", CancellationToken.None);

        result.Should().BeAssignableTo<ObjectResult>().Which.Value.Should().BeOfType<ValidationProblemDetails>()
            .Which.Errors.Should().ContainKey("month");
        await budgets.DidNotReceive().DeleteAsync(Arg.Any<Guid>(), Arg.Any<DateOnly>(), Arg.Any<CancellationToken>());
    }
}
