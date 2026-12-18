using NodaTime;

namespace DmTool.Application.Characters;

public sealed record CampaignAssignmentResponse(CharacterCampaignResponse Campaign, Instant AssignedAt, Instant? EndedAt);
