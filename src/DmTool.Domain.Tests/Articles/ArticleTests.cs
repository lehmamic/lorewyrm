using DmTool.Domain.Articles;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Articles;

public sealed class ArticleTests
{
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));
    private static readonly UserId Owner = UserId.New();
    private static readonly DmTool.Domain.Worlds.World World = WorldFactory.Own(Owner);

    [Fact]
    public void CreatesADraftWithTrimmedTexts()
    {
        var article = Article.Create(ContentLanguage.English, 
            ArticleScope.OfWorld(World.Id), "  Port Lantern ", ArticleCategory.Settlement, null, " Harbour town ", WorldFactory.CreatedAt);

        Assert.Equal("Port Lantern", article.Text().Name);
        Assert.Equal("Harbour town", article.Text().Summary);
        Assert.Equal(ArticleStatus.Draft, article.Status);
        Assert.Null(article.ParentId);
        Assert.Null(article.Order);
        Assert.Empty(article.References);
    }

    [Fact]
    public void RejectsAnEmptyName() =>
        Assert.Throws<DomainException>(() => ArticleFactory.InWorld(World, " "));

    [Fact]
    public void AllowsScenesOnlyInCampaigns()
    {
        var campaign = CampaignFactory.Start(World, Owner);

        Assert.Throws<DomainException>(() => ArticleFactory.InWorld(World, "Ambush", ArticleCategory.Scene));
        Assert.Equal(ArticleCategory.Scene, ArticleFactory.InCampaign(campaign, "Ambush", ArticleCategory.Scene).Category);
    }

    [Fact]
    public void BelongsOnlyToAParentOfTheSameScope()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var worldParent = ArticleFactory.InWorld(World, "Coast", ArticleCategory.Geography);

        Assert.Throws<DomainException>(() => ArticleFactory.InCampaign(campaign, parent: worldParent));
        Assert.Equal(worldParent.Id, ArticleFactory.InWorld(World, parent: worldParent).ParentId);
    }

    [Fact]
    public void RejectsACycle()
    {
        var root = ArticleFactory.InWorld(World, "Coast", ArticleCategory.Geography);
        var child = ArticleFactory.InWorld(World, "Port Lantern", parent: root);
        var grandchild = ArticleFactory.InWorld(World, "Old Lighthouse", ArticleCategory.Building, child);

        Assert.Throws<DomainException>(() => root.ChangeParent(grandchild, [child.Id, root.Id], Later));
        Assert.Throws<DomainException>(() => root.ChangeParent(root, [], Later));
    }

    [Fact]
    public void ChangingTheParentResetsTheOrder()
    {
        var first = ArticleFactory.InWorld(World, "Coast", ArticleCategory.Geography);
        var second = ArticleFactory.InWorld(World, "Hills", ArticleCategory.Geography);
        var article = ArticleFactory.InWorld(World, parent: first);
        article.MoveTo(3, Later);

        article.ChangeParent(second, [], Later);

        Assert.Equal(second.Id, article.ParentId);
        Assert.Null(article.Order);
    }

    [Fact]
    public void AcceptsReferencesOnlyThroughTheFieldsOfItsCategory()
    {
        var person = ArticleFactory.InWorld(World, "Mira", ArticleCategory.Person);
        var town = ArticleFactory.InWorld(World);

        person.ReplaceReferences([(ArticleReferenceFields.Location, town)], Later);

        Assert.Equal([new ArticleReference(ArticleReferenceFields.Location, town.Id)], person.References);
        Assert.Throws<DomainException>(() => person.ReplaceReferences([(ArticleReferenceFields.Owner, town)], Later));
    }

    [Fact]
    public void AWorldArticleNeverReferencesACampaignArticle()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var person = ArticleFactory.InWorld(World, "Mira", ArticleCategory.Person);
        var secretTown = ArticleFactory.InCampaign(campaign, "Hidden Port", ArticleCategory.Settlement);

        Assert.Throws<DomainException>(() =>
            person.ReplaceReferences([(ArticleReferenceFields.Location, secretTown)], Later));
    }

    [Fact]
    public void ACampaignArticleReferencesTheWorldWiki()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var villain = ArticleFactory.InCampaign(campaign, "Captain Vex", ArticleCategory.Person);
        var town = ArticleFactory.InWorld(World);

        villain.ReplaceReferences([(ArticleReferenceFields.Location, town)], Later);

        Assert.Single(villain.References);
    }

    [Fact]
    public void ChangingTheCategoryDropsReferencesOfOtherFields()
    {
        var person = ArticleFactory.InWorld(World, "Mira", ArticleCategory.Person);
        person.ReplaceReferences([(ArticleReferenceFields.Location, ArticleFactory.InWorld(World))], Later);

        person.Update(ContentLanguage.English, "Mira", ArticleCategory.Deity, ArticleStatus.Stub, null, "# Mira", Later);

        Assert.Empty(person.References);
        Assert.Equal(ArticleStatus.Stub, person.Status);
        Assert.Equal("# Mira", person.Text().Content);
    }

    [Fact]
    public void DeletesAndRestores()
    {
        var article = ArticleFactory.InWorld(World);

        article.Delete(Later);
        Assert.True(article.IsDeleted);
        Assert.Throws<DomainException>(() => article.Update(ContentLanguage.English, "x", ArticleCategory.General, ArticleStatus.Draft, null, null, Later));

        article.Restore(Later);
        Assert.False(article.IsDeleted);
    }

    [Fact]
    public void KeepsItsSourceKey()
    {
        var article = ArticleFactory.InWorld(World, sourceKey: " world/port-lantern ");

        article.Update(ContentLanguage.English, "Renamed", ArticleCategory.Settlement, ArticleStatus.Stub, null, null, Later);

        Assert.Equal("world/port-lantern", article.SourceKey);
        Assert.Null(ArticleFactory.InWorld(World).SourceKey);
    }

    [Fact]
    public void ASceneLeadsToOtherScenesOnAConditionAndMayFormACycle()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var (road, camp) = (Scene(campaign, "Road"), Scene(campaign, "Camp"));

        road.ReplaceTransitions([(camp, "  if they rest ")], [], Later);
        camp.ReplaceTransitions([(road, " ")], [], Later);

        Assert.Equal([new SceneTransition(camp.Id, "if they rest")], road.Transitions);
        Assert.Equal([new SceneTransition(road.Id, null)], camp.Transitions);
        Assert.Equal(Later, road.UpdatedAt);
    }

    [Fact]
    public void RejectsTransitionsThatAreNotBetweenLiveScenesOfOneCampaign()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var road = Scene(campaign, "Road");
        var camp = Scene(campaign, "Camp");
        var plot = ArticleFactory.InCampaign(campaign);
        var foreign = Scene(CampaignFactory.Start(World, Owner), "Elsewhere");
        var deleted = Scene(campaign, "Deleted");
        deleted.Delete(Later);

        Assert.Throws<DomainException>(() => road.ReplaceTransitions([(road, null)], [], Later));
        Assert.Throws<DomainException>(() => road.ReplaceTransitions([(plot, null)], [], Later));
        Assert.Throws<DomainException>(() => road.ReplaceTransitions([(foreign, null)], [], Later));
        Assert.Throws<DomainException>(() => road.ReplaceTransitions([(deleted, null)], [], Later));
        Assert.Throws<DomainException>(() => road.ReplaceTransitions([(camp, "a"), (camp, "b")], [], Later));
        Assert.Throws<DomainException>(() => plot.ReplaceTransitions([(road, null)], [], Later));
        plot.ReplaceTransitions([], [], Later);
        Assert.Empty(road.Transitions);
    }

    [Fact]
    public void LimitsTheConditionAndTheNumberOfTransitions()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var road = Scene(campaign, "Road");
        var many = Enumerable.Range(0, Article.MaxTransitions + 1)
            .Select(index => (Scene(campaign, $"Scene {index}"), (string?)null))
            .ToList();

        Assert.Throws<DomainException>(() => road.ReplaceTransitions(many, [], Later));
        Assert.Throws<DomainException>(() => road.ReplaceTransitions(
            [(many[0].Item1, new string('x', Article.TransitionConditionMaxLength + 1))], [], Later));
        road.ReplaceTransitions(many[1..], [], Later);
        Assert.Equal(Article.MaxTransitions, road.Transitions.Count);
    }

    [Fact]
    public void KeepsTransitionsToHiddenTargetsAndDropsThoseThatNoLongerExist()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var road = Scene(campaign, "Road");
        var (camp, deleted, gone) = (Scene(campaign, "Camp"), Scene(campaign, "Deleted"), Scene(campaign, "Gone"));
        road.ReplaceTransitions([(camp, null), (deleted, "at night"), (gone, null)], [], Later);
        deleted.Delete(Later);

        road.ReplaceTransitions([], [camp, deleted], Later);

        Assert.Equal([new SceneTransition(deleted.Id, "at night")], road.Transitions);
    }

    [Fact]
    public void LosesItsTransitionsWhenItIsNoSceneAnymore()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var road = Scene(campaign, "Road");
        road.ReplaceTransitions([(Scene(campaign, "Camp"), null)], [], Later);

        road.Update(ContentLanguage.English, "Road", ArticleCategory.Scene, ArticleStatus.Stub, null, null, Later);
        Assert.Single(road.Transitions);

        road.Update(ContentLanguage.English, "Road", ArticleCategory.Plot, ArticleStatus.Stub, null, null, Later);
        Assert.Empty(road.Transitions);
    }

    private static Article Scene(DmTool.Domain.Campaigns.Campaign campaign, string name) =>
        ArticleFactory.InCampaign(campaign, name, ArticleCategory.Scene);

    [Fact]
    public void RejectsATooLongSourceKey() =>
        Assert.Throws<DomainException>(() =>
            ArticleFactory.InWorld(World, sourceKey: new string('x', Article.SourceKeyMaxLength + 1)));
}
