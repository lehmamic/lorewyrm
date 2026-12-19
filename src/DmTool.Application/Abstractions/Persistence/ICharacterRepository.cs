using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICharacterRepository
{
    Task<Character?> FindByIdAsync(CharacterId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Character>> FindByIdsAsync(
        IReadOnlyCollection<CharacterId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<Character>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Character>> ListByOwnerAsync(UserId ownerId, CancellationToken cancellationToken);

    Task AddAsync(Character character, CancellationToken cancellationToken);

    Task UpdateAsync(Character character, CancellationToken cancellationToken);
}
