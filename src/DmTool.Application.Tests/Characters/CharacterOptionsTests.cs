using System.Text.Json;
using DmTool.Application.Characters;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterOptionsTests
{
    private const string InBook = "dnd-2024:background:cartographer";
    private const string InSrd = "dnd-2024:species:lizard";
    private const string OnlyInPack = "dnd-2024:class:fighter";

    private static readonly SourceAccess WithBook =
        new(new HashSet<BookId> { BookId.Of(RuleSystemCatalog.DnD2024, CompendiumEntryFactory.Book) });

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();

    public CharacterOptionsTests()
    {
        _context.SignedIn = _player;
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(InBook, name: CompendiumEntryFactory.Text("Cartographer")));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(
            InSrd, sources: [new EntrySource(CompendiumEntryFactory.Srd, SourceKind.Srd, null)]));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task OpenEntriesAndEntriesOnlyThePackKnowsAreAllowed()
    {
        await EnsureAsync(State(Owned(InSrd, OnlyInPack)), SourceAccess.OnlyOpen);
        await EnsureAsync(State(Owned(InBook, InSrd, OnlyInPack)), WithBook);
    }

    [Theory]
    [InlineData("""[{"id":"dnd-2024:background:cartographer"}]""", "{}")]
    [InlineData("""[{"id":"dnd-2024:class:fighter","children":[{"id":"dnd-2024:background:cartographer"}]}]""", "{}")]
    [InlineData("[]", """{"create#extra":{"entries":["dnd-2024:background:cartographer"]}}""")]
    [InlineData("[]", """{"dnd-2024:background:cartographer#tool":{"options":["a"]}}""")]
    public async Task ALockedEntryIsRefusedWhereverItHides(string entries, string choices)
    {
        var exception = await Assert.ThrowsAsync<CharacterOptionLockedException>(() =>
            EnsureAsync(State(entries, choices), SourceAccess.OnlyOpen));

        Assert.Equal(["Cartographer"], exception.Options);
        Assert.Contains("Cartographer", exception.Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("dnd-2024:class:unheard-of")]
    [InlineData("mausritter:item:twig-spear")]
    public async Task AnEntryNobodyKnowsIsRefused(string id)
    {
        var exception = await Assert.ThrowsAsync<CharacterOptionLockedException>(() =>
            EnsureAsync(State(Owned(id)), WithBook));

        Assert.Equal([id], exception.Options);
    }

    [Fact]
    public async Task ThePackDoesNotOpenAnEntryThatIsLockedInTheCompendium()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(OnlyInPack));

        await Assert.ThrowsAsync<CharacterOptionLockedException>(() =>
            EnsureAsync(State(Owned(OnlyInPack)), SourceAccess.OnlyOpen));
    }

    [Fact]
    public async Task EntriesAFinishedCharacterAlreadyHasAreNotCheckedAgain()
    {
        var character = Finished(State(Owned(InBook)));

        await EnsureAsync(State(Owned(InBook, InSrd)), SourceAccess.OnlyOpen, character);

        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:feat:surveyor"));
        await Assert.ThrowsAsync<CharacterOptionLockedException>(() =>
            EnsureAsync(State(Owned(InBook, "dnd-2024:feat:surveyor")), SourceAccess.OnlyOpen, character));
    }

    [Fact]
    public async Task TheBooksOfTheCurrentCampaignCount()
    {
        var campaign = CampaignOf(_gameMaster, _player);

        Assert.NotEmpty((await AccessAsync(Draft(), campaign)).OpenBooks);
        Assert.Empty((await AccessAsync(Draft(), null)).OpenBooks);
    }

    [Fact]
    public async Task TheOwnBooksCountWithoutACampaignAndAfterLeavingOne()
    {
        _context.SourceAccess.OwnsBooks = true;

        Assert.NotEmpty((await AccessAsync(Draft(), null)).OpenBooks);
        Assert.NotEmpty((await AccessAsync(Draft(), CampaignOf(_gameMaster))).OpenBooks);
    }

    [Fact]
    public async Task EveryBookOfAnAdministratorCountsOnlyForAnOwnCharacter()
    {
        _context.SourceAccess.ReadsEverything = true;

        Assert.NotEmpty((await AccessAsync(Draft(), null)).OpenBooks);

        _context.SignedIn = _gameMaster;
        Assert.Empty((await AccessAsync(Draft(), null)).OpenBooks);
        Assert.Empty((await AccessAsync(DraftWithoutOwner(), null)).OpenBooks);

        _context.SourceAccess.OwnsBooks = true;
        Assert.Empty((await AccessAsync(Draft(), null)).OpenBooks);
    }

    [Fact]
    public async Task InACampaignOnlyTheOwnerOfACharacterAddsTheirBooks()
    {
        _context.SourceAccess.OwnBooks = ["own-book"];
        var campaign = CampaignOf(_gameMaster, _player);

        Assert.Equal(2, (await AccessAsync(Draft(), campaign)).Tiers.Count);

        _context.SignedIn = _gameMaster;
        Assert.Single((await AccessAsync(Draft(), campaign)).Tiers);
        Assert.Single((await AccessAsync(DraftWithoutOwner(), campaign)).Tiers);
    }

    [Fact]
    public async Task ACampaignOfAnotherRuleSystemGivesSomeoneElseNoBooks()
    {
        _context.SourceAccess.OwnsBooks = true;
        _context.SourceAccess.ReadsEverything = true;
        var campaign = CampaignOf(_gameMaster, _player);
        var character = Draft(RuleSystemId.From("mausritter"));

        Assert.NotEmpty((await AccessAsync(character, campaign)).OpenBooks);

        _context.SignedIn = _gameMaster;
        Assert.Empty((await AccessAsync(character, campaign)).OpenBooks);
    }

    [Fact]
    public async Task AnOwnerWhoLeftTheCampaignHasOnlyTheSrd() =>
        Assert.Empty((await AccessAsync(Draft(), CampaignOf(_gameMaster))).OpenBooks);

    [Fact]
    public async Task ACampaignOfAnotherRuleSystemOpensNothing() =>
        Assert.Empty((await AccessAsync(Draft(RuleSystemId.From("mausritter")), CampaignOf(_gameMaster, _player))).OpenBooks);

    private static string Owned(params string[] ids) =>
        JsonSerializer.Serialize(ids.Select(id => new Dictionary<string, string> { ["id"] = id }));

    private static string State(string entries, string choices = "{}") =>
        $$$"""{"systemId":"dnd-2024","level":1,"values":{},"choices":{{{choices}}},"entries":{{{entries}}}}""";

    private Character Draft(RuleSystemId? systemId = null) =>
        Character.Start(
            null, _player, systemId ?? RuleSystemCatalog.DnD2024, "create", "class", State("[]"), StateVersions.Current, WorldFactory.CreatedAt);

    private static Character DraftWithoutOwner() =>
        Character.StartForCampaign(
            CampaignId.New(), null, RuleSystemCatalog.DnD2024, "create", "class", State("[]"), StateVersions.Current, WorldFactory.CreatedAt);

    private Character Finished(string state)
    {
        var character = Draft();
        character.SaveDraft("class", state, "Mira", WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        return character;
    }

    private Campaign CampaignOf(UserId gameMaster, params UserId[] players)
    {
        var members = players.Aggregate(
            CampaignMembers.StartedBy(gameMaster), (known, player) => known.With(player, CampaignRole.Player));
        return _context.Has(CampaignFactory.With(
            CampaignFactory.Start(_context.Has(WorldFactory.Own(gameMaster)), gameMaster), members));
    }

    private Task<SourceAccess> AccessAsync(Character character, Campaign? campaign) =>
        _context.CharacterOptions.AccessAsync(character, campaign, Token);

    private Task EnsureAsync(string state, SourceAccess access, Character? character = null) =>
        _context.CharacterOptions.EnsureOpenAsync(character ?? Draft(), ParseJson(state), Plugin("1.0.0"), access, Token);
}
