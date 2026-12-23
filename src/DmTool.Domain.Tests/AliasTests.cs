using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests;

public sealed class AliasTests
{
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));

    [Fact]
    public void AnArticleKeepsTrimmedDistinctAliases()
    {
        var article = ArticleFactory.InWorld(WorldFactory.Own(UserId.New()));

        article.ChangeAliases([" The Lantern ", "", "The Lantern", "   ", "Lantern Bay"], Later);

        Assert.Equal(["The Lantern", "Lantern Bay"], article.Aliases);
        Assert.Equal(Later, article.UpdatedAt);
    }

    [Fact]
    public void ThereAreLimits()
    {
        var article = ArticleFactory.InWorld(WorldFactory.Own(UserId.New()));
        var many = Enumerable.Range(0, Aliases.MaxCount + 1).Select(index => $"Name {index}").ToArray();

        article.ChangeAliases(many[..^1], Later);
        Assert.Equal(Aliases.MaxCount, article.Aliases.Count);
        Assert.Throws<DomainException>(() => article.ChangeAliases(many, Later));
        Assert.Throws<DomainException>(() =>
            article.ChangeAliases([new string('a', Domain.Articles.Article.NameMaxLength + 1)], Later));
    }

    [Fact]
    public void ADeletedArticleKeepsItsAliases()
    {
        var article = ArticleFactory.InWorld(WorldFactory.Own(UserId.New()));
        article.Delete(Later);

        Assert.Throws<DomainException>(() => article.ChangeAliases(["Bay"], Later));
    }

    [Fact]
    public void ACharacterHasAliasesWithItsOwnLimit()
    {
        var character = Character.Start(
            null, UserId.New(), RuleSystemId.From("dnd-2024"), "creation", "class", "{}", StateVersions.Current, WorldFactory.CreatedAt);

        character.ChangeAliases(["Red Mira"], Later);

        Assert.Equal(["Red Mira"], character.Aliases);
        Assert.Throws<DomainException>(() =>
            character.ChangeAliases([new string('a', Character.NameMaxLength + 1)], Later));
    }
}
