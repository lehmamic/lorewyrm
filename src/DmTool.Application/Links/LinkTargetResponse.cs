using DmTool.Domain.Articles;

namespace DmTool.Application.Links;

public sealed record LinkTargetResponse(
    LinkTargetKind Kind,
    Guid Id,
    string Name,
    IReadOnlyList<string> Aliases,
    ArticleCategory? Category = null,
    bool IsCampaignArticle = false);
