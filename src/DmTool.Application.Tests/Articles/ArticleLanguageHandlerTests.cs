using System.Text.Json;
using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.CreateArticle;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Articles.Queries.ListArticleTexts;
using DmTool.Application.Articles.Queries.ListCampaignArticles;
using DmTool.Application.Articles.Queries.ListCampaignNpcs;
using DmTool.Application.Links.Queries.ListCampaignLinkTargets;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Articles;

public sealed class ArticleLanguageHandlerTests
{
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly World _world;
    private readonly Campaign _campaign;
    private readonly Article _npc;

    public ArticleLanguageHandlerTests()
    {
        _world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(_world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player)));
        _context.SignedIn = _gameMaster;

        _npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Toll Keeper", ArticleCategory.Person));
        _npc.Update(ContentLanguage.German, "Zollwart", ArticleCategory.Person, null, "Zählt Münzen", "# Zoll", Later);
        _npc.ChangeRole(ContentLanguage.German, "Spitzelrolle", Later);
        _npc.ChangeNpcTexts(ContentLanguage.English, new NpcTexts("Tall", null, null, null, null, "Takes bribes"), Later);
        _npc.ChangeNpcTexts(ContentLanguage.German, new NpcTexts("Groß", null, null, null, null, "Bestechlich"), Later);
        _npc.ChangeStatus(ArticleStatus.Published, Later);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData("de-DE", null, "Zollwart", "de")]
    [InlineData("en", null, "Toll Keeper", "en")]
    [InlineData(null, null, "Toll Keeper", "en")]
    [InlineData("de", "en", "Toll Keeper", "en")]
    public async Task AnArticleIsShownInTheAskedLanguageElseThatOfTheUser(
        string? locale, string? asked, string name, string language)
    {
        Reads(_gameMaster, locale);

        var shown = await GetAsync(asked);

        Assert.Equal((name, language), (shown.Name, shown.Language));
        Assert.Equal(["de", "en"], shown.Languages);
    }

    [Fact]
    public async Task APlayerGetsNoSecretInAnyLanguage()
    {
        _context.SignedIn = _player;
        Reads(_player, "en");

        var english = await GetAsync(null);
        var german = await GetAsync("de");
        var texts = await new ListArticleTextsQueryHandler(_context.Articles, _context.Scopes, _context.Policy)
            .Handle(new ListArticleTextsQuery(_npc.Id), Token);
        var listed = await new ListCampaignArticlesQueryHandler(
                _context.Articles, _context.Campaigns, _context.ArticleResponses, _context.Policy)
            .Handle(new ListCampaignArticlesQuery(_campaign.Id), Token);

        Assert.Equal(("Tall", "Groß"), (english.Npc!.Appearance, german.Npc!.Appearance));
        Assert.Null(english.Npc.Secret);
        Assert.Null(german.Npc.Secret);
        Assert.Empty(texts);
        Assert.Equal(["Zollwart", "Zählt Münzen"], Assert.Single(listed).SearchTexts);
        Assert.Equal(["de", "en"], Assert.Single(listed).Languages);
        var sent = JsonSerializer.Serialize(new object[] { english, german, listed });
        Assert.DoesNotContain("Bestechlich", sent, StringComparison.Ordinal);
        Assert.DoesNotContain("Takes bribes", sent, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(true, new[] { "Zollwart", "Zählt Münzen", "Spion" })]
    [InlineData(false, new[] { "Zollwart", "Zählt Münzen" })]
    public async Task TheNpcListFindsARoleOfTheOtherLanguageUnlessItsTitleIsHidden(bool isGameMaster, string[] found)
    {
        var title = _context.Articles.Seed(
            ArticleFactory.InWorld(_world, "Spion", ArticleCategory.Profession));
        _npc.TakeRoleFrom(ContentLanguage.German, title, Later);
        var user = isGameMaster ? _gameMaster : _player;
        _context.SignedIn = user;
        Reads(user, "en");

        var npcs = await new ListCampaignNpcsQueryHandler(
                _context.Articles,
                _context.Campaigns,
                _context.Characters,
                _context.CharacterAccess,
                _context.Scopes,
                _context.Policy,
                _context.Readers)
            .Handle(new ListCampaignNpcsQuery(_campaign.Id), Token);

        Assert.Equal(found, Assert.Single(npcs).SearchTexts);
    }

    [Fact]
    public async Task AGameMasterEditsTheTextsOfEveryLanguage()
    {
        var texts = await new ListArticleTextsQueryHandler(_context.Articles, _context.Scopes, _context.Policy)
            .Handle(new ListArticleTextsQuery(_npc.Id), Token);

        Assert.Equal([("de", "Bestechlich"), ("en", "Takes bribes")], texts.Select(text => (text.Language, text.Npc!.Secret!)));
    }

    [Fact]
    public async Task ASearchFindsTheNamesOfTheOtherLanguages()
    {
        _npc.ChangeAliases(ContentLanguage.German, ["Der Schlagbaum"], Later);

        var target = Assert.Single(
            await new ListCampaignLinkTargetsQueryHandler(
                    _context.Campaigns, _context.Articles, _context.Characters, _context.Statblocks,
                    _context.Scopes, _context.CharacterAccess, _context.Policy, _context.Readers)
                .Handle(new ListCampaignLinkTargetsQuery(_campaign.Id), Token),
            found => found.Id == _npc.Id.Value);

        Assert.Equal("Toll Keeper", target.Name);
        Assert.Empty(target.Aliases);
        Assert.Equal(["Zollwart", "Der Schlagbaum"], target.SearchTexts);
        Assert.Equal(
            [("de", "Zollwart", "Der Schlagbaum"), ("en", "Toll Keeper", "")],
            target.Texts.Select(text => (text.Language, text.Name, string.Join(", ", text.Aliases))));
    }

    [Fact]
    public async Task ANewArticleIsWrittenInTheLanguageOfTheUser()
    {
        Reads(_gameMaster, "de");

        var created = await CreateAsync(new CreateArticleCommand(
            null, _campaign.Id, "Fähre", ArticleCategory.Plot, null, null,
            OtherTexts: [new ArticleTextData("en", "Ferry")]));

        Assert.Equal(("Fähre", "de"), (created.Name, created.Language));
        Assert.Equal(["de", "en"], created.Languages);
    }

    [Theory]
    [InlineData(true, "Neuer Name", "de")]
    [InlineData(false, "Neuer Name", "de,en")]
    public async Task ASaveThatNamesNoLanguageWritesTheShownTextOnlyForClientsThatKnowNone(
        bool keepsShownLanguage, string name, string languages)
    {
        var ferry = _context.Articles.Seed(Article.Create(
            ContentLanguage.German, _npc.Scope, "Fähre", ArticleCategory.Plot, null, null, WorldFactory.CreatedAt));
        Reads(_gameMaster, "en");

        await UpdateAsync(new UpdateArticleCommand(
            ferry.Id, name, ArticleCategory.Plot, null, null, null, null, [], KeepsShownLanguage: keepsShownLanguage));

        var stored = (await _context.Articles.FindByIdAsync(ferry.Id, Token))!;
        Assert.Equal(languages, string.Join(",", stored.Texts.Select(text => text.Language.Value).Order()));
        Assert.Equal(name, stored.TextFor(ContentLanguage.English).Name);
    }

    private void Reads(UserId user, string? locale)
    {
        var preferences = UserPreferences.For(user);
        preferences.Change(null, locale, null, null, null, Later);
        _context.Preferences.FindAsync(user, Arg.Any<CancellationToken>()).Returns(preferences);
    }

    private async Task<ArticleResponse> GetAsync(string? language) =>
        await new GetArticleQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
            .Handle(new GetArticleQuery(_npc.Id, language), Token);

    private async Task<ArticleResponse> CreateAsync(CreateArticleCommand command) =>
        await new CreateArticleCommandHandler(
                _context.Articles, _context.Scopes, _context.ArticleDetails, _context.ArticleResponses, _context.Policy,
                _context.Readers, _context.Clock)
            .Handle(command, Token);

    private async Task UpdateAsync(UpdateArticleCommand command) =>
        await new UpdateArticleCommandHandler(
                _context.Articles, _context.Scopes, _context.ArticleDetails, _context.NpcReferences, _context.NpcFightMaximums,
                _context.ArticleResponses, _context.Policy, _context.Readers, _context.Clock)
            .Handle(command, Token);
}
