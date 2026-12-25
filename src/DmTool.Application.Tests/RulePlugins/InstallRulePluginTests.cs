using DmTool.Application.Authorization;
using DmTool.Application.Packages;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.RulePlugins;
using Microsoft.Extensions.Logging;
using NodaTime;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class InstallRulePluginTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    public InstallRulePluginTests() => _context.CurrentUser.IsPackagePublisher.Returns(true);

    [Fact]
    public async Task RefusesAnyoneWithoutAnUploadRole()
    {
        _context.CurrentUser.IsPackagePublisher.Returns(false);

        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Handler().Handle(Install(), Token));

        Assert.Equal(0, _context.RulePlugins.AddCount);
    }

    [Fact]
    public async Task InstallsAValidPlugin()
    {
        var response = await Handler().Handle(Install(), Token);

        Assert.True(response.Installed);
        Assert.Equal("dnd-2024@1.0.0", response.Plugin!.Id);
        Assert.Equal("dnd-2024", response.Plugin!.SystemId);
        Assert.Equal("1.0", response.Plugin!.Api);
        Assert.Equal(["en", "de"], response.Plugin!.Languages);
        Assert.Equal(Script, response.Plugin!.Script);
        Assert.Equal(_context.Clock.GetCurrentInstant(), response.Plugin!.InstalledAt);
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

        var exception = await Assert.ThrowsAsync<PackageConflictException>(async () =>
            await Handler().Handle(Install(script: Script + " "), Token));

        Assert.Contains("already installed with other content", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ReplacesADevelopmentVersionWithOtherContent()
    {
        var manifest = Manifest("1.1.0-dev.1");
        await Handler().Handle(new InstallRulePluginCommand(manifest, Script, Pack), Token);
        _context.Clock.Advance(Duration.FromMinutes(1));

        var response = await Handler().Handle(new InstallRulePluginCommand(manifest, Script + " ", Pack), Token);
        var again = await Handler().Handle(new InstallRulePluginCommand(manifest, Script + " ", Pack), Token);

        Assert.Equal((true, false), (response.Installed, again.Installed));
        var installed = Assert.Single(await _context.RulePlugins.ListAsync(Token));
        Assert.Equal((Script + " ", _context.Clock.GetCurrentInstant()), (installed.Script, installed.InstalledAt));
    }

    [Theory]
    [InlineData("1.1.0-beta.1")]
    [InlineData("1.1.0-rc.1")]
    [InlineData("1.1.0-development")]
    public async Task RejectsOtherContentUnderAnyOtherPrerelease(string version)
    {
        await Handler().Handle(new InstallRulePluginCommand(Manifest(version), Script, Pack), Token);

        await Assert.ThrowsAsync<PackageConflictException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(Manifest(version), Script + " ", Pack), Token));
    }

    [Theory]
    [InlineData("1.23", "host API 1.23 is not supported")]
    [InlineData("2.0", "host API 2.0 is not supported")]
    public async Task RejectsAnUnsupportedHostApi(string api, string message)
    {
        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(Manifest(api: api), Script, Pack), Token));

        Assert.Contains(message, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ReportsVersionNumbersThatAreTooLargeTogether()
    {
        var manifest = Manifest(version: "1.0.20261223120000", api: "1.99999999999");

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(manifest, Script, Pack), Token));

        Assert.Contains("'1.99999999999' is not a host API version", exception.Message, StringComparison.Ordinal);
        Assert.Contains("'1.0.20261223120000' is not a semantic version", exception.Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("""{"id":"dnd-2024"}""", "manifest")]
    [InlineData("not json", "no valid JSON")]
    public async Task RejectsAnInvalidManifest(string manifest, string message)
    {
        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(manifest, Script, Pack), Token));

        Assert.Contains(message, exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAManifestWithoutGerman() =>
        await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(Manifest(languages: """["en"]"""), Script, Pack), Token));

    [Fact]
    public async Task RejectsAnUnknownCoreFieldInTheManifest()
    {
        var manifest = Manifest().Replace("\"license\"", "\"extra\":1,\"license\"", StringComparison.Ordinal);

        await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(new InstallRulePluginCommand(manifest, Script, Pack), Token));
    }

    [Fact]
    public async Task InstallsASystemOutsideTheCatalog()
    {
        var pack = Pack.Replace("dnd-2024:", "chess:", StringComparison.Ordinal);

        var response = await Handler().Handle(new InstallRulePluginCommand(Manifest(id: "chess"), Script, pack), Token);

        Assert.True(response.Installed);
        Assert.Equal("chess", response.Plugin!.SystemId);
    }

    [Fact]
    public async Task RejectsEntriesOfAnotherSystem()
    {
        var pack = Pack.Replace("dnd-2024:class", "mausritter:class", StringComparison.Ordinal);

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("must start with dnd-2024:", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsDuplicateEntries()
    {
        var entry = """{"id":"dnd-2024:class:fighter","type":"class","name":{"en":"Fighter"}}""";

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: $$"""{"entries":[{{entry}},{{entry}}]}"""), Token));

        Assert.Contains("duplicate entry ids", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAChoiceExpressedAsText()
    {
        const string pack =
            """{"entries":[{"id":"dnd-2024:background:acolyte","type":"background","name":{"en":"Acolyte"},"choices":["pick two skills"]}]}""";

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("pack /entries/0/choices/0", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task InstallsAPluginWithFacetsAndRejectsOneThatIsDeclaredTwice()
    {
        var level = Facet("spell", "level", "Level");
        var twice = FacetPack(level, Facet("item", "level", "Level"), level);

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: twice), Token));
        var response = await Handler().Handle(Install(pack: FacetPack(level, Facet("item", "level", "Level"))), Token);

        Assert.Equal("facet 'spell.level' is declared twice", Assert.Single(exception.Problems));
        Assert.True(response.Installed);
    }

    [Fact]
    public async Task RejectsARuleOptionAndAnAdditionKindThatAreDeclaredTwice()
    {
        const string option = """{"id":"rare","label":{"en":"Rare"},"description":{"en":"Rare"},"default":false}""";
        const string kind = """{"id":"tongue","label":{"en":"Tongue"},"from":{"types":["tongue"]}}""";
        static string Declaring(string options, string kinds) =>
            $$"""{"entries":[],"ruleOptions":[{{options}}],"additionKinds":[{{kinds}}]}""";

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: Declaring($"{option},{option}", $"{kind},{kind}"), api: "1.21"), Token));
        var response = await Handler().Handle(Install(pack: Declaring(option, kind), api: "1.21"), Token);

        Assert.Equal(
            ["rule option 'rare' is declared twice", "addition kind 'tongue' is declared twice"],
            exception.Problems);
        Assert.True(response.Installed);
    }

    [Fact]
    public async Task RejectsAPreviewOfAnUnknownSheetSectionAndDuplicateTextFields()
    {
        const string pack =
            """{"entries":[],"workflows":[{"id":"create","label":{"en":"Create"},"preview":["gone"],"steps":[{"id":"details","label":{"en":"Details"},"kind":"text","fields":[{"id":"story","label":{"en":"Story"}},{"id":"story","label":{"en":"Story"}}]}]}]}""";

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("previews the unknown sheet section 'gone'", exception.Message, StringComparison.Ordinal);
        Assert.Contains("field of step 'details' of workflow 'create' 'story' is declared twice", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAThemeWithoutEnoughContrast()
    {
        const string pack =
            """{"entries":[],"theme":{"tokens":{"accent":{"dark":"#e5484d","light":"#b3261e"},"accent-text":{"dark":"#ff9592","light":"#a31f18"}}}}""";

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("theme dark: accent-contrast on accent is 3.91, needs 4.5", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAThemeWithAnUnreadableHeader()
    {
        const string pack =
            """{"entries":[],"theme":{"tokens":{"header":{"dark":"#7f1d1d","light":"#7f1d1d"},"header-text":{"dark":"#ef4444","light":"#dc2626"}}}}""";

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("theme dark: header-text on header is 2.66, needs 4.5", exception.Message, StringComparison.Ordinal);
        Assert.Contains("theme light: header-text on header is 2.07, needs 4.5", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task InstallsAPluginWithIconsByNameAndPath()
    {
        var pack = ConditionPack("""{"name":"skull"}""", """{"path":"M12 2a2 2 0 012 2"}""");

        var exception = await Record.ExceptionAsync(async () => await Handler().Handle(Install(pack: pack), Token));

        Assert.Null(exception);
    }

    [Fact]
    public async Task RejectsAnIconWithInvalidPathData()
    {
        var pack = ConditionPack("""{"name":"skull"}""", """{"path":"M4 4l16"}""");

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Equal(
            "field 'conditions' of sheet section 'main' has an icon for 'x:condition:b' that is no valid SVG path data",
            Assert.Single(exception.Problems));
    }

    [Theory]
    [InlineData("""{"name":"dragon"}""")]
    [InlineData("""{}""")]
    [InlineData("""{"name":"skull","path":"M4 4h16"}""")]
    [InlineData("""{"path":"M4 4 url(#a)"}""")]
    [InlineData("TooLong")]
    public async Task RejectsAnIconThatBreaksTheSchema(string icon)
    {
        var pack = ConditionPack(
            """{"name":"skull"}""",
            icon == "TooLong" ? $$"""{"path":"M{{new string('1', 2000)}} 1"}""" : icon);

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains(exception.Problems, problem => problem.Contains("x:condition:b", StringComparison.Ordinal));
    }

    private static string ConditionPack(string first, string second) =>
        $$$"""{"entries":[],"sheet":{"sections":[{"id":"main","label":{"en":"Main"},"fields":[{"id":"conditions","widget":"conditions","bind":"conditions","icons":{"x:condition:a":{{{first}}},"x:condition:b":{{{second}}}}}]}]}}""";

    [Fact]
    public async Task RejectsASheetSectionOnAnUnknownTab()
    {
        const string pack =
            """{"entries":[],"sheet":{"sections":[{"id":"main","label":{"en":"Main"},"tab":"lost","fields":[{"id":"str","widget":"stat","bind":"values.str"}]}]}}""";

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("sheet section 'main' is on the unknown tab 'lost'", exception.Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("""{"core":["gone"]}""", "sheet header places the unknown section 'gone'")]
    [InlineData("""{"core":["main","main"]}""", "sheet section 'main' is placed twice in the sheet header")]
    [InlineData("""{"atZero":"main"}""", "sheet section 'main' is in the sheet header at atZero, which needs hitPoints")]
    public async Task RejectsAHeaderThatBreaksARuleOfThePack(string header, string message)
    {
        var pack =
            $$$"""{"entries":[],"sheet":{"header":{{{header}}},"sections":[{"id":"main","label":{"en":"Main"},"fields":[{"id":"str","widget":"stat","bind":"values.str"}]}]}}""";

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Equal(message, Assert.Single(exception.Problems));
    }

    [Fact]
    public async Task RejectsPrintBlocksThatAreDeclaredTwiceOrOutsideTheirPage()
    {
        const string name = """{"id":"name","x":0,"y":0,"width":50,"height":50,"parts":[{"kind":"text"}]}""";
        const string pack =
            $$$$"""
            {"entries":[],"sheet":{"sections":[{"id":"main","label":{"en":"Main"},"fields":[{"id":"str","widget":"stat","bind":"values.str"}]}],
            "print":{"pages":[{"width":100,"height":100,"blocks":[{{{{name}}}},{{{{name}}}},
            {"id":"wide","x":51,"y":0,"width":50,"height":50,"parts":[{"kind":"text"}]},
            {"id":"edge","x":50,"y":50,"width":50,"height":50,"parts":[{"kind":"text"}]}]}]}}}
            """;

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("print block 'name' is declared twice", exception.Message, StringComparison.Ordinal);
        Assert.Contains("print block 'wide' is outside its page", exception.Message, StringComparison.Ordinal);
        Assert.DoesNotContain("'edge'", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsValuesThatARestAWorkflowOrAWidgetDoesNotKnow()
    {
        const string pack =
            """
            {"entries":[],"values":{"hitPoints":{"label":{"en":"HP"}}},
            "sheet":{"sections":[{"id":"main","label":{"en":"Main"},"fields":[
            {"id":"hp","widget":"hit-points","bind":"resources.hitPoints"},
            {"id":"luck","widget":"toggle","bind":"values.luck"},
            {"id":"xp","widget":"experience","bind":"resources.hitPoints"}]}],
            "rests":[{"id":"short","label":{"en":"Short"},"recharge":["short"],"clears":["shield"],
            "spend":{"resource":"hitDice","restores":"hitPoints","sides":"hitPoints","bonus":"level"}}]},
            "workflows":[{"id":"up","label":{"en":"Up"},"when":{"all":[{"not":{"value":"level","min":20}},{"value":"fame","min":1}]},
            "steps":[{"id":"review","label":{"en":"Review"},"kind":"review"}]}]}
            """;

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("field 'luck' of sheet section 'main' uses the unknown value 'luck'", exception.Message, StringComparison.Ordinal);
        Assert.Contains("field 'xp' of sheet section 'main' must be bound to values", exception.Message, StringComparison.Ordinal);
        Assert.Contains("rest 'short' uses the unknown value 'shield'", exception.Message, StringComparison.Ordinal);
        Assert.Contains("rest 'short' uses the unknown value 'hitDice'", exception.Message, StringComparison.Ordinal);
        Assert.Contains("workflow 'up' uses the unknown value 'fame'", exception.Message, StringComparison.Ordinal);
        Assert.DoesNotContain("'hitPoints'", exception.Message, StringComparison.Ordinal);
        Assert.DoesNotContain("'level'", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsASecondCreationWorkflowAndDuplicateSteps()
    {
        const string step = """{"id":"review","label":{"en":"Review"},"kind":"review"}""";
        var pack =
            $$"""{"entries":[],"workflows":[{"id":"a","label":{"en":"A"},"kind":"create","steps":[{{step}},{{step}}]},{"id":"b","label":{"en":"B"},"kind":"create","steps":[{{step}}]}]}""";

        var exception = await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install(pack: pack), Token));

        Assert.Contains("step of workflow 'a' 'review' is declared twice", exception.Message, StringComparison.Ordinal);
        Assert.Contains("only one workflow can be of kind create", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RejectsAnEmptyScript() =>
        await Assert.ThrowsAsync<RulePluginRejectedException>(async () => await Handler().Handle(Install(script: " "), Token));

    [Fact]
    public async Task DeletesTheReplacedVersionsAndLogsThem()
    {
        await Handler().Handle(Install("1.0.0"), Token);
        await Handler().Handle(Install("2.0.0"), Token);
        Assert.Empty(_context.InstallerLog.Entries);

        await Handler().Handle(Install("1.1.0"), Token);

        Assert.Equal(["2.0.0", "1.1.0"], await InstalledVersions());
        var removed = Assert.Single(_context.RulePlugins.Removed);
        Assert.Equal(("dnd-2024@1.0.0", "dnd-2024@1.1.0"), (removed.Id.Value, removed.ReplacedBy.Value));
        Assert.Equal(_context.Clock.GetCurrentInstant(), removed.RemovedAt);
        Assert.Equal(
            (LogLevel.Information, "Rule plugin dnd-2024@1.0.0 was deleted, dnd-2024@1.1.0 replaces it."),
            Assert.Single(_context.InstallerLog.Entries));
    }

    [Fact]
    public async Task KeepsTheHighestVersionForAnOlderApi()
    {
        await Handler().Handle(Install("1.0.0", api: "1.1"), Token);
        await Handler().Handle(Install("1.1.0", api: "1.1"), Token);
        await Handler().Handle(Install("1.2.0", api: "1.2"), Token);

        Assert.Equal(["1.1.0", "1.2.0"], await InstalledVersions());
    }

    [Fact]
    public async Task DeletesNothingWhenTheInstallFails()
    {
        _context.RulePlugins.Seed(Plugin("1.0.0"));
        _context.RulePlugins.Seed(Plugin("1.1.0"));

        await Assert.ThrowsAsync<RulePluginRejectedException>(async () =>
            await Handler().Handle(Install("1.2.0", script: " "), Token));
        await Assert.ThrowsAsync<PackageConflictException>(async () =>
            await Handler().Handle(Install("1.1.0", script: Script + " "), Token));
        _context.RulePlugins.FailsToAdd = true;
        await Assert.ThrowsAsync<InvalidOperationException>(async () => await Handler().Handle(Install("1.2.0"), Token));

        Assert.Equal(["1.0.0", "1.1.0"], await InstalledVersions());
        Assert.Empty(_context.RulePlugins.Removed);
    }

    [Fact]
    public async Task CleansUpWhenTheVersionIsAlreadyInstalled()
    {
        _context.RulePlugins.Seed(Plugin("1.0.0"));
        _context.RulePlugins.Seed(Plugin("1.1.0"));

        var response = await Handler().Handle(Install("1.1.0"), Token);

        Assert.False(response.Installed);
        Assert.Equal(["1.1.0"], await InstalledVersions());
    }

    [Fact]
    public async Task AFailedDeletionIsLoggedAndStopsNeitherTheInstallNorTheOthers()
    {
        _context.RulePlugins.Seed(Plugin("1.0.0"));
        _context.RulePlugins.Seed(Plugin("1.1.0"));
        _context.RulePlugins.FailsToRemove = RulePluginId.From("dnd-2024@1.0.0");

        var response = await Handler().Handle(Install("1.2.0"), Token);

        Assert.True(response.Installed);
        Assert.Equal(["1.0.0", "1.2.0"], await InstalledVersions());
        Assert.Equal([LogLevel.Error, LogLevel.Information], _context.InstallerLog.Entries.Select(entry => entry.Level));
        Assert.Contains("dnd-2024@1.0.0", _context.InstallerLog.Entries[0].Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task ADeletedVersionDoesNotComeBack()
    {
        await Handler().Handle(Install("1.0.0"), Token);
        await Handler().Handle(Install("1.1.0"), Token);

        var again = await Handler().Handle(Install("1.0.0"), Token);
        var conflict = await Assert.ThrowsAsync<PackageConflictException>(async () =>
            await Handler().Handle(Install("1.0.0", script: Script + " "), Token));

        Assert.Equal(("dnd-2024@1.0.0", false), (again.PluginId, again.Installed));
        Assert.Null(again.Plugin);
        Assert.Contains("replaced by dnd-2024@1.1.0", conflict.Message, StringComparison.Ordinal);
        Assert.Equal(["1.1.0"], await InstalledVersions());
    }

    [Fact]
    public async Task ADeletedDevelopmentVersionTakesOtherContentAgain()
    {
        await Handler().Handle(Install("1.1.0-dev.1"), Token);
        await Handler().Handle(Install("1.1.0-dev.2"), Token);
        Assert.Equal(["1.1.0-dev.2"], await InstalledVersions());

        var same = await Handler().Handle(Install("1.1.0-dev.1"), Token);
        var changed = await Handler().Handle(Install("1.1.0-dev.1", script: Script + " "), Token);

        Assert.Equal((false, true), (same.Installed, changed.Installed));
        Assert.Equal(["1.1.0-dev.2", "1.1.0-dev.1"], await InstalledVersions());
    }

    [Fact]
    public async Task OverwritingADevelopmentVersionCleansUpAsWell()
    {
        _context.RulePlugins.Seed(Plugin("1.1.0-dev.1"));
        _context.RulePlugins.Seed(Plugin("1.1.0-dev.2"));

        await Handler().Handle(Install("1.1.0-dev.2", script: Script + " "), Token);

        Assert.Equal(["1.1.0-dev.2"], await InstalledVersions());
    }

    private async Task<IEnumerable<string>> InstalledVersions() =>
        (await _context.RulePlugins.ListAsync(Token)).Select(plugin => plugin.Manifest.Version.Value);

    private InstallRulePluginCommandHandler Handler() => new(_context.Policy, _context.RulePluginInstaller);
}
