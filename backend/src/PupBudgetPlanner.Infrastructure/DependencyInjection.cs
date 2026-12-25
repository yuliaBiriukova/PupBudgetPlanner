using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using PupBudgetPlanner.Application.Access;
using PupBudgetPlanner.Application.Accounts;
using PupBudgetPlanner.Application.Auth;
using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Application.Categories;
using PupBudgetPlanner.Application.Cleanup;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Application.Families;
using PupBudgetPlanner.Application.SpreadsheetImports;
using PupBudgetPlanner.Application.Jars;
using PupBudgetPlanner.Application.Reminders;
using PupBudgetPlanner.Application.Reports;
using PupBudgetPlanner.Application.Settings;
using PupBudgetPlanner.Application.Taxes;
using PupBudgetPlanner.Application.Transactions;
using PupBudgetPlanner.Infrastructure.Access;
using PupBudgetPlanner.Infrastructure.Taxes;
using PupBudgetPlanner.Infrastructure.Accounts;
using PupBudgetPlanner.Infrastructure.Budgets;
using PupBudgetPlanner.Infrastructure.Categories;
using PupBudgetPlanner.Infrastructure.Cleanup;
using PupBudgetPlanner.Infrastructure.ExchangeRates;
using PupBudgetPlanner.Infrastructure.Families;
using PupBudgetPlanner.Infrastructure.Identity;
using PupBudgetPlanner.Infrastructure.SpreadsheetImports;
using PupBudgetPlanner.Infrastructure.Jars;
using PupBudgetPlanner.Infrastructure.Persistence;
using PupBudgetPlanner.Infrastructure.Reminders;
using PupBudgetPlanner.Infrastructure.Reports;
using PupBudgetPlanner.Infrastructure.Transactions;

namespace PupBudgetPlanner.Infrastructure;

public static class DependencyInjection
{
    public const string ConnectionStringName = "Database";

    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString(ConnectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"Connection string '{ConnectionStringName}' is not configured. Locally set it with " +
                $"'dotnet user-secrets set \"ConnectionStrings:{ConnectionStringName}\" \"<connection string>\"'; " +
                $"in production set the 'ConnectionStrings__{ConnectionStringName}' environment variable.");
        }

        services.AddDbContext<AppDbContext>(options => AppDbContext.Configure(options, connectionString));

        services
            .AddDataProtection()
            .SetApplicationName("PupBudgetPlanner")
            .PersistKeysToDbContext<AppDbContext>();

        services.AddIdentityStores();
        services.AddAccess(configuration);
        services.AddExchangeRates(configuration);
        services.AddScoped<IAccountService, AccountService>();
        services.AddScoped<ICategoryService, CategoryService>();
        services.AddScoped<ITransactionService, TransactionService>();
        services.AddScoped<IReportService, ReportService>();
        services.AddSingleton<IWorkbookReader, WorkbookReader>();
        services.AddScoped<ISpreadsheetImportService, SpreadsheetImportService>();
        services.AddScoped<IBudgetService, BudgetService>();
        services.AddScoped<IFamilyBudgetService, FamilyBudgetService>();
        services.AddScoped<IJarService, JarService>();
        services.AddScoped<TaxBook>();
        services.AddScoped<ITaxService, TaxService>();
        services.AddReminders(configuration);

        return services;
    }

    /// <summary>
    /// Identity's users, password rules and lockout, stored with EF Core. The cookie and the authentication
    /// schemes are HTTP settings and live in the API.
    /// </summary>
    private static void AddIdentityStores(this IServiceCollection services)
    {
        services
            .AddIdentityCore<AppUser>(options =>
            {
                options.User.RequireUniqueEmail = true;

                // Length is the rule (NIST SP 800-63B); the validators give the friendly messages
                options.Password.RequiredLength = AuthLimits.PasswordMinLength;
                options.Password.RequiredUniqueChars = 1;
                options.Password.RequireDigit = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;

                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddSignInManager()
            .AddEntityFrameworkStores<AppDbContext>();

        services.AddScoped<IAccountCreator, AccountCreator>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ISettingsService, SettingsService>();
        services.AddScoped<IAccountDeletionService, AccountDeletionService>();
    }

    /// <summary>Invite-only sign-up, invite links and the admin's People page (F-028).</summary>
    private static void AddAccess(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<AccessOptions>(configuration.GetSection(AccessOptions.SectionName));
        services.TryAddSingleton(TimeProvider.System);
        services.AddScoped<IInvitationService, InvitationService>();
        services.AddScoped<IPeopleService, PeopleService>();
        services.AddScoped<IFamilyService, FamilyService>();
        services.AddScoped<IFamilyPrivacyService, FamilyPrivacyService>();

        // The morning clean-up of outdated data (I-006, ADR 0033)
        services.Configure<CleanupOptions>(configuration.GetSection(CleanupOptions.SectionName));
        services.AddScoped<ICleanupService, CleanupService>();
    }

    /// <summary>The NBU's rates, fetched on demand and kept in the database (F-017).</summary>
    private static void AddExchangeRates(this IServiceCollection services, IConfiguration configuration)
    {
        var nbu = configuration.GetSection(NbuOptions.SectionName).Get<NbuOptions>() ?? new NbuOptions();
        services.AddHttpClient<INbuClient, NbuClient>(http =>
        {
            http.BaseAddress = nbu.BaseAddress;
            http.Timeout = nbu.Timeout;
        });
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<NbuGate>();
        services.AddScoped<IExchangeRateStore, ExchangeRateStore>();
        services.AddScoped<IExchangeRateService, ExchangeRateService>();
    }

    /// <summary>The budget reminder on the 1st as a web push (F-033, ADR 0037).</summary>
    private static void AddReminders(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<PushOptions>(configuration.GetSection(PushOptions.SectionName));
        services.TryAddSingleton(TimeProvider.System);
        services.AddHttpClient<IWebPushSender, WebPushSender>(http => http.Timeout = TimeSpan.FromSeconds(15));
        services.AddScoped<IPushSubscriptionService, PushSubscriptionService>();
        services.AddScoped<IBudgetReminderService, BudgetReminderService>();
    }

    /// <summary>Applies pending EF Core migrations (one API instance, so start-up is a safe place).</summary>
    public static async Task MigrateDatabaseAsync(this IServiceProvider services, CancellationToken cancellationToken)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        await dbContext.Database.MigrateAsync(cancellationToken);
    }
}
