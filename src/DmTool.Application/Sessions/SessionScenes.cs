using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;

namespace DmTool.Application.Sessions;

internal static class SessionScenes
{
    public static async Task EnsureScenesAsync(
        this IArticleRepository articles,
        ArticleId[] wanted,
        CampaignId campaignId,
        string message,
        CancellationToken cancellationToken)
    {
        if (wanted.Length == 0)
        {
            return;
        }

        var found = await articles.ListByIdsAsync(wanted, cancellationToken);

        if (found.Count(article => article.IsSceneOf(campaignId)) != wanted.Length)
        {
            throw new ReferenceNotFoundException(message);
        }
    }
}
