using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterAliases;
using DmTool.Application.Links;
using DmTool.Application.Links.Queries.ListCampaignLinkTargets;
using DmTool.Application.Links.Queries.ListCompendiumLinkTargets;
using DmTool.Application.Links.Queries.ListWorldLinkTargets;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;

namespace DmTool.Application.Tests.Links;

public sealed class LinkTargetTests
{
    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly World _world;
    private readonly Campaign _campaign;
    private readonly Article _npc;
    private readonly Character _mine;

    public LinkTargetTests()
    {
        _world = _context.Has(WorldFactory.Own(_gameMaster));
        var members = CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player);
        _campaign = _context.Has(CampaignFactory.With(CampaignFactory.Start(_world, _gameMaster), members));
        _context.SignedIn = _gameMaster;

        _context.Articles.Seed(ArticleFactory.InWorld(_world, "Port Lantern"));
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "The heist"));
        _npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Captain Vex", ArticleCategory.Person));
        _npc.ChangeAliases(["The Grey"], WorldFactory.CreatedAt);
        _mine = AddCharacter(_player, "Mira");
        AddCharacter(_gameMaster, "Tarn");
        AddCharacter(_player, null);
        _context.Statblocks.AddAsync(
            Statblock.Create(_campaign.Id, "Dock Guard", "{}", null, StateVersions.Current, WorldFactory.CreatedAt), Token);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AGameMasterLinksToEverythingWithAName()
    {
        var targets = await CampaignTargetsAsync();

        Assert.Equal(
            ["Captain Vex", "Dock Guard", "Mira", "Port Lantern", "Tarn", "The heist"],
            targets.Select(target => target.Name).Order(StringComparer.Ordinal));
        var npc = targets.Single(target => target.Name == "Captain Vex");
        Assert.Equal(
            (LinkTargetKind.Article, _npc.Id.Value, ArticleCategory.Person, true),
            (npc.Kind, npc.Id, npc.Category!.Value, npc.IsCampaignArticle));
        Assert.Equal(["The Grey"], npc.Aliases);
        Assert.False(targets.Single(target => target.Name == "Port Lantern").IsCampaignArticle);
    }

    [Fact]
    public async Task APlayerLinksOnlyToWhatTheyMayOpen()
    {
        _context.SignedIn = _player;
        Assert.Equal(["Mira"], (await CampaignTargetsAsync()).Select(target => target.Name));

        _npc.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);

        Assert.Equal(["Captain Vex", "Mira"], (await CampaignTargetsAsync()).Select(target => target.Name));
    }

    [Fact]
    public async Task DeletedArticlesAreNoTargets()
    {
        _npc.Delete(WorldFactory.CreatedAt);

        Assert.DoesNotContain(await CampaignTargetsAsync(), target => target.Name == "Captain Vex");
    }

    [Fact]
    public async Task AWorldLinksOnlyToItsArticles() =>
        Assert.Equal("Port Lantern", Assert.Single(await WorldTargetsAsync()).Name);

    [Fact]
    public async Task StrangersFindNothing()
    {
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(CampaignTargetsAsync);
        await Assert.ThrowsAsync<ResourceNotFoundException>(WorldTargetsAsync);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => CompendiumNamesAsync());
    }

    [Fact]
    public async Task EntriesOfLockedBooksAreNoTargets()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry());

        Assert.Empty(await CompendiumNamesAsync());

        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        Assert.Equal(["Ember Dart"], await CompendiumNamesAsync());
        Assert.Equal(["Glutpfeil"], await CompendiumNamesAsync("de"));

        _context.SourceAccess.UnlockedBooks.Clear();
        Assert.Empty(await CompendiumNamesAsync());
    }

    [Fact]
    public async Task EntriesOfOtherSystemsAndRemovedEntriesAreNoTargets()
    {
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("mausritter:item:twig-spear", "mausritter-sample"));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(removedAt: WorldFactory.CreatedAt));

        Assert.Empty(await CompendiumNamesAsync());
    }

    [Fact]
    public async Task UpdatingAnArticleWithoutAliasesKeepsThem()
    {
        Assert.Equal(["The Grey"], (await UpdateNpcAsync(null)).Aliases);
        Assert.Equal(["Vexar"], (await UpdateNpcAsync(["Vexar"])).Aliases);
        Assert.Empty((await UpdateNpcAsync([])).Aliases);
    }

    [Fact]
    public async Task OwnersAndGameMastersChangeTheAliasesOfACharacter()
    {
        _context.SignedIn = _player;
        Assert.Equal(["Red Mira"], (await ChangeAliasesAsync("Red Mira")).Aliases);

        _context.SignedIn = _gameMaster;
        Assert.Equal(["Mirabel"], (await ChangeAliasesAsync("Mirabel")).Aliases);

        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAliasesAsync("Nobody"));
    }

    private Character AddCharacter(UserId owner, string? name)
    {
        var character = Character.Start(
            _campaign.Id, owner, _campaign.RuleSystemId, "creation", "class", "{}", StateVersions.Current, WorldFactory.CreatedAt);
        character.SaveDraft("class", "{}", name, WorldFactory.CreatedAt);
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private async Task<IReadOnlyList<LinkTargetResponse>> CampaignTargetsAsync() =>
        await new ListCampaignLinkTargetsQueryHandler(
                _context.Campaigns, _context.Articles, _context.Characters, _context.Statblocks, _context.Scopes, _context.CharacterAccess, _context.Policy)
            .Handle(new ListCampaignLinkTargetsQuery(_campaign.Id), Token);

    private async Task<IReadOnlyList<LinkTargetResponse>> WorldTargetsAsync() =>
        await new ListWorldLinkTargetsQueryHandler(_context.Articles, _context.Scopes, _context.Policy)
            .Handle(new ListWorldLinkTargetsQuery(_world.Id), Token);

    private async Task<IEnumerable<string>> CompendiumNamesAsync(string locale = "en") =>
        (await new ListCompendiumLinkTargetsQueryHandler(
                _context.Campaigns, _context.Compendium, _context.SourceAccess, _context.EntryReplacementCatalog, _context.Policy)
            .Handle(new ListCompendiumLinkTargetsQuery(_campaign.Id, locale), Token))
        .Select(target => target.Name);

    private async Task<ArticleResponse> UpdateNpcAsync(IReadOnlyList<string>? aliases) =>
        await new UpdateArticleCommandHandler(
                _context.Articles, _context.Scopes, _context.NpcReferences, _context.Policy, _context.Clock)
            .Handle(
                new UpdateArticleCommand(
                    _npc.Id, _npc.Name, _npc.Category, _npc.Status, null, null, null, [], Aliases: aliases),
                Token);

    private async Task<CharacterResponse> ChangeAliasesAsync(string alias) =>
        await new ChangeCharacterAliasesCommandHandler(
                _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterAliasesCommand(_mine.Id, [alias]), Token);
}
