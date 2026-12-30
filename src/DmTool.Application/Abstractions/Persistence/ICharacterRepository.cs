using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Images;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICharacterRepository
{
    Task<Character?> FindByIdAsync(CharacterId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Character>> FindByIdsAsync(
        IReadOnlyCollection<CharacterId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<Character>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken);

    // For lists: without values, draft and additions, the state is only a placeholder. Saving such a character fails.
    Task<IReadOnlyList<Character>> ListOutlinesByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Character>> ListByOwnerAsync(UserId ownerId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Character>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken);

    Task<IReadOnlyList<CharacterMigrationCandidate>> ListMigrationCandidatesAsync(
        RuleSystemId systemId, CampaignId? campaignId, PluginVersion target, CancellationToken cancellationToken);

    Task<IReadOnlyList<CharacterRuleSystem>> ListRuleSystemsWithDeletedAsync(CancellationToken cancellationToken);

    Task AddAsync(Character character, CancellationToken cancellationToken);

    Task UpdateAsync(Character character, CancellationToken cancellationToken);
}
