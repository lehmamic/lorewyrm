using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Queries.GetPluginHost;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class GetPluginHostTests
{
    private readonly HandlerContext _context = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(true, true, false, true)]
    [InlineData(true, false, true, true)]
    [InlineData(true, false, false, false)]
    [InlineData(false, false, false, false)]
    public async Task OnlyAdministratorsAndPackagePublishersSeeThePacks(
        bool isAuthenticated, bool isAdministrator, bool isPackagePublisher, bool seesPacks)
    {
        _context.CurrentUser.IsAuthenticated.Returns(isAuthenticated);
        _context.CurrentUser.IsAdministrator.Returns(isAdministrator);
        _context.CurrentUser.IsPackagePublisher.Returns(isPackagePublisher);
        await _context.ContentPacks.SaveAsync(
            new ContentPack(
                ContentPackId.From("marsh-book"), RuleSystemCatalog.DnD2024, "1.2.0", "en", ["en"],
                [
                    new ContentSource(
                        "marsh", SourceKind.Book,
                        new LocalizedText(new Dictionary<string, string> { ["en"] = "Marsh Book" }), "x", null),
                ], "hash", 1, WorldFactory.CreatedAt),
            Token);

        var host = await GetAsync();

        Assert.Equal(seesPacks ? [new PluginHostPackResponse("marsh-book", "dnd-2024", "1.2.0")] : null, host.Packs);
    }

    [Fact]
    public async Task ListsTheInstalledPluginsInVersionOrder()
    {
        _context.Has(Plugin("1.10.0", api: "1.4"));
        _context.Has(Plugin("1.2.0"));

        var host = await GetAsync();

        Assert.Equal(
            [new PluginHostPluginResponse("dnd-2024", "1.2.0", "1.0"), new PluginHostPluginResponse("dnd-2024", "1.10.0", "1.4")],
            host.Plugins);
        Assert.Equal(HostApiVersions.Supported.Select(version => version.Value), host.ApiVersions);
    }

    private async Task<PluginHostResponse> GetAsync() =>
        await new GetPluginHostQueryHandler(_context.RulePlugins, _context.ContentPacks, _context.Policy)
            .Handle(new GetPluginHostQuery(), Token);
}
