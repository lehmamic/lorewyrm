using DmTool.Domain.RulePlugins;
using DmTool.Infrastructure.RuleEngine;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using NSubstitute;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class PreferPrereleasesTests
{
    private const string Setting = "RulePlugins:PreferPrereleases";

    [Theory]
    [InlineData("Development", "true", true, false)]
    [InlineData("Development", "false", false, false)]
    [InlineData("Development", null, false, false)]
    [InlineData("Production", "true", false, true)]
    [InlineData("Staging", "true", false, true)]
    [InlineData("Production", null, false, false)]
    public void WorksOnlyInDevelopmentAndWarnsElsewhere(string environment, string? setting, bool prefersPrereleases, bool warns)
    {
        var builder = Host.CreateEmptyApplicationBuilder(new HostApplicationBuilderSettings { EnvironmentName = environment });
        builder.Configuration["ConnectionStrings:dmtool"] = "mongodb://localhost/dmtool";
        builder.Configuration[Setting] = setting;

        builder.AddInfrastructure();

        using var services = builder.Services.BuildServiceProvider();
        Assert.Equal(prefersPrereleases, services.GetRequiredService<PluginUpdatePolicy>().PreferPrereleases);
        Assert.Equal(
            warns, builder.Services.Any(service => service.ImplementationType == typeof(IgnoredPrereleasePreferenceWarning)));
    }

    [Fact]
    public async Task TheWarningNamesTheSettingAndTheEnvironment()
    {
        var environment = Substitute.For<IHostEnvironment>();
        environment.EnvironmentName.Returns("Production");
        using var logs = new RecordingLoggerProvider();
        using var factory = LoggerFactory.Create(logging => logging.AddProvider(logs));

        await new IgnoredPrereleasePreferenceWarning(environment, factory.CreateLogger<IgnoredPrereleasePreferenceWarning>())
            .StartAsync(TestContext.Current.CancellationToken);

        var (level, message) = Assert.Single(logs.Entries);
        Assert.Equal(LogLevel.Warning, level);
        Assert.Contains(Setting, message, StringComparison.Ordinal);
        Assert.Contains("Production", message, StringComparison.Ordinal);
    }
}
