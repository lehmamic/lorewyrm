using DmTool.Domain.Articles;

namespace DmTool.Application.Links;

public sealed record LinkTargetResponse(
    LinkTargetKind Kind,
    Guid Id,
    string Name,
    IReadOnlyList<string> Aliases,
    ArticleCategory? Category = null,
    bool IsCampaignArticle = false)
{
    // Names and aliases of the languages that are not shown.
    public IReadOnlyList<string> SearchTexts { get; init; } = [];

    // The names in every language. Empty for a target whose name has no language, such as a character.
    public IReadOnlyList<LinkTextResponse> Texts { get; init; } = [];
}
