using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;

namespace DmTool.Application.Articles;

internal static class NpcTextReveal
{
    public static string? Reveal(this IAuthorizationPolicy policy, GameMasterSecret<string>? text, Campaign campaign) =>
        text is { } secret ? policy.Reveal(secret, campaign.Members) : null;
}
