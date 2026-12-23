using DmTool.Application.Compendium.Queries.DescribeEntryRolls;
using DmTool.Domain.Campaigns;
using DmTool.Server.GraphQL.RulePlugins;
using Mediator;

namespace DmTool.Server.GraphQL.Compendium;

[ExtendObjectType<CompendiumEntryModel>]
internal static partial class CompendiumEntryRollExtensions
{
    [GraphQLDescription(
        "The rolls of the entry as resolved expressions, such as 1d20+7 or DC 15 DEX. With a campaign (by "
        + "default the one the entry was read in) its rule plugin resolves them, else the latest plugin of the system; a character draft (JSON) is the owner or caster.")]
    public static async Task<IReadOnlyList<ResolvedRollModel>> GetResolvedRollsAsync(
        [Parent] CompendiumEntryModel entry,
        [ID("Campaign")] CampaignId? campaignId,
        string? character,
        int? slotLevel,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        [
            .. (await mediator.Send(
                    new DescribeEntryRollsQuery(
                        entry.Id,
                        character is null ? null : JsonArguments.Parse(character, "character"),
                        campaignId ?? entry.CampaignId,
                        slotLevel,
                        locale,
                        AllowOtherSystem: campaignId is null,
                        Scope: entry.Scope,
                        PreferredSource: entry.PreferredSource),
                    cancellationToken))
                .Select(ResolvedRollModel.From),
        ];
}
