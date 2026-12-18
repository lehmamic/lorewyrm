using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterOriginDocument(CharacterId CharacterId, CampaignId CampaignId, Instant TransferredAt)
{
    public static CharacterOriginDocument From(CharacterOrigin origin) =>
        new(origin.CharacterId, origin.CampaignId, origin.TransferredAt);

    public CharacterOrigin ToOrigin() => new(CharacterId, CampaignId, TransferredAt);
}
