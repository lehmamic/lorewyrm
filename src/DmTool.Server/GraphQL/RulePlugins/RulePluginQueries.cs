using DmTool.Application.RulePlugins.Queries.DescribeCharacterRolls;
using DmTool.Application.RulePlugins.Queries.GetRulePlugin;
using DmTool.Application.RulePlugins.Queries.ListRulePlugins;
using DmTool.Application.RulePlugins.Queries.RateEncounter;
using DmTool.Domain.Campaigns;
using DmTool.Server.RulePlugins;
using Mediator;

namespace DmTool.Server.GraphQL.RulePlugins;

[ExtendObjectType<Query>]
internal static partial class RulePluginQueries
{
    public static async Task<IReadOnlyList<RulePluginModel>> GetRulePluginsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListRulePluginsQuery(), cancellationToken)).Select(RulePluginModel.From)];

    [GraphQLDescription(
        "One version of a rule plugin. A version never changes, so clients can keep it. "
        + "For a deleted version the answer is the current one of its major line that the client can run.")]
    public static async Task<RulePluginModel?> GetRulePluginAsync(
        string systemId,
        string version,
        [Service] IMediator mediator,
        [Service] ClientPluginApi client,
        CancellationToken cancellationToken) =>
        await mediator.Send(new GetRulePluginQuery(systemId, version, client.Compatibility), cancellationToken) is { } plugin
            ? RulePluginModel.From(plugin)
            : null;

    [GraphQLDescription("Returns the rolls of a character draft (given as JSON) as resolved expressions, by the rule plugin of the campaign.")]
    public static async Task<IReadOnlyList<ResolvedRollModel>> GetCharacterRollsAsync(
        [ID("Campaign")] CampaignId campaignId,
        string character,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        [
            .. (await mediator.Send(
                    new DescribeCharacterRollsQuery(campaignId, JsonArguments.Parse(character, "character"), locale),
                    cancellationToken))
                .Select(ResolvedRollModel.From),
        ];

    [GraphQLDescription("Rates an encounter of the party against compendium opponents and own stat blocks, by the rule plugin of the campaign.")]
    public static async Task<EncounterDifficultyModel> GetEncounterDifficultyAsync(
        [ID("Campaign")] CampaignId campaignId,
        IReadOnlyList<int> partyLevels,
        IReadOnlyList<EncounterOpponentInput> opponents,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        EncounterDifficultyModel.From(await mediator.Send(
            new RateEncounterQuery(
                campaignId,
                partyLevels,
                [.. opponents.Select(opponent => new EncounterOpponent(opponent.EntryId, opponent.Quantity, opponent.StatblockId?.Value))],
                locale),
            cancellationToken));
}
