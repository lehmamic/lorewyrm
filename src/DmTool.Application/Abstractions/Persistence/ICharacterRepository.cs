using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICharacterRepository
{
    Task<Character?> FindByIdAsync(CharacterId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Character>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken);

    Task AddAsync(Character character, CancellationToken cancellationToken);

    Task UpdateAsync(Character character, CancellationToken cancellationToken);
}
