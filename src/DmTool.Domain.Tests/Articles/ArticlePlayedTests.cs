using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Domain.Tests.Articles;

public sealed class ArticlePlayedTests
{
    private static readonly Instant CreatedAt = Instant.FromUtc(2026, 12, 1, 9, 0);
    private static readonly Instant PlayedAt = CreatedAt + Duration.FromDays(1);

    private readonly ArticleScope _campaign = ArticleScope.OfCampaign(WorldId.New(), CampaignId.New());

    [Theory]
    [InlineData(ArticleCategory.Plot)]
    [InlineData(ArticleCategory.Scene)]
    public void PlayingKeepsTheFirstMarkAndDoesNotCountAsAnEdit(ArticleCategory category)
    {
        var article = Create(_campaign, category);

        article.MarkPlayed(PlayedAt);
        article.MarkPlayed(PlayedAt + Duration.FromHours(1));

        Assert.Equal(PlayedAt, article.Played.Value.PlayedAt);
        Assert.Null(article.UpdatedAt);
        article.MarkUnplayed();
        Assert.False(article.Played.Value.IsPlayed);
        Assert.Null(article.UpdatedAt);
    }

    [Fact]
    public void OnlyPlotsAndScenesOfACampaignArePlayed()
    {
        var person = Create(_campaign, ArticleCategory.Person);
        var worldPlot = Create(ArticleScope.OfWorld(_campaign.WorldId), ArticleCategory.Plot);

        Assert.Throws<DomainException>(() => person.MarkPlayed(PlayedAt));
        Assert.Throws<DomainException>(() => worldPlot.MarkPlayed(PlayedAt));
    }

    [Fact]
    public void TakesBackOnlyTheMarkOfThatTime()
    {
        var earlier = PlayedAt - Duration.FromHours(1);
        var article = Create(_campaign, ArticleCategory.Scene);
        article.MarkPlayed(PlayedAt);

        article.TakeBackPlayed(earlier, null);
        Assert.Equal(PlayedAt, article.Played.Value.PlayedAt);

        article.TakeBackPlayed(PlayedAt, earlier);
        Assert.Equal(earlier, article.Played.Value.PlayedAt);
    }

    [Fact]
    public void ACategoryThatCannotBePlayedLosesTheMark()
    {
        var article = Create(_campaign, ArticleCategory.Scene);
        article.MarkPlayed(PlayedAt);

        article.Update(ContentLanguage.English, "Still played", ArticleCategory.Plot, null, null, null, PlayedAt);
        Assert.True(article.Played.Value.IsPlayed);

        article.Update(ContentLanguage.English, "A person now", ArticleCategory.Person, null, null, null, PlayedAt);
        Assert.False(article.Played.Value.IsPlayed);
    }

    private static Article Create(ArticleScope scope, ArticleCategory category) =>
        Article.Create(ContentLanguage.English, scope, "The heist", category, null, null, CreatedAt);
}
