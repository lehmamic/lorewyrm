using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;

namespace DmTool.Application.Abstractions.Persistence;

public interface IEncounterRepository
{
    Task<Encounter?> FindByIdAsync(EncounterId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Encounter>> FindByIdsAsync(
        IReadOnlyCollection<EncounterId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<Encounter>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken);

    Task AddAsync(Encounter encounter, CancellationToken cancellationToken);

    Task UpdateAsync(Encounter encounter, CancellationToken cancellationToken);
}
