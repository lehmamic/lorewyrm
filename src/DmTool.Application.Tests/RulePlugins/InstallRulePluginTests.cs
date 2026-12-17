using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class InstallRulePluginTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task InstallsAValidPlugin()
    {
        var response = await Handler().Handle(Install(), Token);

        Assert.True(response.Installed);
        Assert.Equal("dnd-2024@1.0.0", response.Plugin.Id);
        Assert.Equal("dnd-2024", response.Plugin.SystemId);
        Assert.Equal("1.0", response.Plugin.Api);
        Assert.Equal(["en", "de"], response.Plugin.Languages);
        Assert.Equal(Script, response.Plugin.Script);
        Assert.Equal(_context.Clock.GetCurrentInstant(), response.Plugin.InstalledAt);
        Assert.Equal(1, _context.RulePlugins.AddCount);
    }

    [Fact]
    public async Task InstallingTheSameContentTwiceIsANoOp()
    {
        await Handler().Handle(Install(), Token);

        var again = await Handler().Handle(Install(), Token);

        Assert.False(again.Installed);
        Assert.Equal(1, _context.RulePlugins.AddCount);
    }

    [Fact]
    public async Task RejectsOtherContentUnderAnInstalledVersion()
    {
        await Handler().Handle(Install(), Token);

        var exception = await Assert.ThrowsAsync<DomainException>(async () =>
            await Handler().Handle(Install(script: Script + " "), Token));

        Assert.Contains("already installed with other content", exception.Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("1.1", "host API 1.1 is not supported")]
    [InlineData("2.0", "host API 2.0 is not supported")]
    public async Task RejectsAnUnsupportedHostApi(string api, string message)
    {
        var exception = await Assert.ThrowsAsync<DomainException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(Manifest(api: api), Script, Pack), Token));

        Assert.Contains(message, exception.Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("""{"id":"dnd-2024"}""", "manifest")]
    [InlineData("not json", "no valid JSON")]
    public async Task RejectsAnInvalidManifest(string manifest, string message)
    {
        var exception = await Assert.ThrowsAsync<DomainException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(manifest, Script, Pack), Token));

        Assert.Contains(message, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAManifestWithoutGerman() =>
        await Assert.ThrowsAsync<DomainException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(Manifest(languages: """["en"]"""), Script, Pack), Token));

    [Fact]
    public async Task RejectsAnUnknownCoreFieldInTheManifest()
    {
        var manifest = Manifest().Replace("\"license\"", "\"extra\":1,\"license\"", StringComparison.Ordinal);

        await Assert.ThrowsAsync<DomainException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(manifest, Script, Pack), Token));
    }

    [Fact]
    public async Task RejectsASystemOutsideTheCatalog()
    {
        var exception = await Assert.ThrowsAsync<DomainException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(Manifest(id: "v2-demo"), Script, Pack), Token));

        Assert.Contains("not in the catalog", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsEntriesOfAnotherSystem()
    {
        var pack = Pack.Replace("dnd-2024:class", "mausritter:class", StringComparison.Ordinal);

        var exception = await Assert.ThrowsAsync<DomainException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("must start with dnd-2024:", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsDuplicateEntries()
    {
        var entry = """{"id":"dnd-2024:class:fighter","type":"class","name":{"en":"Fighter"}}""";

        var exception = await Assert.ThrowsAsync<DomainException>(async () =>
            await Handler().Handle(Install(pack: $$"""{"entries":[{{entry}},{{entry}}]}"""), Token));

        Assert.Contains("duplicate entry ids", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAChoiceExpressedAsText()
    {
        const string pack =
            """{"entries":[{"id":"dnd-2024:background:acolyte","type":"background","name":{"en":"Acolyte"},"choices":["pick two skills"]}]}""";

        var exception = await Assert.ThrowsAsync<DomainException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("pack /entries/0/choices/0", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAnEmptyScript() =>
        await Assert.ThrowsAsync<DomainException>(async () => await Handler().Handle(Install(script: " "), Token));

    private InstallRulePluginCommandHandler Handler() => new(_context.RulePlugins, _context.Clock);
}
