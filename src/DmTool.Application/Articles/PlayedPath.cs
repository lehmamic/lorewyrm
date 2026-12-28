using DmTool.Domain.Articles;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Articles;

public sealed record PlayedPath(Instant? PlayedAt, IReadOnlySet<ArticleId> SceneIds)
{
    public static PlayedPath Of(Session session) =>
        session is { Status: SessionStatus.Played, PlayedAt: { } playedAt }
            ? new(playedAt, session.SceneIdsOfPath())
            : new(null, new HashSet<ArticleId>());

    // While the session stays played, a scene that stays keeps its mark or its lack of one.
    public IReadOnlyCollection<ArticleId> ScenesChangedTo(PlayedPath after) =>
        PlayedAt == after.PlayedAt
            ? [.. SceneIds.Except(after.SceneIds), .. after.SceneIds.Except(SceneIds)]
            : [.. SceneIds.Union(after.SceneIds)];
}
