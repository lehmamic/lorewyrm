using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Articles.Queries.GetNpcCompanion;
using DmTool.Application.Articles.Queries.ListCampaignNpcs;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.AddNpcToGroup;
using DmTool.Application.Characters.Commands.AnswerNpcReturn;
using DmTool.Application.Characters.Commands.RestoreCharacter;
using DmTool.Application.Characters.Commands.ReturnCharacterToNpc;
using DmTool.Application.Characters.Commands.WithdrawNpcReturn;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Application.Characters.Queries.ListCampaignCharacters;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using NSubstitute.ExceptionExtensions;

namespace DmTool.Application.Tests.Characters;

public sealed class NpcCompanionTests
{
    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly UserId _otherPlayer = UserId.New();
    private readonly Campaign _campaign;
    private readonly Article _article;
    private readonly Character _vex;

    public NpcCompanionTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster)
                .With(_player, CampaignRole.Player)
                .With(_otherPlayer, CampaignRole.Player)));
        _article = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Captain Vex", ArticleCategory.Person));
        _vex = Sheet();
        _article.ChangeNpc(NpcDetails.Empty.WithStatblock(NpcStatblock.OfCharacter(_vex.Id)), WorldFactory.CreatedAt);
        _context.SignedIn = _gameMaster;
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private NpcReturn NpcReturn => new(_context.Characters, _context.Articles);

    [Fact]
    public async Task TheNpcIsInOnlyOneListInBothDirections()
    {
        Assert.Equal((1, 0), await CountAsync());

        var joined = await AddAsync();

        Assert.Equal((_vex.Id.Value, null, true, true), (joined.Id, joined.OwnerId, joined.IsCompanion, joined.ViewerCanMakeNpc));
        Assert.Equal((0, 1), await CountAsync());
        Assert.Equal(_vex.Id, _article.Npc!.Statblock!.Value.Value.CharacterId);
        Assert.Equal(_vex.Id.Value, (await CompanionAsync())!.Id);

        var back = await ReturnAsync();

        Assert.Equal((_vex.Id.Value, _article.Id.Value, false), (back.Id, back.NpcArticleId, back.IsCompanion));
        Assert.Equal((1, 0), await CountAsync());
        Assert.Null(await CompanionAsync());
    }

    [Fact]
    public async Task ThePlayerGetsTheCharacterButTheArticleOnlyWhenItIsPublished()
    {
        await AddAsync(_player);
        _context.SignedIn = _player;

        var hidden = await GetAsync();
        Assert.Equal((true, true, null, false), (hidden.ViewerIsOwner, hidden.IsCompanion, hidden.CompanionArticleId, hidden.ViewerCanMakeNpc));
        await Assert.ThrowsAsync<ResourceNotFoundException>(CompanionAsync);

        Publish();

        Assert.Equal(_article.Id.Value, (await GetAsync()).CompanionArticleId);
        Assert.Equal(_vex.Id.Value, (await CompanionAsync())!.Id);
        Assert.Equal((0, 1), await CountAsync());

        _context.SignedIn = _otherPlayer;
        Assert.False((await CompanionAsync())!.ViewerCanEdit);
        Assert.Equal((0, 1), await CountAsync());
    }

    [Fact]
    public async Task ACompanionWithoutAPlayerStaysAnNpcForThePlayers()
    {
        await AddAsync();
        Publish();
        _context.SignedIn = _player;

        Assert.Null(await CompanionAsync());
        Assert.Equal((1, 0), await CountAsync());
    }

    [Fact]
    public async Task OnlyThePlayerAndTheGameMasterSeeTheRequestForTheReturn()
    {
        await AddAsync(_player);
        await ReturnAsync();

        _context.SignedIn = _otherPlayer;

        Assert.Null((await GetAsync()).NpcReturnRequestedAt);
    }

    [Fact]
    public async Task ThePlayerAgreesBeforeTheirCharacterBecomesAnNpc()
    {
        await AddAsync(_player);

        var asked = await ReturnAsync();
        Assert.Equal((_player.Value, true), (asked.OwnerId, asked.NpcReturnRequestedAt is not null));
        await Assert.ThrowsAsync<DomainException>(() => AnswerAsync(agrees: true));
        Assert.Null((await WithdrawAsync()).NpcReturnRequestedAt);

        await ReturnAsync();
        _context.SignedIn = _player;
        Assert.Null((await AnswerAsync(agrees: false))!.NpcReturnRequestedAt);

        _context.SignedIn = _gameMaster;
        await ReturnAsync();
        _context.SignedIn = _player;
        Assert.Null(await AnswerAsync(agrees: true));
        await Assert.ThrowsAsync<ResourceNotFoundException>(GetAsync);

        _context.SignedIn = _gameMaster;
        Assert.Equal((1, 0), await CountAsync());
    }

    [Fact]
    public async Task OnlyTheGameMasterConverts()
    {
        Publish();
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => AddAsync(_player));

        _context.SignedIn = _gameMaster;
        await AddAsync(_player);
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<AccessDeniedException>(ReturnAsync);
        await Assert.ThrowsAsync<AccessDeniedException>(WithdrawAsync);
        _context.SignedIn = _otherPlayer;
        await Assert.ThrowsAsync<AccessDeniedException>(ReturnAsync);
        await Assert.ThrowsAsync<AccessDeniedException>(() => AnswerAsync(agrees: true));
    }

    [Fact]
    public async Task AnNpcWithoutACharacterOrForAStrangerIsRefused()
    {
        await Assert.ThrowsAsync<InvalidInputException>(() => AddAsync(UserId.New()));
        _article.ChangeNpc(
            NpcDetails.Empty.WithStatblock(NpcStatblock.OfEntry(CompendiumEntryId.From("dnd-2024:monster:cave-toad"), [])),
            WorldFactory.CreatedAt);

        var refused = await Assert.ThrowsAsync<InvalidInputException>(() => AddAsync());

        Assert.Contains("Create a character", refused.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task TheArticleKeepsTheCharacterWhileItAccompaniesTheGroup()
    {
        await AddAsync();

        await Assert.ThrowsAsync<InvalidInputException>(() => LinkAsync(null));
        Assert.Equal(_vex.Id.Value, (await LinkAsync(_vex.Id)).Npc!.Statblock!.CharacterId);
    }

    [Fact]
    public async Task ADeletedArticleIsRestoredBeforeTheCharacterReturns()
    {
        await AddAsync();
        _article.Delete(WorldFactory.CreatedAt);

        Assert.False((await GetAsync()).ViewerCanMakeNpc);
        await Assert.ThrowsAsync<InvalidInputException>(ReturnAsync);
        Assert.True(_vex.IsCompanion);
    }

    [Fact]
    public async Task ReturningLinksTheArticleAgain()
    {
        await AddAsync();
        _article.ChangeNpc(NpcDetails.Empty, WorldFactory.CreatedAt);

        await ReturnAsync();

        Assert.Equal(_vex.Id, _article.Npc!.Statblock!.Value.Value.CharacterId);
    }

    [Fact]
    public async Task ReturningCanBeTriedAgainWhenTheArticleCannotBeSaved()
    {
        await AddAsync();
        _article.ChangeNpc(NpcDetails.Empty, WorldFactory.CreatedAt);
        var articles = Substitute.For<IArticleRepository>();
        articles.FindByIdAsync(_article.Id, Token).Returns(_article);
        articles.UpdateAsync(_article, Token).ThrowsAsync(new ConcurrentChangeException());
        var characters = Substitute.For<ICharacterRepository>();

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => new NpcReturn(characters, articles)
            .SaveAsync(_vex, () => _vex.ReturnToNpc(_gameMaster, WorldFactory.CreatedAt), WorldFactory.CreatedAt, Token));

        await characters.DidNotReceive().UpdateAsync(Arg.Any<Character>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task AnNpcHasOnlyOneCharacterInTheGroup()
    {
        await AddAsync();
        _vex.Delete(WorldFactory.CreatedAt);
        var second = Sheet();
        _article.ChangeNpc(NpcDetails.Empty.WithStatblock(NpcStatblock.OfCharacter(second.Id)), WorldFactory.CreatedAt);

        await Assert.ThrowsAsync<InvalidInputException>(() => RestoreAsync());

        second.Delete(WorldFactory.CreatedAt);
        Assert.True((await RestoreAsync()).IsCompanion);

        await Assert.ThrowsAsync<InvalidInputException>(() => RestoreAsync(second));
        second.Restore(WorldFactory.CreatedAt);
        await Assert.ThrowsAsync<InvalidInputException>(() => AddAsync());
    }

    [Fact]
    public async Task TheArticleStaysAPersonWhileItsCharacterAccompaniesTheGroup()
    {
        await AddAsync();

        await Assert.ThrowsAsync<InvalidInputException>(() => LinkAsync(_vex.Id, ArticleCategory.Building));
        Assert.Equal(ArticleCategory.Person, _article.Category);
    }

    private Character Sheet()
    {
        var sheet = Character.StartForNpc(
            _article.Id, _campaign.Id, _campaign.RuleSystemId, "Captain Vex", "create", "class", """{"level":4}""",
            StateVersions.Current, WorldFactory.CreatedAt);
        sheet.CompleteWorkflow(WorldFactory.CreatedAt);
        _context.Characters.AddAsync(sheet, CancellationToken.None);
        return sheet;
    }

    private void Publish() => _article.ChangeStatus(ArticleStatus.Published, WorldFactory.CreatedAt);

    private async Task<(int Npcs, int Characters)> CountAsync() => (
        (await new ListCampaignNpcsQueryHandler(
                _context.Articles,
                _context.Campaigns,
                _context.Characters,
                _context.CharacterAccess,
                _context.Scopes,
                _context.Policy,
                _context.Readers)
            .Handle(new ListCampaignNpcsQuery(_campaign.Id), Token)).Count,
        (await new ListCampaignCharactersQueryHandler(
                _context.Campaigns, _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy)
            .Handle(new ListCampaignCharactersQuery(_campaign.Id), Token)).Count);

    private async Task<CharacterResponse> AddAsync(UserId? ownerId = null) =>
        await new AddNpcToGroupCommandHandler(
                _context.Articles, _context.Scopes, _context.Characters, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new AddNpcToGroupCommand(_article.Id, ownerId), Token);

    private async Task<CharacterResponse> ReturnAsync() =>
        await new ReturnCharacterToNpcCommandHandler(
                _context.Characters, _context.CharacterAccess, NpcReturn, _context.CharacterResponses, _context.CurrentUser,
                _context.Policy, _context.Clock)
            .Handle(new ReturnCharacterToNpcCommand(_vex.Id), Token);

    private async Task<CharacterResponse?> AnswerAsync(bool agrees) =>
        await new AnswerNpcReturnCommandHandler(
                _context.Characters, _context.CharacterAccess, NpcReturn, _context.CharacterResponses, _context.CurrentUser,
                _context.Policy, _context.Clock)
            .Handle(new AnswerNpcReturnCommand(_vex.Id, agrees), Token);

    private async Task<CharacterResponse> WithdrawAsync() =>
        await new WithdrawNpcReturnCommandHandler(
                _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new WithdrawNpcReturnCommand(_vex.Id), Token);

    private async Task<CharacterResponse> GetAsync() =>
        await new GetCharacterQueryHandler(
                _context.CharacterLoader(Substitute.For<IRuleEngine>()), _context.CharacterResponses, _context.Policy)
            .Handle(new GetCharacterQuery(_vex.Id), Token);

    private async Task<CharacterResponse?> CompanionAsync() =>
        await new GetNpcCompanionQueryHandler(
                _context.Articles, _context.Scopes, _context.Characters, _context.CharacterAccess, _context.CharacterResponses,
                _context.Policy)
            .Handle(new GetNpcCompanionQuery(_article.Id), Token);

    private async Task<CharacterResponse> RestoreAsync(Character? character = null) =>
        await new RestoreCharacterCommandHandler(
                _context.Characters, _context.Articles, _context.CharacterAccess, _context.CharacterSecrets, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new RestoreCharacterCommand((character ?? _vex).Id), Token);

    private async Task<ArticleResponse> LinkAsync(CharacterId? characterId, ArticleCategory category = ArticleCategory.Person) =>
        await new UpdateArticleCommandHandler(
                _context.Articles,
                _context.Scopes,
                _context.ArticleDetails,
                _context.NpcReferences,
                _context.NpcFightMaximums,
                _context.ArticleResponses,
                _context.Policy,
                _context.Readers,
                _context.Clock)
            .Handle(
                new UpdateArticleCommand(
                    _article.Id, _article.Text().Name, category, _article.Status, _article.Text().Summary, _article.Text().Content,
                    _article.ParentId, [],
                    Npc: new NpcDetailsData(Statblock: characterId is { } id ? new NpcStatblockData(CharacterId: id) : null)),
                Token);
}
