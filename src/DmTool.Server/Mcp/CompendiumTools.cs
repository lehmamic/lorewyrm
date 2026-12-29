using System.ComponentModel;
using System.Text.Json;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Queries.CheckPrerequisites;
using DmTool.Application.Compendium.Queries.GetCompendiumEntries;
using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Domain.Campaigns;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class CompendiumTools(IMediator mediator)
{
    [McpServerTool(Name = "search_compendium", ReadOnly = true)]
    [Description(
        "Searches the compendium of one rule system (spells, monsters, magic items, rules and more). "
        + "Without a campaign only the SRD; with a campaign also the books unlocked in it. Without a campaign administrators find every book. "
        + "Long results come in pages: hasNextPage says that there are more than returned, totalCount how many. Move the offset.")]
    public async Task<CompendiumPageResponse> SearchCompendium(
        [Description("The rule system id, e.g. dnd-2024.")] string systemId,
        [Description("Text to look for in the names, in any language.")] string? search = null,
        [Description("Entry types to include, e.g. spell, monster, magic-item, rule. All when empty.")] string[]? types = null,
        [Description("Language of the texts, en or de.")] string locale = "en",
        [Description("How many entries to skip.")] int offset = 0,
        [Description("How many entries to return, at most 200.")] int limit = SearchCompendiumQuery.DefaultLimit,
        [Description("An optional campaign (a UUID) whose unlocked books are included. Without it only the SRD.")] Guid? campaignId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SearchCompendiumQuery(systemId, types, search, locale, offset, limit, ToCampaignId(campaignId)), cancellationToken));

    [McpServerTool(Name = "get_compendium_entries", ReadOnly = true)]
    [Description(
        "Returns compendium entries by their ids (<system>:<type>:<slug>), across rule systems. Unknown ids are left out. "
        + "An entry of a book that is closed to the caller is restricted: only its name, which is only in the book. "
        + "completion names the parts that the book does not have and that come from the SRD.")]
    public async Task<IReadOnlyList<CompendiumEntryResponse>> GetCompendiumEntries(
        [Description("The entry ids, e.g. dnd-2024:spell:fire-bolt.")] string[] ids,
        [Description("Language of the texts, en or de.")] string locale = "en",
        [Description("An optional campaign (a UUID) whose unlocked books are included. Without it only the SRD.")] Guid? campaignId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new GetCompendiumEntriesQuery(ids, locale, ToCampaignId(campaignId)), cancellationToken));

    [McpServerTool(Name = "check_prerequisites", ReadOnly = true)]
    [Description("Checks whether a character draft meets the prerequisites of compendium entries and lists the unmet conditions.")]
    public async Task<IReadOnlyList<PrerequisiteCheckResponse>> CheckPrerequisites(
        [Description("The entry ids to check, e.g. dnd-2024:feat:grappler.")] string[] entryIds,
        [Description("The character draft: { systemId, level, values, choices, entries }.")] JsonElement character,
        [Description("An optional campaign (a UUID) whose unlocked books are included. Without it only the SRD.")] Guid? campaignId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new CheckPrerequisitesQuery(entryIds, character, ToCampaignId(campaignId)), cancellationToken));

    private static CampaignId? ToCampaignId(Guid? value) => value is { } id ? CampaignId.From(id) : null;
}
