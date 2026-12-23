using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;

namespace DmTool.Testing;

public static class CharacterFactory
{
    public static Character InCampaign(
        CampaignId campaignId, string name, int level = 1, CharacterStatus status = CharacterStatus.Active) =>
        new(
            CharacterId.New(),
            ownerId: null,
            RuleSystemCatalog.DnD2024,
            name,
            status,
            status == CharacterStatus.Draft ? null : $$"""{"level":{{level}}}""",
            draft: null,
            StateVersions.Current,
            [new CampaignAssignment(campaignId, WorldFactory.CreatedAt, EndedAt: null)],
            origin: null,
            campaignId,
            WorldFactory.CreatedAt,
            updatedAt: null,
            deletedAt: null);
}
