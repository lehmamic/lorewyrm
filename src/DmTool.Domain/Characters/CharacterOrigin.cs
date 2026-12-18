using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record CharacterOrigin(CharacterId CharacterId, CampaignId CampaignId, Instant TransferredAt);
