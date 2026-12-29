using DmTool.Domain.Articles;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Articles;

public sealed class ArticleLanguageTests
{
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));
    private static readonly ContentLanguage French = ContentLanguage.Of("fr");

    private readonly World _world = WorldFactory.Own(UserId.New());

    [Theory]
    [InlineData("de", "Zollhaus")]
    [InlineData("en", "Toll House")]
    [InlineData("fr", "Toll House")]
    public void AReaderGetsTheirLanguageElseEnglish(string reader, string shown)
    {
        var article = Bilingual();

        Assert.Equal(shown, article.TextFor(ContentLanguage.Of(reader)).Name);
    }

    [Fact]
    public void AReaderGetsWhatThereIsWithoutTheirLanguageAndEnglish()
    {
        var article = German("Zollhaus");

        Assert.Equal("Zollhaus", article.TextFor(ContentLanguage.English).Name);
    }

    [Theory]
    [InlineData("de-CH", "de")]
    [InlineData("en-GB", "en")]
    [InlineData("fr", "en")]
    [InlineData(null, "en")]
    public void TheLocaleOfAUserNamesASupportedLanguage(string? locale, string language) =>
        Assert.Equal(language, ContentLanguage.OfLocale(locale).Value);

    [Fact]
    public void OnlySupportedLanguagesAreWritten()
    {
        var article = German("Zollhaus");

        Assert.Throws<DomainException>(() => ContentLanguage.Of("German"));
        Assert.Throws<DomainException>(() => article.Update(French, "Péage", article.Category, null, null, null, Later));
        Assert.Throws<DomainException>(() => article.AssignLanguage(ContentLanguage.German, French, Later));
    }

    [Fact]
    public void WritingOneLanguageLeavesTheOthersAsTheyAre()
    {
        var article = Bilingual();
        var english = article.TextIn(ContentLanguage.English);

        article.Update(ContentLanguage.German, "Mauthaus", article.Category, null, "Am Fluss", "# Maut", Later);
        article.ChangeAliases(ContentLanguage.German, ["Die Schranke"], Later);

        Assert.Equal(english, article.TextIn(ContentLanguage.English));
        Assert.Equal("Mauthaus", article.TextIn(ContentLanguage.German)!.Name);
    }

    [Fact]
    public void ADetailOfAMissingTextIsRefusedBecauseATextNeedsAName()
    {
        var article = German("Zollhaus");

        Assert.Throws<DomainException>(() => article.ChangeAliases(ContentLanguage.English, ["Toll"], Later));
    }

    [Fact]
    public void ReplacingTheOtherTextsKeepsWhatIsNotSent()
    {
        var article = Bilingual();
        article.ChangeAliases(ContentLanguage.German, ["Die Schranke"], Later);

        article.ReplaceOtherTexts(
            ContentLanguage.English, [new ArticleTextDraft(ContentLanguage.German, "Mauthaus", null, null, null, null, null)], Later);

        Assert.Equal(["Die Schranke"], article.TextIn(ContentLanguage.German)!.Aliases);
        article.ReplaceOtherTexts(ContentLanguage.English, [], Later);
        Assert.Equal([ContentLanguage.English], article.Texts.Select(text => text.Language));
        Assert.Throws<DomainException>(() => article.ReplaceOtherTexts(
            ContentLanguage.English, [new ArticleTextDraft(ContentLanguage.English, "x", null, null, null, null, null)], Later));
    }

    [Fact]
    public void ReplacingTheOtherTextsKeepsALanguageThatCannotBeWritten()
    {
        var newer = Bilingual();
        var article = new Article(
            newer.Id, newer.Scope, [.. newer.Texts, newer.Texts[0] with { Language = French, Name = "Péage" }],
            newer.Category, null, null, newer.Status, [], [], null, newer.CreatedAt, null, null);

        article.ReplaceOtherTexts(ContentLanguage.English, [], Later);

        Assert.Equal(["en", "fr"], article.Texts.Select(text => text.Language.Value).Order());
    }

    [Fact]
    public void ATextIsAssignedToTheLanguageItIsWrittenIn()
    {
        var article = German("Toll House");

        article.AssignLanguage(ContentLanguage.German, ContentLanguage.English, Later);

        Assert.Equal([ContentLanguage.English], article.Texts.Select(text => text.Language));
        Assert.Equal(Later, article.UpdatedAt);
        Assert.Throws<DomainException>(() => article.AssignLanguage(ContentLanguage.German, ContentLanguage.English, Later));
        var both = Bilingual();
        Assert.Throws<DomainException>(() => both.AssignLanguage(ContentLanguage.German, ContentLanguage.English, Later));
    }

    [Fact]
    public void ATitleGivesTheRoleOfTheLanguageItIsTakenFrom()
    {
        var title = ArticleFactory.InWorld(_world, "Toll Keeper", ArticleCategory.Profession);
        title.Update(ContentLanguage.German, "Zöllner", title.Category, null, null, null, Later);
        var person = ArticleFactory.InWorld(_world, "Mira", ArticleCategory.Person);
        person.Update(ContentLanguage.German, "Mira", person.Category, null, null, null, Later);

        person.TakeRoleFrom(ContentLanguage.English, title, Later);
        person.TakeRoleFrom(ContentLanguage.German, title, Later);
        person.ChangeRole(ContentLanguage.German, "Fährfrau", Later);

        var english = person.TextIn(ContentLanguage.English)!;
        var german = person.TextIn(ContentLanguage.German)!;
        Assert.Equal(("Toll Keeper", (ArticleId?)title.Id), (english.Role, english.RoleSource));
        Assert.Equal(("Fährfrau", (ArticleId?)null), (german.Role, german.RoleSource));
    }

    [Fact]
    public void ARoleFromATitleStaysHiddenWhenItsTextMovesToAnotherLanguage()
    {
        var title = ArticleFactory.InWorld(_world, "Toll Keeper", ArticleCategory.Profession);
        var person = ArticleFactory.InWorld(_world, "Mira", ArticleCategory.Person);
        person.TakeRoleFrom(ContentLanguage.English, title, Later);

        person.Update(ContentLanguage.German, "Mira", person.Category, null, null, null, Later);
        person.ChangeRole(ContentLanguage.German, "Toll Keeper", Later);
        person.ReplaceOtherTexts(ContentLanguage.German, [], Later);

        var german = Assert.Single(person.Texts);
        Assert.Equal(("Toll Keeper", (ArticleId?)title.Id), (german.Role, german.RoleSource));
    }

    [Fact]
    public void TheHiddenTextsOfAFormerPersonSurviveAMoveToAnotherLanguage()
    {
        var campaign = CampaignFactory.Start(_world, UserId.New());
        var article = ArticleFactory.InCampaign(campaign, "Mira", ArticleCategory.Person);
        var texts = new NpcTexts("Grey coat", null, null, null, null, "Smuggles salt");
        article.ChangeNpcTexts(ContentLanguage.English, texts, Later);
        article.Update(ContentLanguage.English, "Mira", ArticleCategory.General, null, null, null, Later);

        article.Update(ContentLanguage.German, "Mira", ArticleCategory.General, null, null, null, Later);
        article.ReplaceOtherTexts(ContentLanguage.German, [], Later);

        Assert.Equal(texts, Assert.Single(article.Texts).Npc);
    }

    [Fact]
    public void AHiddenRoleStaysHiddenWhenItReplacesTheRoleOfAnotherLanguage()
    {
        var title = ArticleFactory.InWorld(_world, "Spy", ArticleCategory.Profession);
        var person = ArticleFactory.InWorld(_world, "Mira", ArticleCategory.Person);
        person.ChangeRole(ContentLanguage.English, "Merchant", Later);
        person.Update(ContentLanguage.German, "Mira", person.Category, null, null, null, Later);
        person.TakeRoleFrom(ContentLanguage.German, title, Later);

        person.ChangeRole(ContentLanguage.English, "Spy", Later);
        person.ReplaceOtherTexts(ContentLanguage.English, [], Later);

        Assert.Equal(title.Id, Assert.Single(person.Texts).RoleSource);
    }

    [Theory]
    [InlineData(false, "Smuggles salt")]
    [InlineData(true, null)]
    public void NpcTextsTheWriterDidNotSeeSurviveWhenTheirLanguageGoes(bool sawNpcTexts, string? secret)
    {
        var article = ArticleFactory.InCampaign(CampaignFactory.Start(_world, UserId.New()), "Mira", ArticleCategory.Person);
        article.ChangeNpcTexts(ContentLanguage.English, new NpcTexts(null, null, null, null, null, "Smuggles salt"), Later);
        article.Update(ContentLanguage.German, "Mira", ArticleCategory.Person, null, null, null, Later);

        article.ReplaceOtherTexts(ContentLanguage.German, [], Later, sawNpcTexts);

        var expected = new NpcTexts(null, null, null, null, null, secret);
        Assert.Equal(expected, Assert.Single(article.Texts).Npc);
    }

    [Fact]
    public void ACategoryWithoutRolesDropsTheRoleInEveryLanguage()
    {
        var person = ArticleFactory.InWorld(_world, "Mira", ArticleCategory.Person);
        person.Update(ContentLanguage.German, "Mira", person.Category, null, null, null, Later);
        person.ChangeRole(ContentLanguage.English, "Ferry woman", Later);
        person.ChangeRole(ContentLanguage.German, "Fährfrau", Later);

        person.Update(ContentLanguage.English, "Mira", ArticleCategory.General, null, null, null, Later);

        Assert.All(person.Texts, text => Assert.Null(text.Role));
    }

    [Fact]
    public void AStoredNameFollowsTheReaderUnlessSomebodyChangedIt()
    {
        var article = Bilingual();

        Assert.Equal("Zollhaus", article.ShownName("Toll House", ContentLanguage.German));
        Assert.Equal("Old Toll", article.ShownName("Old Toll", ContentLanguage.German));
    }

    private Article German(string name) =>
        Article.Create(
            ContentLanguage.German, ArticleScope.OfWorld(_world.Id), name, ArticleCategory.Building, null, null, WorldFactory.CreatedAt);

    private Article Bilingual()
    {
        var article = ArticleFactory.InWorld(_world, "Toll House", ArticleCategory.Building);
        article.Update(ContentLanguage.German, "Zollhaus", article.Category, null, null, null, Later);
        return article;
    }
}
