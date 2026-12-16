using DmTool.Domain.Authorization;
using DmTool.Domain.Users;

namespace DmTool.Infrastructure.Persistence.Campaigns;

internal sealed record CampaignMemberDocument(UserId UserId, CampaignRole Role);
