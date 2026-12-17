using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Articles.Commands.ReorderArticles;

public sealed record ReorderArticlesCommand(
    WorldId? WorldId,
    CampaignId? CampaignId,
    ArticleId? ParentId,
    IReadOnlyList<ArticleId> OrderedIds) : ICommand<IReadOnlyList<ArticleSummaryResponse>>;
