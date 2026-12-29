using DmTool.Application.Migrations.Queries.GetMigrationRun;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Migrations;

public sealed class ReplacementRunTests
{
    private const string Former = "dnd-2024:feature:marsh-sense";
    private const string Renamed = "dnd-2024:feature:fen-sense";

    private static readonly string State =
        $$$"""{"systemId":"dnd-2024","level":1,"values":{},"choices":{"{{{Former}}}#x":{"options":["1"]}},"entries":[{"id":"{{{Former}}}"}]}""";

    private static readonly string Link = $"[sense](entry:{Former})";

    private static readonly string RenamedLink = $"[sense](entry:{Renamed})";

    private readonly MigrationScenario _scenario = new();

    public ReplacementRunTests() =>
        _scenario.Context.Compendium.Seed(new CompendiumEntry(
            CompendiumEntryId.From(Renamed), [Layer() with { Replaces = [CompendiumEntryId.From(Former)] }]));

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task OneRunRewritesEveryDocumentWithoutMarkingItAsEdited()
    {
        var character = Finished();
        var deleted = Article(Link);
        deleted.Delete(WorldFactory.CreatedAt);
        var statblock = Statblock();
        var editedAt = (character.UpdatedAt, deleted.UpdatedAt, statblock.UpdatedAt, character.StateVersion);

        var run = await RunAsync();

        Assert.DoesNotContain(Former, character.State, StringComparison.Ordinal);
        Assert.Equal((RenamedLink, RenamedLink), (deleted.Text().Content, statblock.Notes));
        Assert.Equal(editedAt, (character.UpdatedAt, deleted.UpdatedAt, statblock.UpdatedAt, character.StateVersion));
        Assert.Equal((MigrationRunStatus.Completed, new MigrationCounts(Migrated: 3)), (run.Status, run.Counts));
        Assert.Equal(
            ["Guard", "Mira", null],
            _scenario.Items.OrderByDescending(item => item.Subject.Kind == MigrationSubjectKind.Statblock)
                .ThenBy(item => item.Subject.Kind)
                .Select(item => item.Name));
    }

    [Theory]
    [InlineData("live", "dazed")]
    [InlineData("deleted", "dazed")]
    [InlineData("of another rule system", "dizzy")]
    public async Task ConditionsRenamedInThePackOfThePluginAreRewrittenInSessionsOfItsCampaigns(string campaign, string expected)
    {
        const string pack =
            """{"entries":[{"id":"dnd-2024:condition:dazed","type":"condition","name":{"en":"Dazed"},"replaces":["dnd-2024:condition:dizzy"]}]}""";
        _scenario.Context.Has(Plugin("1.2.0", pack: pack));
        _scenario.Context.Has(PluginOf("chess"));
        var home = campaign == "of another rule system"
            ? _scenario.Context.Has(CampaignFactory.With(
                CampaignFactory.Start(_scenario.Context.Has(WorldFactory.Own(_scenario.User)), _scenario.User),
                CampaignMembers.StartedBy(_scenario.User),
                RuleSystemId.From("chess")))
            : _scenario.Campaign;
        if (campaign == "deleted")
        {
            home.Delete(WorldFactory.CreatedAt);
        }

        var session = SessionWithCondition(home.Id, "dnd-2024:condition:dizzy");

        await RunAsync();

        Assert.Equal(
            $"dnd-2024:condition:{expected}",
            Assert.Single(_scenario.Context.Sessions.Stored(session.Id).Run.Value.Fights[0].Fighters[0].Conditions).EntryId.Value);
    }

    [Fact]
    public async Task TakingTheRunBackRestoresTheReferencesAndItDoesNotStartAgain()
    {
        var character = Finished();
        var article = Article(Link);
        var edited = Article(Link);
        var run = await RunAsync();
        edited.Update(ContentLanguage.English, "Vex", ArticleCategory.Person, null, null, "Rewritten by hand.", _scenario.Context.Clock.Now);

        await _scenario.RevertAsync(run);
        await EnsureAsync();
        await _scenario.WorkAsync();

        Assert.Equal((State, Link, "Rewritten by hand."), (character.State, article.Text().Content, edited.Text().Content));
        Assert.Equal(new MigrationCounts(Reverted: 2, ChangedSince: 1), run.Counts);
        Assert.Single(_scenario.Runs);
    }

    [Fact]
    public async Task ADocumentThatWouldGetTooLongKeepsItsStateAndTheRunGoesOn()
    {
        _scenario.Context.Compendium.Seed(new CompendiumEntry(
            CompendiumEntryId.From("dnd-2024:feature:a-much-longer-name"),
            [Layer() with { Replaces = [CompendiumEntryId.From("dnd-2024:feature:x")] }]));
        const string link = "[x](entry:dnd-2024:feature:x)";
        var full = link + new string('.', Domain.Articles.Article.SummaryMaxLength - link.Length);
        var tooLong = Article(content: null, summary: full);
        var fine = Article(Link);

        var run = await RunAsync();

        Assert.Equal((full, RenamedLink), (tooLong.Text().Summary, fine.Text().Content));
        Assert.Equal(new MigrationCounts(Migrated: 1, Failed: 1), run.Counts);
        _scenario.SignInAsAdministrator();
        var detail = await new GetMigrationRunQueryHandler(
                _scenario.Context.MigrationRunRepository, _scenario.Responses, _scenario.Context.Policy)
            .Handle(new GetMigrationRunQuery(run.Id), Token);
        var item = Assert.Single(detail.Items);
        Assert.Equal((MigrationSubjectKind.Article, null), (item.Kind, item.Name));
        Assert.Contains("summary", item.Message, StringComparison.Ordinal);
        Assert.Equal(["dnd-2024:feature:marsh-sense", "dnd-2024:feature:x"], detail.Run.Replacements.Select(pair => pair.From));
    }

    [Fact]
    public async Task ADocumentSavedWithTheNewIdInTheMeantimeIsNotCounted()
    {
        var character = Finished();
        var winner = MigrationScenario.Copy(character);
        winner.MapEntryReferences((_, _, value, _) => value.Replace(Former, Renamed, StringComparison.Ordinal));
        _scenario.Context.Characters.CompetingSaves.Enqueue(winner);

        var run = await RunAsync();

        Assert.Empty(_scenario.Items);
        Assert.Equal(new MigrationCounts(), run.Counts);
    }

    [Fact]
    public async Task ADocumentThatKeptItsOldStateWhenWritingFailedIsListedAsFailed()
    {
        var original = MigrationScenario.Copy(Finished());
        _scenario.Context.Characters.FailingSaves.Enqueue(original);
        var fine = Article(Link);

        var run = await RunAsync();

        Assert.Equal(new MigrationCounts(Migrated: 1, Failed: 1), run.Counts);
        var item = Assert.Single(_scenario.Items, item => item.Outcome == MigrationOutcome.Failed);
        Assert.Equal((MigrationSubjectKind.Character, null), (item.Subject.Kind, item.References));
        Assert.NotNull(item.Message);
        Assert.Equal((State, RenamedLink), (original.State, fine.Text().Content));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ADocumentThatMayCarryTheNewIdsAfterAFailedWriteKeepsItsBackup(bool isReadable)
    {
        var written = MigrationScenario.Copy(Finished());
        written.MapEntryReferences((_, _, value, _) => value.Replace(Former, Renamed, StringComparison.Ordinal));
        _scenario.Context.Characters.FailingSaves.Enqueue(isReadable ? written : null);

        var run = await RunAsync();

        Assert.Equal(new MigrationCounts(Migrated: 1), run.Counts);
        Assert.NotNull(Assert.Single(_scenario.Items).References);
    }

    [Fact]
    public async Task APluginInstallCreatesTheRunOverTheIdsBeforeItsOwn()
    {
        await _scenario.Context.RulePluginInstaller.InstallAsync(Install("1.2.0"), Token);

        Assert.Equal(
            [(MigrationTrigger.ReplacedEntries, "1.2.0"), (MigrationTrigger.Install, null)],
            _scenario.Runs.Select(run => (run.Trigger, run.Cause?.Version)));
    }

    [Fact]
    public async Task AReplacementImportedInTheSameScopeGetsItsRun()
    {
        var runs = _scenario.Context.MigrationRuns;
        var cause = new ReplacementCause("sample", "1.2.0");
        await runs.EnsureForReplacementsAsync(RuleSystemCatalog.DnD2024, cause, Token);
        _scenario.Context.Compendium.Seed(new CompendiumEntry(
            CompendiumEntryId.From("dnd-2024:feature:reed-sense"),
            [Layer() with { Replaces = [CompendiumEntryId.From("dnd-2024:feature:sedge-sense")] }]));

        await runs.EnsureForReplacementsAsync(RuleSystemCatalog.DnD2024, cause, Token);

        Assert.Equal(
            "dnd-2024:feature:sedge-sense", Assert.Single(_scenario.Runs[^1].Replacements).From.Value);
    }

    private Task EnsureAsync() =>
        _scenario.Context.MigrationRuns.EnsureForReplacementsAsync(
            RuleSystemCatalog.DnD2024, new ReplacementCause("sample", "1.1.0"), Token);

    private async Task<MigrationRun> RunAsync()
    {
        await EnsureAsync();
        await _scenario.WorkAsync();
        return Assert.Single(_scenario.Runs);
    }

    private Character Finished() => _scenario.Finished(state: State);

    private Article Article(string? content, string? summary = null)
    {
        var article = _scenario.Context.Articles.Seed(ArticleFactory.InCampaign(_scenario.Campaign, "Vex", ArticleCategory.Person));
        article.Update(ContentLanguage.English, "Vex", ArticleCategory.Person, null, summary, content, WorldFactory.CreatedAt);
        return article;
    }

    private Session SessionWithCondition(CampaignId campaignId, string condition)
    {
        var session = Session.Create(campaignId, "One", null, WorldFactory.CreatedAt);
        var encounterId = EncounterId.New();
        var guard = new Combatant(
            CombatantId.New(), "Guard", CombatantSource.OfStatblock(StatblockId.New()), CombatantSide.Enemy, 1, []);
        session.StartFight(encounterId, [Contender.Of(guard, null, new FighterValues(null, null))], WorldFactory.CreatedAt);
        var fighter = session.Run.Value.Fights[0].Fighters[0];
        session.ChangeFight(
            encounterId,
            0,
            null,
            [new FighterState(fighter.Id, null, null, 0, [new FighterCondition(CompendiumEntryId.From(condition), 1)], IsOut: false)],
            [],
            WorldFactory.CreatedAt);
        return _scenario.Context.Sessions.Seed(session);
    }

    private Statblock Statblock()
    {
        var statblock = Domain.Statblocks.Statblock.Create(
            _scenario.Campaign.Id, "Guard", """{"ac":14}""", Link, PluginVersion.From("1.1.0"), WorldFactory.CreatedAt);
        _scenario.Context.Statblocks.AddAsync(statblock, Token);
        return statblock;
    }
}
