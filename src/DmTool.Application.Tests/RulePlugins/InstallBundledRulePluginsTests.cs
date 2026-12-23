using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.RulePlugins.Commands.InstallBundledRulePlugins;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class InstallBundledRulePluginsTests
{
    private readonly HandlerContext _context = new();

    [Fact]
    public async Task InstallsEveryValidBundleWithoutASignedInUser()
    {
        _context.CurrentUser.IsAuthenticated.Returns(false);
        var bundles = Substitute.For<IRulePluginBundleSource>();
        bundles.ListAsync(TestContext.Current.CancellationToken).Returns(
        [
            new RulePluginBundle("broken", "not json", Script, Pack),
            new RulePluginBundle("dnd-2024", Manifest(), Script, Pack),
        ]);

        var response = await new InstallBundledRulePluginsCommandHandler(
                bundles, _context.RulePluginInstaller, NullLogger<InstallBundledRulePluginsCommandHandler>.Instance)
            .Handle(new InstallBundledRulePluginsCommand(), TestContext.Current.CancellationToken);

        Assert.Equal(2, response.Bundles);
        var installed = Assert.Single(await _context.RulePlugins.ListAsync(TestContext.Current.CancellationToken));
        Assert.Equal("dnd-2024@1.0.0", installed.Id.Value);
    }

    [Fact]
    public async Task DoesNotBringBackABundledVersionThatWasReplaced()
    {
        var token = TestContext.Current.CancellationToken;
        var bundles = Substitute.For<IRulePluginBundleSource>();
        bundles.ListAsync(token).Returns([new RulePluginBundle("dnd-2024", Manifest(), Script, Pack)]);
        var handler = new InstallBundledRulePluginsCommandHandler(
            bundles, _context.RulePluginInstaller, NullLogger<InstallBundledRulePluginsCommandHandler>.Instance);
        await handler.Handle(new InstallBundledRulePluginsCommand(), token);
        await _context.RulePluginInstaller.InstallAsync(Install("1.1.0"), token);

        await handler.Handle(new InstallBundledRulePluginsCommand(), token);

        Assert.Equal("dnd-2024@1.1.0", Assert.Single(await _context.RulePlugins.ListAsync(token)).Id.Value);
    }
}
