using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterSecretReleaseDocument(CampaignId CampaignId, Instant AssignedAt)
{
    public static CharacterSecretReleaseDocument From(CharacterSecretRelease release) =>
        new(release.CampaignId, release.AssignedAt);

    public CharacterSecretRelease ToRelease() => new(CampaignId, AssignedAt);
}
