using System.Globalization;
using System.Text.Json.Nodes;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;

namespace DmTool.Application.Characters.Play;

internal static class HoldingTurns
{
    public static void EnsureAllowed(JsonObject before, JsonObject after, Campaign? campaign, IAuthorizationPolicy policy)
    {
        var called = CalledIn(after);
        if (called != CalledIn(before)
            && campaign is not null
            && !policy.Can(campaign.Members, CampaignPermission.EditContent))
        {
            throw new AccessDeniedException("Only a game master of the campaign calls a turn of the holdings.");
        }

        if (NumbersIn(after).Except(NumbersIn(before)).Any(number => number > called))
        {
            throw new InvalidInputException("A turn of the holding can only be taken after it was called.");
        }
    }

    private static int CalledIn(JsonObject play) => play[CharacterPlay.Holding]?["called"] is { } called ? (int)called.GetValue<decimal>() : 0;

    private static IEnumerable<int> NumbersIn(JsonObject play) =>
        (play[CharacterPlay.Holding]?["turns"] as JsonObject ?? [])
            .Select(turn => int.Parse(turn.Key, CultureInfo.InvariantCulture));
}
