using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions;

internal static class SessionLoading
{
    public const string Resource = "session";

    public static async Task<Session> LoadLiveAsync(
        this ISessionRepository sessions, SessionId id, CancellationToken cancellationToken) =>
        await sessions.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } session
            ? session
            : throw new ResourceNotFoundException(Resource);

    public static async Task<Session> LoadAsync(
        this ISessionRepository sessions, SessionId id, CancellationToken cancellationToken) =>
        await sessions.FindByIdAsync(id, cancellationToken) ?? throw new ResourceNotFoundException(Resource);

    public static bool IsSceneOf(this Article article, CampaignId campaignId) =>
        article is { IsDeleted: false, Category: ArticleCategory.Scene } && article.Scope.CampaignId == campaignId;
}
