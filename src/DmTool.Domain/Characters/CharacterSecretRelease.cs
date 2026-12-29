using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record CharacterSecretRelease(CampaignId CampaignId, Instant AssignedAt)
{
    public static CharacterSecretRelease? In(Character character) =>
        character.OpenAssignment is { } open ? new CharacterSecretRelease(open.CampaignId, open.AssignedAt) : null;
}
