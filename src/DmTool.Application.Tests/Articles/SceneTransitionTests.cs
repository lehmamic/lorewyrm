using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.SetSceneTransitions;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Articles.Queries.ListSceneTransitions;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Testing;

namespace DmTool.Application.Tests.Articles;

public sealed class SceneTransitionTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task ConnectsScenesAcrossPlotsAndFreeScenes()
    {
        var campaign = SeedCampaign();
        var road = Seed(campaign, "Road", parent: Seed(campaign, "Act one", ArticleCategory.Plot));
        var harbour = Seed(campaign, "Harbour", parent: Seed(campaign, "Act two", ArticleCategory.Plot));
        var dream = Seed(campaign, "Dream");

        var response = await Set(road, new(harbour.Id, "if they flee"), new(dream.Id, null));
        var links = await List(campaign);

        Assert.Equal(["Harbour", "Dream"], response.Transitions.Select(transition => transition.Target.Name));
        Assert.Equal(["if they flee", null], response.Transitions.Select(transition => transition.Condition));
        Assert.Equal(
            [
                new SceneLinkResponse(road.Id.Value, harbour.Id.Value, "if they flee"),
                new SceneLinkResponse(road.Id.Value, dream.Id.Value, null),
            ],
            links);
    }

    [Fact]
    public async Task HidesADeletedTargetAndBringsItBackWithTheTarget()
    {
        var campaign = SeedCampaign();
        var (road, camp, harbour) = (Seed(campaign, "Road"), Seed(campaign, "Camp"), Seed(campaign, "Harbour"));
        await Set(road, new(camp.Id, "at night"), new(harbour.Id, null));
        camp.Delete(WorldFactory.CreatedAt);

        var response = await Set(road, new SceneTransitionData(harbour.Id, null));

        Assert.Equal("Harbour", Assert.Single(response.Transitions).Target.Name);
        Assert.Single(await List(campaign));

        camp.Restore(WorldFactory.CreatedAt);
        Assert.Contains(
            new SceneLinkResponse(road.Id.Value, camp.Id.Value, "at night"), await List(campaign));
    }

    [Fact]
    public async Task RejectsTargetsThatDoNotExistInTheCampaign()
    {
        var campaign = SeedCampaign();
        var road = Seed(campaign, "Road");
        var foreign = Seed(SeedCampaign(), "Elsewhere");

        await Assert.ThrowsAsync<ReferenceNotFoundException>(async () =>
            await Set(road, new SceneTransitionData(ArticleId.New(), null)));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(async () =>
            await Set(road, new SceneTransitionData(foreign.Id, null)));
    }

    [Fact]
    public async Task UpdatingAnArticleChangesTransitionsOnlyWhenTheyAreSent()
    {
        var campaign = SeedCampaign();
        var (road, camp) = (Seed(campaign, "Road"), Seed(campaign, "Camp"));
        await Set(road, new SceneTransitionData(camp.Id, "at night"));

        var kept = await Update(road, null);
        Assert.Equal("at night", Assert.Single(kept.Transitions).Condition);

        var changed = await Update(road, [new SceneTransitionData(camp.Id, "at dawn")]);
        Assert.Equal("at dawn", Assert.Single(changed.Transitions).Condition);

        var cleared = await Update(road, []);
        Assert.Empty(cleared.Transitions);
    }

    [Fact]
    public async Task KeepsTheSceneGraphFromPlayers()
    {
        var gameMaster = UserId.New();
        var world = _context.Has(WorldFactory.Own(gameMaster));
        var started = CampaignFactory.Start(world, gameMaster);
        var campaign = _context.Has(WithPlayer(started, _context.SignedIn));
        var (road, camp) = (Seed(campaign, "Road"), Seed(campaign, "Camp"));
        road.ReplaceTransitions([(camp, null)], [], WorldFactory.CreatedAt);

        Assert.Empty(await List(campaign));
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Set(road));
        Assert.Single(road.Transitions);
    }

    private Campaign SeedCampaign() =>
        _context.Has(CampaignFactory.Start(_context.Has(WorldFactory.Own(_context.SignedIn)), _context.SignedIn));

    private Article Seed(
        Campaign campaign, string name, ArticleCategory category = ArticleCategory.Scene, Article? parent = null) =>
        _context.Articles.Seed(ArticleFactory.InCampaign(campaign, name, category, parent));

    private async Task<ArticleResponse> Set(Article scene, params SceneTransitionData[] transitions) =>
        await new SetSceneTransitionsCommandHandler(_context.Articles, _context.Scopes, _context.ArticleResponses, _context.Policy, _context.Clock)
            .Handle(new SetSceneTransitionsCommand(scene.Id, transitions), Token);

    private async Task<ArticleResponse> Update(Article scene, IReadOnlyList<SceneTransitionData>? transitions) =>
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
                    scene.Id, scene.Text().Name, scene.Category, scene.Status, null, "New text", scene.ParentId, [], transitions),
                Token);

    private async Task<IReadOnlyList<SceneLinkResponse>> List(Campaign campaign) =>
        await new ListSceneTransitionsQueryHandler(_context.Articles, _context.Campaigns, _context.Policy)
            .Handle(new ListSceneTransitionsQuery(campaign.Id), Token);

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
}
