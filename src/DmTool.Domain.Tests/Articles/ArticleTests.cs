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
        var article = Article.Create(
            ArticleScope.OfWorld(World.Id), "  Port Lantern ", ArticleCategory.Settlement, null, " Harbour town ", WorldFactory.CreatedAt);

        Assert.Equal("Port Lantern", article.Name);
        Assert.Equal("Harbour town", article.Summary);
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

        person.ReplaceReferences([(ArticleReferenceFields.Residence, town)], Later);

        Assert.Equal([new ArticleReference(ArticleReferenceFields.Residence, town.Id)], person.References);
        Assert.Throws<DomainException>(() => person.ReplaceReferences([(ArticleReferenceFields.Owner, town)], Later));
    }

    [Fact]
    public void AWorldArticleNeverReferencesACampaignArticle()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var person = ArticleFactory.InWorld(World, "Mira", ArticleCategory.Person);
        var secretTown = ArticleFactory.InCampaign(campaign, "Hidden Port", ArticleCategory.Settlement);

        Assert.Throws<DomainException>(() =>
            person.ReplaceReferences([(ArticleReferenceFields.Residence, secretTown)], Later));
    }

    [Fact]
    public void ACampaignArticleReferencesTheWorldWiki()
    {
        var campaign = CampaignFactory.Start(World, Owner);
        var villain = ArticleFactory.InCampaign(campaign, "Captain Vex", ArticleCategory.Person);
        var town = ArticleFactory.InWorld(World);

        villain.ReplaceReferences([(ArticleReferenceFields.Residence, town)], Later);

        Assert.Single(villain.References);
    }

    [Fact]
    public void ChangingTheCategoryDropsReferencesOfOtherFields()
    {
        var person = ArticleFactory.InWorld(World, "Mira", ArticleCategory.Person);
        person.ReplaceReferences([(ArticleReferenceFields.Residence, ArticleFactory.InWorld(World))], Later);

        person.Update("Mira", ArticleCategory.Deity, ArticleStatus.Canon, null, "# Mira", Later);

        Assert.Empty(person.References);
        Assert.Equal(ArticleStatus.Canon, person.Status);
        Assert.Equal("# Mira", person.Content);
    }

    [Fact]
    public void DeletesAndRestores()
    {
        var article = ArticleFactory.InWorld(World);

        article.Delete(Later);
        Assert.True(article.IsDeleted);
        Assert.Throws<DomainException>(() => article.Update("x", ArticleCategory.General, ArticleStatus.Draft, null, null, Later));

        article.Restore(Later);
        Assert.False(article.IsDeleted);
    }

    [Fact]
    public void KeepsItsSourceKey()
    {
        var article = ArticleFactory.InWorld(World, sourceKey: " world/port-lantern ");

        article.Update("Renamed", ArticleCategory.Settlement, ArticleStatus.Canon, null, null, Later);

        Assert.Equal("world/port-lantern", article.SourceKey);
        Assert.Null(ArticleFactory.InWorld(World).SourceKey);
    }

    [Fact]
    public void RejectsATooLongSourceKey() =>
        Assert.Throws<DomainException>(() =>
            ArticleFactory.InWorld(World, sourceKey: new string('x', Article.SourceKeyMaxLength + 1)));
}
