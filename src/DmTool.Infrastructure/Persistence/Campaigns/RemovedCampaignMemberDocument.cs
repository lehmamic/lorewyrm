using DmTool.Domain.Authorization;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Campaigns;

internal sealed record RemovedCampaignMemberDocument(UserId UserId, CampaignRole Role, Instant RemovedAt);
