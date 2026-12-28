namespace DmTool.Server.GraphQL.Articles;

internal static class PlayedDescriptions
{
    private const string Hidden = " Game master only: null for players and for everything but a plot or a scene of a campaign.";

    public const string PlayedAt = "When it was marked as played, null while it is not played." + Hidden;

    public const string IsPlayed = "Whether it has been played." + Hidden;
}
