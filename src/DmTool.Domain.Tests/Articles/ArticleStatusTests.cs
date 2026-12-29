using DmTool.Domain.Articles;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Articles;

public sealed class ArticleStatusTests
{
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));
    private static readonly World World = WorldFactory.Own(UserId.New());

    public static TheoryData<ArticleCategory> Categories => [.. Enum.GetValues<ArticleCategory>()];

    [Theory]
    [MemberData(nameof(Categories))]
    public void EveryCategoryCanBePublished(ArticleCategory category)
    {
        var article = ArticleFactory.InCampaign(CampaignFactory.Start(World, UserId.New()), category: category);

        article.ChangeStatus(ArticleStatus.Published, Later);

        Assert.True(article.IsPublished);
        Assert.Equal(Later, article.UpdatedAt);
    }

    [Theory]
    [InlineData(ArticleStatus.Published)]
    [InlineData(null)]
    public void ASaveNeverPublishes(ArticleStatus? sent)
    {
        var article = ArticleFactory.InWorld(World);
        article.ChangeStatus(ArticleStatus.Stub, Later);

        Save(article, sent);

        Assert.Equal(ArticleStatus.Stub, article.Status);
    }

    [Theory]
    [InlineData(ArticleStatus.Published)]
    [InlineData(null)]
    public void ASaveKeepsAPublishedArticlePublished(ArticleStatus? sent)
    {
        var article = Published();

        Save(article, sent);

        Assert.True(article.IsPublished);
    }

    [Theory]
    [InlineData(ArticleStatus.Draft)]
    [InlineData(ArticleStatus.Stub)]
    [InlineData(ArticleStatus.Outdated)]
    [InlineData(ArticleStatus.Ready)]
    public void ASaveWithAnotherStatusHidesAPublishedArticle(ArticleStatus sent)
    {
        var article = Published();

        Save(article, sent);

        Assert.Equal(sent, article.Status);
        Assert.False(article.IsPublished);
    }

    [Theory]
    [InlineData(ArticleStatus.Published)]
    [InlineData(null)]
    public void ASaveKeepsAReadyArticleReadyAndHidden(ArticleStatus? sent)
    {
        var article = ArticleFactory.InWorld(World);
        article.ChangeStatus(ArticleStatus.Ready, Later);

        Save(article, sent);

        Assert.Equal(ArticleStatus.Ready, article.Status);
        Assert.False(article.IsPublished);
    }

    [Fact]
    public void RefusesAnUnknownStatusAndADeletedArticle()
    {
        var article = ArticleFactory.InWorld(World);

        Assert.Throws<DomainException>(() => article.ChangeStatus((ArticleStatus)99, Later));
        Assert.Throws<DomainException>(() => Save(article, (ArticleStatus)99));

        article.Delete(Later);
        Assert.Throws<DomainException>(() => article.ChangeStatus(ArticleStatus.Published, Later));
    }

    private static Article Published()
    {
        var article = ArticleFactory.InWorld(World);
        article.ChangeStatus(ArticleStatus.Published, Later);
        return article;
    }

    private static void Save(Article article, ArticleStatus? status) =>
        article.Update(ContentLanguage.English, article.Text().Name, article.Category, status, null, null, Later);
}
