using System.Text.RegularExpressions;
using DmTool.Domain.Articles;
using DmTool.Testing;

namespace DmTool.Domain.Tests.Articles;

public sealed partial class ArticleCategoryOrderTests
{
    private const string AppFile = "src/packages/shared/src/articles/article-category.ts";

    [Fact]
    public void RanksCategoriesLikeTheTreeOfTheApp()
    {
        var source = File.ReadAllText(Path.Combine(Repository.Root, AppFile));
        var app = GroupPattern().Matches(source)
            .SelectMany((group, rank) => CategoryPattern().Matches(group.Groups[1].Value)
                .Select(category => (Category: Enum.Parse<ArticleCategory>(category.Groups[1].Value), Rank: rank)))
            .OrderBy(entry => entry.Category);

        Assert.True(
            Enum.GetValues<ArticleCategory>().Select(category => (category, category.TreeRank())).SequenceEqual(app),
            $"Group the categories in ArticleCategoryOrder.cs as articleCategoryGroups in {AppFile} does.");
    }

    [GeneratedRegex(@"categories: \[([^\]]+)\]")]
    private static partial Regex GroupPattern();

    [GeneratedRegex(@"ArticleCategory\.(\w+)")]
    private static partial Regex CategoryPattern();
}
