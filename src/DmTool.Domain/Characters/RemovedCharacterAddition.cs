using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record RemovedCharacterAddition(CharacterAddition Addition, CampaignId? CampaignId, Instant RemovedAt);
