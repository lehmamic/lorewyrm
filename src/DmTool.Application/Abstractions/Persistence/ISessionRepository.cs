using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public interface ISessionRepository
{
    Task<Session?> FindByIdAsync(SessionId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Session>> FindByIdsAsync(IReadOnlyCollection<SessionId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<Session>> ListByCampaignsAsync(
        IReadOnlyCollection<CampaignId> campaignIds, CancellationToken cancellationToken);

    Task<IReadOnlyList<PlayedSession>> ListPlayedAsync(CampaignId campaignId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Session>> ListByGuestWorldAsync(WorldId worldId, CancellationToken cancellationToken);

    // Null for a live session. One that is missing was purged some time after its deletion
    Task<IReadOnlyDictionary<SessionId, Instant?>> FindDeletionsAsync(
        IReadOnlyCollection<SessionId> ids, CancellationToken cancellationToken);

    Task AddAsync(Session session, CancellationToken cancellationToken);

    Task UpdateAsync(Session session, CancellationToken cancellationToken);
}
