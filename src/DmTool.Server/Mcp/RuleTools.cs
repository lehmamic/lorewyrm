using System.ComponentModel;
using System.Text.Json;
using DmTool.Application.Compendium.Queries.DescribeEntryRolls;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Queries.DescribeCharacterRolls;
using DmTool.Application.RulePlugins.Queries.RateEncounter;
using DmTool.Domain.Campaigns;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class RuleTools(IMediator mediator)
{
    [McpServerTool(Name = "describe_entry_rolls", ReadOnly = true)]
    [Description(
        "Returns the rolls of a compendium entry (attacks, saves, checks, damage) as resolved expressions such as 1d20+7 or "
        + "DC 15 DEX. Without a campaign the latest rule plugin of the entry's system resolves them, and only for "
        + "entries of the SRD.")]
    public async Task<IReadOnlyList<RollDescriptionResponse>> DescribeEntryRolls(
        [Description("The entry id (<system>:<type>:<slug>).")] string entryId,
        [Description("An optional character draft { systemId, level, values, choices, entries } that owns or casts the entry.")]
        JsonElement? character = null,
        [Description("An optional campaign (a UUID) whose rule plugin resolves the rolls and whose unlocked books are included.")] Guid? campaignId = null,
        [Description("An optional slot level to cast a spell at.")] int? slotLevel = null,
        [Description("Language of the texts, en or de.")] string locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new DescribeEntryRollsQuery(
                entryId, character, campaignId is { } id ? CampaignId.From(id) : null, slotLevel, locale),
            cancellationToken));

    [McpServerTool(Name = "describe_character_rolls", ReadOnly = true)]
    [Description(
        "Returns the rolls of a character draft (attacks, saves, checks) as resolved expressions such as 1d20+7 or DC 15 DEX, "
        + "by the rule plugin of the campaign.")]
    public async Task<IReadOnlyList<RollDescriptionResponse>> DescribeCharacterRolls(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        [Description("The character draft: { systemId, level, values, choices, entries }.")] JsonElement character,
        [Description("Language of the texts, en or de.")] string locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new DescribeCharacterRollsQuery(CampaignId.From(campaignId), character, locale), cancellationToken));

    [McpServerTool(Name = "rate_encounter", ReadOnly = true)]
    [Description(
        "Rates the difficulty of an encounter of the party against opponents from the compendium and own stat blocks, by the rule plugin of the "
        + "campaign. Returns the rating, its value and the thresholds of each rating.")]
    public async Task<EncounterDifficultyResponse> RateEncounter(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        [Description("The level of each character in the party, e.g. from list_campaign_characters.")] int[] partyLevels,
        [Description("The opponents with how many of each: either entryId (a compendium entry, e.g. of a monster) or statblockId (an own stat block, a UUID).")] EncounterOpponent[] opponents,
        [Description("Language of the texts, en or de.")] string locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new RateEncounterQuery(CampaignId.From(campaignId), partyLevels, opponents, locale), cancellationToken));
}
