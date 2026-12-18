using NodaTime;

namespace DmTool.Application.Characters;

public sealed record CharacterOriginResponse(Guid CharacterId, CharacterCampaignResponse Campaign, Instant TransferredAt);
