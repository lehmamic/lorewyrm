using System.ComponentModel;
using System.Text.Json;
using DmTool.Application.Authorization;
using DmTool.Application.Statblocks;
using DmTool.Application.Statblocks.Commands.CopyCompendiumEntry;
using DmTool.Application.Statblocks.Commands.CreateStatblock;
using DmTool.Application.Statblocks.Commands.DeleteStatblock;
using DmTool.Application.Statblocks.Commands.RestoreStatblock;
using DmTool.Application.Statblocks.Commands.UpdateStatblock;
using DmTool.Application.Statblocks.Queries.DescribeStatblocks;
using DmTool.Application.Statblocks.Queries.ListCampaignStatblocks;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class StatblockTools(IMediator mediator)
{
    private const string DataHint =
        "The values by field id, as declared in 'statblock' of the campaign's rule plugin. For D&D 2024: size, type, "
        + "alignment, ac, initiative, hp, hpDice, speed, abilities { str: { score } }, saves [\"str\"], "
        + "skills [{ id, bonus }], vulnerabilities, resistances, immunities, gear, senses, languages, cr (text such as "
        + "\"1/2\"), and in Markdown traits, actions, bonusActions, reactions, legendaryActions. "
        + "With a base only the values that differ from it.";

    private const string BaseHint = "For a unique opponent: what it is based on. Pass at most one of baseEntryId and baseStatblockId.";

    [McpServerTool(Name = "list_statblocks", ReadOnly = true)]
    [Description("Lists the game master's own stat blocks of a campaign.")]
    public async Task<IReadOnlyList<StatblockResponse>> ListStatblocks(
        [Description("The id of the campaign (a UUID).")] Guid campaignId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ListCampaignStatblocksQuery(CampaignId.From(campaignId)), cancellationToken));

    [McpServerTool(Name = "get_statblock", ReadOnly = true)]
    [Description("Returns one stat block: its own values, and in data the values including those of its base.")]
    public async Task<StatblockViewResponse> GetStatblock(
        [Description("The id of the stat block (a UUID).")] Guid statblockId,
        [Description("Language of the summary and of a compendium base, en or de.")] string locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(async () =>
            (await mediator.Send(new DescribeStatblocksQuery([StatblockId.From(statblockId)], locale), cancellationToken))
            .SingleOrDefault() ?? throw new ResourceNotFoundException("stat block"));

    [McpServerTool(Name = "create_statblock")]
    [Description("Creates a stat block in a campaign. Without data it starts with the defaults. " + BaseHint)]
    public async Task<StatblockResponse> CreateStatblock(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        [Description("The name of the stat block.")] string name,
        [Description(DataHint)] JsonElement? data = null,
        [Description("Notes of the game master in Markdown.")] string? notes = null,
        [Description("A compendium entry id (<system>:<type>:<slug>).")] string? baseEntryId = null,
        [Description("The id of another stat block of the campaign (a UUID).")] Guid? baseStatblockId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new CreateStatblockCommand(
                CampaignId.From(campaignId),
                name,
                data?.GetRawText(),
                notes,
                baseEntryId,
                baseStatblockId is { } id ? StatblockId.From(id) : null),
            cancellationToken));

    [McpServerTool(Name = "copy_monster_to_statblock")]
    [Description("Creates an independent stat block with the values and texts of a compendium monster.")]
    public async Task<StatblockResponse> CopyMonsterToStatblock(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        [Description("The compendium entry id of the monster (<system>:<type>:<slug>).")] string entryId,
        [Description("The name of the stat block. Default: the name of the monster.")] string? name = null,
        [Description("Language of the copied texts, en or de.")] string locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new CopyCompendiumEntryCommand(CampaignId.From(campaignId), entryId, name, locale), cancellationToken));

    [McpServerTool(Name = "update_statblock")]
    [Description("Replaces name, values, notes and base of a stat block. Read it first with get_statblock and pass its own values, notes and base: what you leave out is removed. " + BaseHint)]
    public async Task<StatblockResponse> UpdateStatblock(
        [Description("The id of the stat block (a UUID).")] Guid statblockId,
        [Description("The name of the stat block.")] string name,
        [Description(DataHint)] JsonElement data,
        [Description("Notes of the game master in Markdown.")] string? notes = null,
        [Description("A compendium entry id (<system>:<type>:<slug>).")] string? baseEntryId = null,
        [Description("The id of another stat block of the campaign (a UUID).")] Guid? baseStatblockId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new UpdateStatblockCommand(
                StatblockId.From(statblockId),
                name,
                data.GetRawText(),
                notes,
                baseEntryId,
                baseStatblockId is { } id ? StatblockId.From(id) : null),
            cancellationToken));

    [McpServerTool(Name = "delete_statblock", Destructive = true)]
    [Description("Deletes a stat block; it can be restored with restore_statblock for 30 days.")]
    public async Task<Guid> DeleteStatblock(
        [Description("The id of the stat block (a UUID).")] Guid statblockId, CancellationToken cancellationToken) =>
        (await McpErrors.TranslateAsync(() => mediator.Send(
            new DeleteStatblockCommand(StatblockId.From(statblockId)), cancellationToken))).Value;

    [McpServerTool(Name = "restore_statblock")]
    [Description("Restores a deleted stat block.")]
    public async Task<StatblockResponse> RestoreStatblock(
        [Description("The id of the stat block (a UUID).")] Guid statblockId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new RestoreStatblockCommand(StatblockId.From(statblockId)), cancellationToken));
}
