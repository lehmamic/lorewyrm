using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Migrations;
using DmTool.Application.Packages;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Migrations;

public sealed class MigrationTrialTests
{
    private const string Surveyor = "dnd-2024:background:surveyor";

    private const string Unmigratable =
        """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[],"data":{"ac":99}}""";

    private static readonly BookId Book = BookId.Of(RuleSystemCatalog.DnD2024, CompendiumEntryFactory.Book);

    private readonly MigrationScenario _scenario = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task CountsWhatMigratesAndNamesEveryFailureWithItsIdAndVersion()
    {
        _scenario.Finished();
        var broken = _scenario.Finished(state: Unmigratable);
        _scenario.Statblock();
        var brokenStatblock = _scenario.Statblock(data: """{"ac":99}""");
        _scenario.Engine.FailsFor = "99";

        var trial = await TryAsync();

        Assert.Equal(new CharacterTrialCounts(1, 1, 0), trial.Characters);
        Assert.Equal(new StatblockTrialCounts(1, 1), trial.Statblocks);
        Assert.Equal(
            [
                new MigrationTrialFailure(
                    MigrationSubjectKind.Character, broken.Id.Value, "1.0.0", "Plugin dnd-2024 (migrate): It is broken."),
                new MigrationTrialFailure(
                    MigrationSubjectKind.Statblock, brokenStatblock.Id.Value, "1.0.0",
                    "Plugin dnd-2024 (migrateStatblock): It is broken."),
            ],
            trial.Failures);
    }

    [Fact]
    public async Task WithoutTheHooksEverySubjectKeepsItsStateAndIsOk()
    {
        _scenario.Finished();
        _scenario.Statblock();
        _scenario.Engine.Hooks.Clear();

        var trial = await TryAsync();

        Assert.Equal((new CharacterTrialCounts(1, 0, 0), new StatblockTrialCounts(1, 0)), (trial.Characters, trial.Statblocks));
    }

    [Fact]
    public async Task ACharacterThatNeedsALockedBookWaitsAndIsNoFailure()
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Entry(Surveyor));
        _scenario.Engine.AsksFor = Surveyor;
        _scenario.Finished();

        var trial = await TryAsync();

        Assert.Equal(new CharacterTrialCounts(0, 0, 1), trial.Characters);
        Assert.Empty(trial.Failures);
    }

    [Theory]
    [InlineData("1.2.0")]
    [InlineData("2.0.0")]
    public async Task TriesEverySubjectWithAnOlderVersionThatIsNotDeleted(string version)
    {
        var target = PluginVersion.From(version);
        var refusal = new MigrationHold(target, MigrationHoldReason.TakenBack, _scenario.Context.Clock.Now);
        _scenario.Finished();
        _scenario.Finished(inCampaign: false);
        _scenario.Finished().HoldMigration(refusal);
        _scenario.Finished().Delete(WorldFactory.CreatedAt);
        _scenario.Finished(version: target);
        _scenario.Finished(version: PluginVersion.From("3.0.0"));
        _scenario.Statblock();
        _scenario.Statblock().HoldMigration(refusal);
        _scenario.Statblock().Delete(WorldFactory.CreatedAt);
        _scenario.Statblock(version: target);

        var trial = await TryAsync(version);

        Assert.Equal((new CharacterTrialCounts(3, 0, 0), new StatblockTrialCounts(2, 0)), (trial.Characters, trial.Statblocks));
    }

    [Fact]
    public async Task ADeletedCampaignCountsAsNoCampaignAndItsStatblocksAreLeftOut()
    {
        _scenario.Finished();
        _scenario.Statblock();
        _scenario.Campaign.Delete(WorldFactory.CreatedAt);

        var trial = await TryAsync();

        Assert.Equal((new CharacterTrialCounts(1, 0, 0), new StatblockTrialCounts(0, 0)), (trial.Characters, trial.Statblocks));
    }

    [Fact]
    public async Task AnUnexpectedErrorIsAFailureWithAFixedTextAndTheRestGoesOn()
    {
        var first = _scenario.Finished();
        _scenario.Finished();
        var calls = 0;
        _scenario.Engine.BeforeMigrate = () =>
        {
            if (calls++ == 0)
            {
                throw new InvalidOperationException("Mira");
            }
        };

        var trial = await TryAsync();

        Assert.Equal(new CharacterTrialCounts(1, 1, 0), trial.Characters);
        var failure = Assert.Single(trial.Failures);
        Assert.Equal(
            (first.Id.Value, "The migration stopped with an unexpected error. The server log has the details."),
            (failure.Id, failure.Message));
    }

    [Fact]
    public async Task WritesNothing()
    {
        var character = _scenario.Finished();
        var broken = _scenario.Finished(state: Unmigratable);
        var statblock = _scenario.Statblock();
        _scenario.Engine.FailsFor = "99";
        var before = (character.State, character.StateVersion, statblock.Data, statblock.StateVersion);

        await TryAsync();

        Assert.Equal(before, (character.State, character.StateVersion, statblock.Data, statblock.StateVersion));
        Assert.Null(broken.MigrationHold);
        Assert.Equal(
            (0, 0, 0, 0),
            (_scenario.Context.Characters.UpdateCount, _scenario.Context.Statblocks.UpdateCount,
                _scenario.Context.Compendium.SavedCount, _scenario.Context.RulePlugins.AddCount));
        Assert.Empty(_scenario.Runs);
        Assert.Empty(_scenario.Items);
    }

    [Fact]
    public async Task AFailureShowsNoNameAndNothingOfTheState()
    {
        _scenario.Finished(
            name: "Mira Vex",
            state: """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[],"data":{"unmigratable":"Secret pact"}}""");
        _scenario.Statblock(name: "Captain Orlo", data: """{"traits":"Vampire"}""");
        _scenario.Engine.FailsAlways = true;
        _scenario.Engine.Reason = "Mira Vex and Captain Orlo: Secret pact, Vampire.";

        var trial = await TryAsync();

        Assert.Equal(
            [
                "Plugin dnd-2024 (migrate): … and Captain Orlo: …, Vampire.",
                "Plugin dnd-2024 (migrateStatblock): Mira Vex and …: Secret pact, ….",
            ],
            trial.Failures.Select(failure => failure.Message));
    }

    [Theory]
    [InlineData(PackOrigin.ContentPack, "…, …, … and … need skill or pick of dnd-2024:background:surveyor.")]
    [InlineData(
        PackOrigin.Plugin,
        "Royal Surveyor, Landvermesser, Long Road and Reads old maps need skill or pick of dnd-2024:background:surveyor.")]
    public async Task AFailureShowsTheTextOfAnEntryOnlyWhenThePluginBringsIt(PackOrigin origin, string shown)
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Layered(
            Surveyor,
            CompendiumEntryFactory.SrdLayer(
                name: CompendiumEntryFactory.Text("Royal Surveyor", "Landvermesser"),
                tags: ["Long Road", "skill"],
                data: """{"training":{"kind":"pick","label":"Reads old maps"}}""",
                origin: origin)));
        _scenario.Finished();
        _scenario.Statblock();
        _scenario.Engine.AsksFor = Surveyor;
        _scenario.Engine.FailsAlways = true;
        _scenario.Engine.Reason =
            $"Royal Surveyor, Landvermesser, Long Road and Reads old maps need skill or pick of {Surveyor}.";

        var trial = await TryAsync();

        Assert.Equal(
            [$"Plugin dnd-2024 (migrate): {shown}", $"Plugin dnd-2024 (migrateStatblock): {shown}"],
            trial.Failures.Select(failure => failure.Message));
    }

    [Theory]
    [InlineData(false, true)]
    [InlineData(true, false)]
    public async Task APublisherOutsideEveryCampaignReadsTheBooksOfTheRun(bool isInCampaign, bool isUnlockedThere)
    {
        var license = await LicenseForTheOwnerAsync();
        if (isUnlockedThere)
        {
            await _scenario.Context.BookUnlocks.AddAsync(
                BookUnlock.Create(_scenario.Campaign, Book, _scenario.User, [license], WorldFactory.CreatedAt), Token);
        }

        NeedsTheSurveyor();
        _scenario.Finished(inCampaign: isInCampaign);
        _scenario.Statblock();
        SignInAsPublisher();

        var trial = await TryAsync();

        Assert.Equal(new CharacterTrialCounts(1, 0, 0), trial.Characters);
        Assert.Equal(new StatblockTrialCounts(1, 0), trial.Statblocks);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task TheBooksOfWhoUploadsDoNotCount(bool isAdministratorAndOwner)
    {
        await _scenario.Context.ContentPacks.SaveAsync(ContentPackFactory.Pack("1.0.0"), Token);
        NeedsTheSurveyor();
        _scenario.Finished();
        if (isAdministratorAndOwner)
        {
            _scenario.SignInAsAdministrator();
        }
        else
        {
            SignInAsPublisher();
        }

        var trial = await TryAsync();

        Assert.Equal(new CharacterTrialCounts(0, 0, 1), trial.Characters);
    }

    [Fact]
    public async Task FindsAnEntryThatTheUploadedPackBrings()
    {
        var import = await PreparedSampleAsync();
        var id = import.Written.Keys.First(key => key.Type == "spell");
        _scenario.Engine.AsksFor = id.Value;
        _scenario.Statblock();

        await TryAsync(imports: [import]);

        Assert.NotNull(_scenario.Engine.Found);
    }

    [Fact]
    public async Task ChecksTheLockedBooksAgainstTheUploadedEntries()
    {
        var import = await PreparedSampleAsync();
        var id = import.Written
            .First(layer => new CompendiumEntry(layer.Key, [layer.Value]).IsLocked(SourceAccess.OnlyOpen))
            .Key;
        _scenario.Finished(state: $$"""
            {"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[{"id":"{{id.Value}}"}]}
            """);
        var trial = await TryAsync(imports: [import]);

        Assert.Equal(new CharacterTrialCounts(0, 0, 1), trial.Characters);
    }

    private async Task<ContentPackImport> PreparedSampleAsync()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        return await _scenario.Context.ContentPackImporter.PrepareAsync(
            new ImportContentPackCommand(sample.Pack, sample.Images), rules: null, Token);
    }

    private void NeedsTheSurveyor()
    {
        _scenario.CheckBooksAsInProduction();
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Entry(Surveyor));
        _scenario.Engine.AsksFor = Surveyor;
    }

    private async Task<BookLicense> LicenseForTheOwnerAsync()
    {
        var license = BookLicense.Assign(_scenario.User, Book, UserId.New(), WorldFactory.CreatedAt);
        await _scenario.Context.BookLicenses.AddAsync(license, Token);
        return license;
    }

    private void SignInAsPublisher()
    {
        _scenario.Context.SignedIn = UserId.New();
        _scenario.Context.CurrentUser.IsPackagePublisher.Returns(true);
    }

    private Task<MigrationTrialResponse> TryAsync(
        string version = "1.2.0", IReadOnlyList<ContentPackImport>? imports = null) =>
        _scenario.Context.MigrationTrial(_scenario.Engine)
            .RunAsync(Plugin(version, pack: MigrationScenario.Pack), imports ?? [], Token);
}
