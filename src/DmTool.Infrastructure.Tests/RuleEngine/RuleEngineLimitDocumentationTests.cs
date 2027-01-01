using DmTool.Infrastructure.RuleEngine;
using DmTool.Testing;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class RuleEngineLimitDocumentationTests
{
    [Fact]
    public async Task ThePluginAuthorsReadTheLimitsTheServerHas()
    {
        var options = new RuleEngineOptions();
        var readme = await File.ReadAllTextAsync(
            Path.Combine(Repository.Root, "src", "packages", "plugin-api", "README.md"),
            TestContext.Current.CancellationToken);

        Assert.True(
            readme.Contains($"hard limit is {options.MemoryLimitBytes / (1024 * 1024)} MB", StringComparison.Ordinal)
            && readme.Contains($"stopped after {options.Timeout.TotalSeconds} second", StringComparison.Ordinal),
            "Name the limits of RuleEngineOptions under \"Limits of a call\" in src/packages/plugin-api/README.md.");
    }
}
