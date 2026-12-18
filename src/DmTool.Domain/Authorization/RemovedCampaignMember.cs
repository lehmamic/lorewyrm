using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Authorization;

public sealed record RemovedCampaignMember(UserId UserId, CampaignRole Role, Instant RemovedAt);
