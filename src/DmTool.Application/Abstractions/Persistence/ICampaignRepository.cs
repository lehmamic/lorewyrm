using DmTool.Domain.Campaigns;
using DmTool.Domain.Images;
using DmTool.Domain.Invitations;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICampaignRepository
{
    Task<Campaign?> FindByIdAsync(CampaignId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Campaign>> FindByIdsAsync(IReadOnlyCollection<CampaignId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<Campaign>> ListForMemberAsync(UserId member, CancellationToken cancellationToken);

    Task<IReadOnlyList<Campaign>> ListByWorldAsync(WorldId worldId, CancellationToken cancellationToken);

    Task<IReadOnlyList<CampaignId>> ListIdsByRuleSystemAsync(
        RuleSystemId systemId, int? major, CancellationToken cancellationToken);

    Task<IReadOnlyList<CampaignRuleSystem>> ListRuleSystemsWithDeletedAsync(CancellationToken cancellationToken);

    Task<long> CountByWorldAsync(WorldId worldId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Campaign>> ListByCoverImageAsync(ImageId imageId, CancellationToken cancellationToken);

    Task<Campaign?> FindByInvitationTokenAsync(InvitationToken token, CancellationToken cancellationToken);

    Task<IReadOnlyList<Campaign>> ListByInviteeAsync(UserId user, string? verifiedEmail, CancellationToken cancellationToken);

    Task AddAsync(Campaign campaign, CancellationToken cancellationToken);

    Task UpdateAsync(Campaign campaign, CancellationToken cancellationToken);
}
