using DmTool.Application.Abstractions.StudioReleases;
using DmTool.Application.RulePlugins.Commands.RemoveSupersededRulePlugins;
using DmTool.Domain.RulePlugins;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class RemoveSupersededRulePluginsTests
{
    private readonly HandlerContext _context = new();
    private readonly IStudioReleaseSource _releases = Substitute.For<IStudioReleaseSource>();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ReadsTheNewestStudioBeforeItRemoves()
    {
        await SeedMigratedAsync();
        _context.PublishedStudios.Has("0.11.0", "1.0");
        Publishes("0.12.0", "1.1");

        await RemoveAsync();

        Assert.Equal(["1.1.0", "1.2.0"], await InstalledAsync());
        Assert.Equal("0.12.0", _context.PublishedStudios.Newest!.Version);
    }

    [Fact]
    public async Task TheLastStudioStillCountsWhenTheReleaseCannotBeRead()
    {
        await SeedMigratedAsync();
        var known = _context.PublishedStudios.Has("0.11.0", "1.1");

        await RemoveAsync();

        Assert.Equal(["1.1.0", "1.2.0"], await InstalledAsync());
        Assert.Equal(known, _context.PublishedStudios.Newest);
    }

    [Fact]
    public async Task ANewStudioWithUnknownApisStopsTheRemoval()
    {
        await SeedMigratedAsync();
        _context.PublishedStudios.Has("0.11.0", "1.1");
        Publishes("0.12.0");

        await RemoveAsync();

        Assert.Equal(["1.0.0", "1.1.0", "1.2.0"], await InstalledAsync());
    }

    [Fact]
    public async Task TheKnownApisOfTheSameStudioAreNotForgotten()
    {
        await SeedMigratedAsync();
        var known = _context.PublishedStudios.Has("0.11.0", "1.1");
        Publishes("0.11.0");

        await RemoveAsync();

        Assert.Equal(["1.1.0", "1.2.0"], await InstalledAsync());
        Assert.Equal(known, _context.PublishedStudios.Newest);
    }

    private void Publishes(string version, params string[] apis) =>
        _releases.FindNewestAsync(Token).Returns(new PublishedStudio(version, [.. apis.Select(ApiVersion.From)]));

    private async Task SeedMigratedAsync()
    {
        _context.RulePlugins.Seed(Plugin("1.0.0", api: "1.0"));
        _context.RulePlugins.Seed(Plugin("1.1.0", api: "1.1"));
        await _context.MigrationRuns.EnsureForInstallAsync(_context.RulePlugins.Seed(Plugin("1.2.0", api: "1.2")), Token);
        _context.MigrationRunRepository.FinishAll();
    }

    private async Task RemoveAsync() =>
        await new RemoveSupersededRulePluginsCommandHandler(
                _releases, _context.PublishedStudios, _context.SupersededRulePlugins, _context.WriteLock)
            .Handle(new RemoveSupersededRulePluginsCommand(), Token);

    private async Task<IEnumerable<string>> InstalledAsync() =>
        (await _context.RulePlugins.ListAsync(Token)).Select(plugin => plugin.Manifest.Version.Value);
}
