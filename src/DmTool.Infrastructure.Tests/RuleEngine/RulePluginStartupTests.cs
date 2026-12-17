using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.RuleEngine;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using NSubstitute.ExceptionExtensions;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class RulePluginStartupTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ABrokenPluginDoesNotStopTheWarmUpOfTheNextOne()
    {
        var engine = Substitute.For<IRuleEngine>();
        var broken = new RulePluginScript("broken", "1.0.0", "1.0", "");
        var healthy = new RulePluginScript("healthy", "1.0.0", "1.0", "");
        engine.WarmUpAsync(Arg.Is<IEnumerable<RulePluginScript>>(plugins => plugins.Contains(broken)), Arg.Any<CancellationToken>())
            .ThrowsAsync(new RuleEngineException(RuleEngineFailure.ScriptError, "broken", "warmUp", "boom"));
        var startup = new RulePluginStartup(
            Substitute.For<IServiceScopeFactory>(),
            Substitute.For<IRulePluginBundleSource>(),
            engine,
            NullLogger<RulePluginStartup>.Instance);

        var warmedUp = await startup.WarmUpAsync([broken, healthy], Token);

        Assert.Equal(1, warmedUp);
        await engine.Received(1).WarmUpAsync(
            Arg.Is<IEnumerable<RulePluginScript>>(plugins => plugins.Single() == healthy), Arg.Any<CancellationToken>());
    }
}
