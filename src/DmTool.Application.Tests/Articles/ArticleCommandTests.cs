using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.CreateArticle;
using DmTool.Application.Articles.Commands.DeleteArticle;
using DmTool.Application.Articles.Commands.ReorderArticles;
using DmTool.Application.Articles.Commands.RestoreArticle;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Articles.Queries.ListCampaignArticles;
using DmTool.Application.Articles.Queries.ListWorldArticles;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;

namespace DmTool.Application.Tests.Articles;

public sealed class ArticleCommandTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task AContributorWritesTheWorldWiki()
    {
        var owner = UserId.New();
        var world = _context.Has(WithContributor(WorldFactory.Own(owner), _context.SignedIn));

        var created = await Create(new CreateArticleCommand(world.Id, null, "Port Lantern", ArticleCategory.Settlement, null, null));
        var updated = await Update(Command(created, content: "# Port Lantern", status: ArticleStatus.Stub));

        Assert.True(created.ViewerCanEdit);
        Assert.Equal(world.Id.Value, created.WorldId);
        Assert.Null(created.CampaignId);
        Assert.Equal("# Port Lantern", updated.Content);
        Assert.Equal(ArticleStatus.Stub, updated.Status);
    }

    [Fact]
    public async Task HidesTheWikiFromNonMembers()
    {
        var world = _context.Has(WorldFactory.Own(UserId.New()));
        var article = _context.Articles.Seed(ArticleFactory.InWorld(world));

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await new GetArticleQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
                .Handle(new GetArticleQuery(article.Id), Token));
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await Create(new CreateArticleCommand(world.Id, null, "Port Lantern", ArticleCategory.Settlement, null, null)));
    }

    [Fact]
    public async Task KeepsCampaignArticlesFromPlayers()
    {
        var gameMaster = UserId.New();
        var world = _context.Has(WorldFactory.Own(gameMaster));
        var campaign = _context.Has(WithPlayer(CampaignFactory.Start(world, gameMaster), _context.SignedIn));
        var article = _context.Articles.Seed(ArticleFactory.InCampaign(campaign));

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await new GetArticleQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
                .Handle(new GetArticleQuery(article.Id), Token));
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await Create(new CreateArticleCommand(null, campaign.Id, "Twist", ArticleCategory.Plot, null, null)));
        Assert.Empty(await new ListCampaignArticlesQueryHandler(_context.Articles, _context.Campaigns, _context.ArticleResponses, _context.Policy)
            .Handle(new ListCampaignArticlesQuery(campaign.Id), Token));
    }

    [Fact]
    public async Task KeepsCampaignArticlesFromWorldContributorsWhoAreNoGameMasters()
    {
        var gameMaster = UserId.New();
        var world = _context.Has(WithContributor(WorldFactory.Own(gameMaster), _context.SignedIn));
        var campaign = _context.Has(CampaignFactory.Start(world, gameMaster));
        var article = _context.Articles.Seed(ArticleFactory.InCampaign(campaign));

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await new GetArticleQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
                .Handle(new GetArticleQuery(article.Id), Token));
    }

    [Fact]
    public async Task AGameMasterWritesCampaignArticlesThatReferenceTheWiki()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var campaign = _context.Has(CampaignFactory.Start(world, _context.SignedIn));
        var town = _context.Articles.Seed(ArticleFactory.InWorld(world));

        var villain = await Create(new CreateArticleCommand(null, campaign.Id, "Captain Vex", ArticleCategory.Person, null, null));
        var updated = await Update(Command(villain, references: [new ArticleReferenceData(ArticleReferenceFields.Location, town.Id)]));

        Assert.Equal(campaign.Id.Value, villain.CampaignId);
        var reference = Assert.Single(updated.References);
        Assert.Equal("Port Lantern", reference.Target.Name);
        Assert.Null(reference.Target.CampaignId);
        Assert.Single(await new ListCampaignArticlesQueryHandler(_context.Articles, _context.Campaigns, _context.ArticleResponses, _context.Policy)
            .Handle(new ListCampaignArticlesQuery(campaign.Id), Token));
    }

    [Fact]
    public async Task ANewArticleIsStoredWithEverythingItsFormHolds()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var campaign = _context.Has(CampaignFactory.Start(world, _context.SignedIn));
        var town = _context.Articles.Seed(ArticleFactory.InWorld(world));

        var villain = await Create(new CreateArticleCommand(
            null, campaign.Id, "Captain Vex", ArticleCategory.Person, null, null,
            Content: "A smuggler.",
            Details: new ArticleDetailsData(
                [new ArticleReferenceData(ArticleReferenceFields.Location, town.Id)],
                Npc: new NpcDetailsData("Scarred", null, null, null, null, null),
                Aliases: ["The Gull"],
                Role: "Captain")));

        Assert.Equal(("A smuggler.", "Captain", "Scarred"), (villain.Content, villain.Role, villain.Npc!.Appearance));
        Assert.Equal(["The Gull"], villain.Aliases);
        Assert.Equal("Port Lantern", Assert.Single(villain.References).Target.Name);
    }

    [Fact]
    public async Task ANewArticleWithAnUnusableDetailIsNotStored()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var campaign = _context.Has(CampaignFactory.Start(world, _context.SignedIn));
        var secret = _context.Articles.Seed(ArticleFactory.InCampaign(campaign, "Hidden Port", ArticleCategory.Settlement));

        await Assert.ThrowsAsync<DomainException>(async () =>
            await Create(new CreateArticleCommand(
                world.Id, null, "Mira", ArticleCategory.Person, null, null,
                Details: new ArticleDetailsData([new ArticleReferenceData(ArticleReferenceFields.Location, secret.Id)]))));

        Assert.Empty(await new ListWorldArticlesQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
            .Handle(new ListWorldArticlesQuery(world.Id), Token));
    }

    [Fact]
    public async Task AWorldArticleCannotReferenceACampaignArticle()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var campaign = _context.Has(CampaignFactory.Start(world, _context.SignedIn));
        var secret = _context.Articles.Seed(ArticleFactory.InCampaign(campaign, "Hidden Port", ArticleCategory.Settlement));
        var person = _context.Articles.Seed(ArticleFactory.InWorld(world, "Mira", ArticleCategory.Person));

        await Assert.ThrowsAsync<DomainException>(async () =>
            await Update(Command(person, references: [new ArticleReferenceData(ArticleReferenceFields.Location, secret.Id)])));
    }

    [Fact]
    public async Task RejectsACycleThroughTheParent()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var root = _context.Articles.Seed(ArticleFactory.InWorld(world, "Coast", ArticleCategory.Geography));
        var child = _context.Articles.Seed(ArticleFactory.InWorld(world, parent: root));

        await Assert.ThrowsAsync<DomainException>(async () =>
            await Update(Command(root, parentId: child.Id)));
    }

    [Fact]
    public async Task ReordersTheSiblingsOfOneParent()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var first = _context.Articles.Seed(ArticleFactory.InWorld(world, "A"));
        var second = _context.Articles.Seed(ArticleFactory.InWorld(world, "B"));
        _context.Articles.Seed(ArticleFactory.InWorld(world, "Child", parent: first));

        var ordered = await Reorder(new ReorderArticlesCommand(world.Id, null, null, [second.Id, first.Id]));

        Assert.Equal(["B", "A"], ordered.Select(article => article.Name));
        Assert.Equal(0, second.Order);
        Assert.Equal(1, first.Order);
    }

    [Fact]
    public async Task ChildrenOfADeletedArticleMoveToTheTopLevel()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var parent = _context.Articles.Seed(ArticleFactory.InWorld(world, "Coast", ArticleCategory.Geography));
        var child = _context.Articles.Seed(ArticleFactory.InWorld(world, parent: parent));

        await new DeleteArticleCommandHandler(_context.Articles, _context.Scopes, _context.Policy, _context.Clock)
            .Handle(new DeleteArticleCommand(parent.Id), Token);
        var ordered = await Reorder(new ReorderArticlesCommand(world.Id, null, null, [child.Id]));

        Assert.Equal([child.Id.Value], ordered.Select(article => article.Id));

        var restored = await new RestoreArticleCommandHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy, _context.Clock)
            .Handle(new RestoreArticleCommand(parent.Id), Token);
        Assert.Equal("Coast", restored.Name);
        Assert.Equal(2, (await new ListWorldArticlesQueryHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy)
            .Handle(new ListWorldArticlesQuery(world.Id), Token)).Count);
    }

    [Fact]
    public async Task KeepsTheStoredParentWhenItIsDeleted()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var parent = _context.Articles.Seed(ArticleFactory.InWorld(world, "Coast", ArticleCategory.Geography));
        var child = _context.Articles.Seed(ArticleFactory.InWorld(world, parent: parent));
        await Delete(parent.Id);

        var updated = await Update(Command(child, parentId: parent.Id));

        Assert.Equal(parent.Id.Value, updated.ParentId);
        Assert.Equal(parent.Id, child.ParentId);
    }

    [Fact]
    public async Task KeepsWorldReferencesAGameMasterWithoutTheWorldCannotSee()
    {
        var otherGameMaster = UserId.New();
        var world = _context.Has(WorldFactory.Own(otherGameMaster));
        var campaign = _context.Has(WithGameMaster(CampaignFactory.Start(world, otherGameMaster), _context.SignedIn));
        var town = _context.Articles.Seed(ArticleFactory.InWorld(world));
        var villain = _context.Articles.Seed(ArticleFactory.InCampaign(campaign, "Captain Vex", ArticleCategory.Person));
        villain.ReplaceReferences([(ArticleReferenceFields.Location, town)], WorldFactory.CreatedAt);

        var updated = await Update(Command(villain));

        Assert.Empty(updated.References);
        var reference = Assert.Single(villain.References);
        Assert.Equal(town.Id, reference.Target);
    }

    [Fact]
    public async Task AFormerNameReplacesAHiddenWorldReferenceInsteadOfDoublingIt()
    {
        var otherGameMaster = UserId.New();
        var world = _context.Has(WorldFactory.Own(otherGameMaster));
        var campaign = _context.Has(WithGameMaster(CampaignFactory.Start(world, otherGameMaster), _context.SignedIn));
        var villain = _context.Articles.Seed(ArticleFactory.InCampaign(campaign, "Captain Vex", ArticleCategory.Person));
        var hiddenGuild = _context.Articles.Seed(ArticleFactory.InWorld(world, "Guild", ArticleCategory.Organisation));
        var hiddenTown = _context.Articles.Seed(ArticleFactory.InWorld(world));
        var gang = _context.Articles.Seed(ArticleFactory.InCampaign(campaign, "Gang", ArticleCategory.Organisation));
        villain.ReplaceReferences(
            [(ArticleReferenceFields.Faction, hiddenGuild), (ArticleReferenceFields.Location, hiddenTown)],
            WorldFactory.CreatedAt);

        await Update(Command(villain, references: [new("affiliation", gang.Id)]));

        Assert.Equal(
            [new(ArticleReferenceFields.Faction, gang.Id), new(ArticleReferenceFields.Location, hiddenTown.Id)],
            villain.References);
    }

    [Fact]
    public async Task FormerFieldNamesAreStoredAsCurrentOnesWhichWin()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var person = _context.Articles.Seed(ArticleFactory.InWorld(world, "Mira", ArticleCategory.Person));
        var town = _context.Articles.Seed(ArticleFactory.InWorld(world));
        var guild = _context.Articles.Seed(ArticleFactory.InWorld(world, "Guild", ArticleCategory.Organisation));
        var order = _context.Articles.Seed(ArticleFactory.InWorld(world, "Order", ArticleCategory.Religion));

        var updated = await Update(Command(
            person, references: [new("affiliation", guild.Id), new("residence", town.Id), new("faction", order.Id)]));

        Assert.Equal(
            [("location", town.Id.Value), ("faction", order.Id.Value)],
            updated.References.Select(reference => (reference.Field, reference.Target.Id)));
    }

    [Fact]
    public async Task AFormerRoleReferenceBecomesTextAndASentRoleWins()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var person = _context.Articles.Seed(ArticleFactory.InWorld(world, "Mira", ArticleCategory.Person));
        var captain = _context.Articles.Seed(ArticleFactory.InWorld(world, "Captain", ArticleCategory.Profession));
        var command = Command(person, references: [new("role", captain.Id)]);

        var taken = await Update(command);
        Assert.Equal("Captain", taken.Role);
        Assert.Empty(taken.References);

        Assert.Equal("Spy", (await Update(command with { Role = "Spy" })).Role);
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() =>
            Update(command with { References = [new("role", ArticleId.New())] }));
    }

    [Fact]
    public async Task ALeftOutRoleStaysAndAnEmptyOneIsRemoved()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var person = _context.Articles.Seed(ArticleFactory.InWorld(world, "Mira", ArticleCategory.Person));

        Assert.Equal("Spy", (await Update(Command(person) with { Role = "Spy" })).Role);
        Assert.Equal("Spy", (await Update(Command(person))).Role);
        Assert.Null((await Update(Command(person) with { Role = "" })).Role);
    }

    [Fact]
    public async Task RestoringAnArticleUnderItsFormerChildMovesItToTheTopLevel()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var top = _context.Articles.Seed(ArticleFactory.InWorld(world, "Coast", ArticleCategory.Geography));
        var middle = _context.Articles.Seed(ArticleFactory.InWorld(world, "Bay", ArticleCategory.Geography, top));
        var bottom = _context.Articles.Seed(ArticleFactory.InWorld(world, "Port", parent: middle));
        await Delete(middle.Id);
        await Update(Command(top, parentId: bottom.Id));

        var restored = await new RestoreArticleCommandHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy, _context.Clock)
            .Handle(new RestoreArticleCommand(middle.Id), Token);

        Assert.Null(restored.ParentId);
        Assert.Equal(bottom.Id, top.ParentId);
        Assert.Equal(middle.Id, bottom.ParentId);
    }

    [Fact]
    public async Task RejectsASourceKeyThatALiveArticleOfTheScopeHas()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        _context.Articles.Seed(ArticleFactory.InWorld(world, sourceKey: "world/port"));

        await Assert.ThrowsAsync<ConflictException>(async () => await Create(WithSourceKey(world, " world/port ")));
        Assert.Equal("world/coast", (await Create(WithSourceKey(world, "world/coast"))).SourceKey);
    }

    [Fact]
    public async Task AllowsTheSourceKeyOfAnotherScopeOrOfADeletedArticle()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var campaign = _context.Has(CampaignFactory.Start(world, _context.SignedIn));
        _context.Articles.Seed(ArticleFactory.InCampaign(campaign, sourceKey: "world/port"));
        var deleted = _context.Articles.Seed(ArticleFactory.InWorld(world, sourceKey: "world/port"));
        await Delete(deleted.Id);

        Assert.Equal("world/port", (await Create(WithSourceKey(world, "world/port"))).SourceKey);
    }

    [Fact]
    public async Task RejectsRestoringAnArticleWhoseSourceKeyIsTaken()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        var deleted = _context.Articles.Seed(ArticleFactory.InWorld(world, sourceKey: "world/port"));
        await Delete(deleted.Id);
        var successor = await Create(WithSourceKey(world, "world/port"));

        await Assert.ThrowsAsync<ConflictException>(async () => await Restore(deleted.Id));
        Assert.True(deleted.IsDeleted);

        await Delete(ArticleId.From(successor.Id));
        await Restore(deleted.Id);
        Assert.False(deleted.IsDeleted);
        Assert.Equal("world/port", (await Restore(deleted.Id)).SourceKey);
    }

    private async Task<ArticleResponse> Restore(ArticleId id) =>
        await new RestoreArticleCommandHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy, _context.Clock)
            .Handle(new RestoreArticleCommand(id), Token);

    private static CreateArticleCommand WithSourceKey(World world, string sourceKey) =>
        new(world.Id, null, "Port Lantern", ArticleCategory.Settlement, null, null, sourceKey);

    private static World WithContributor(World world, UserId contributor) =>
        new(
            world.Id,
            world.Name,
            world.Kind,
            world.Setting,
            world.Description,
            world.SettingNotes,
            world.Appearance,
            world.Members.With(contributor, WorldRole.Contributor),
            world.CreatedAt,
            world.UpdatedAt,
            world.DeletedAt);

    private static Campaign WithPlayer(Campaign campaign, UserId player) =>
        new(
            campaign.Id,
            campaign.WorldId,
            campaign.Kind,
            campaign.Name,
            campaign.Pitch,
            campaign.RuleSystemId,
            campaign.RuleSystemMajor,
            campaign.StartLevel,
            campaign.Party,
            campaign.Rhythm,
            campaign.Appearance,
            campaign.Members.With(player, CampaignRole.Player),
            campaign.CreatedAt,
            campaign.UpdatedAt,
            campaign.DeletedAt);

    private static Campaign WithGameMaster(Campaign campaign, UserId gameMaster) =>
        new(
            campaign.Id,
            campaign.WorldId,
            campaign.Kind,
            campaign.Name,
            campaign.Pitch,
            campaign.RuleSystemId,
            campaign.RuleSystemMajor,
            campaign.StartLevel,
            campaign.Party,
            campaign.Rhythm,
            campaign.Appearance,
            campaign.Members.With(gameMaster, CampaignRole.GameMaster),
            campaign.CreatedAt,
            campaign.UpdatedAt,
            campaign.DeletedAt);

    private static UpdateArticleCommand Command(
        ArticleResponse article,
        string? content = null,
        ArticleStatus status = ArticleStatus.Draft,
        IReadOnlyList<ArticleReferenceData>? references = null) =>
        new(
            ArticleId.From(article.Id),
            article.Name,
            article.Category,
            status,
            article.Summary,
            content,
            article.ParentId is { } parentId ? ArticleId.From(parentId) : null,
            references ?? []);

    private static UpdateArticleCommand Command(
        Article article, ArticleId? parentId = null, IReadOnlyList<ArticleReferenceData>? references = null) =>
        new(article.Id, article.Text().Name, article.Category, article.Status, article.Text().Summary, null, parentId, references ?? []);

    private async Task<ArticleResponse> Create(CreateArticleCommand command) =>
        await new CreateArticleCommandHandler(
            _context.Articles,
            _context.Scopes,
            _context.ArticleDetails,
            _context.ArticleResponses,
            _context.Policy,
            _context.Readers,
            _context.Clock)
            .Handle(command, Token);

    private async Task<ArticleResponse> Update(UpdateArticleCommand command) =>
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
            .Handle(command, Token);

    private async Task Delete(ArticleId id) =>
        await new DeleteArticleCommandHandler(_context.Articles, _context.Scopes, _context.Policy, _context.Clock)
            .Handle(new DeleteArticleCommand(id), Token);

    private async Task<IReadOnlyList<ArticleSummaryResponse>> Reorder(ReorderArticlesCommand command) =>
        await new ReorderArticlesCommandHandler(_context.Articles, _context.Scopes, _context.Policy, _context.Readers, _context.Clock)
            .Handle(command, Token);
}
