using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Compendium.Queries.CheckPrerequisites;
using DmTool.Application.Compendium.Queries.GetCompendiumEntries;
using DmTool.Application.Compendium.Queries.GetCompendiumFilters;
using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Application.Links.Queries.ListCompendiumLinkTargets;
using DmTool.Domain.Campaigns;
using DmTool.Server.GraphQL.Links;
using HotChocolate.Types.Pagination;
using Mediator;

namespace DmTool.Server.GraphQL.Compendium;

[ExtendObjectType<Query>]
internal static partial class CompendiumQueries
{
    [UsePaging(
        IncludeTotalCount = true,
        AllowBackwardPagination = false,
        DefaultPageSize = SearchCompendiumQuery.DefaultLimit,
        MaxPageSize = SearchCompendiumQuery.MaxLimit)]
    [GraphQLDescription("Searches the compendium of one rule system. With a campaign its unlocked books are included, else only the SRD. Without a campaign administrators find every book.")]
    public static async Task<Connection<CompendiumEntryModel>> GetCompendiumEntriesAsync(
        string systemId,
        IReadOnlyList<string>? types,
        string? search,
        IReadOnlyList<CompendiumFacetInput>? facets,
        [GraphQLDescription("The entry has every one of these tags.")] IReadOnlyList<string>? tags,
        [GraphQLDescription("The entry has at least one of these tags.")] IReadOnlyList<string>? anyTags,
        [ID("Campaign")] CampaignId? campaignId,
        int? first,
        string? after,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en",
        [GraphQLDescription("Includes the books assigned to the viewer, as for an own character.")] bool includeOwnBooks = false,
        [GraphQLDescription(
            "Only what is open to everyone in the campaign, such as when picking an opponent. "
            + "Leaves out what only the viewer may read; includeOwnBooks then has no effect.")]
        bool onlyUnlocked = false,
        [GraphQLDescription(
            "For the character of someone else: in a campaign only the unlocked books, without one also the books assigned to the viewer. "
            + "Without it administrators get every book outside a campaign. onlyUnlocked wins over it.")]
        bool onlyAssigned = false,
        [GraphQLDescription(
            "Leaves out the entries that their rule plugin or content pack marks as unlisted. "
            + "A search, facet or tag filter shows them nevertheless.")]
        bool hideUnlisted = false,
        [GraphQLDescription("Only the entries with a random table.")] bool onlyRollTables = false)
    {
        var scope = onlyUnlocked ? SourceScope.Campaign : ScopeOf(includeOwnBooks, onlyAssigned);
        var page = await mediator.Send(
            new SearchCompendiumQuery(
                systemId,
                types,
                search,
                locale,
                OffsetCursor.StartAfter(after),
                first ?? SearchCompendiumQuery.DefaultLimit,
                campaignId,
                [.. (facets ?? []).Select(facet => new SearchCompendiumFacet(facet.Key, facet.Values))],
                tags,
                anyTags,
                scope,
                hideUnlisted,
                onlyRollTables),
            cancellationToken);

        return OffsetCursor.ToConnection(
            page.Entries.Select(entry => CompendiumEntryModel.From(entry, locale, campaignId, scope)),
            page.Offset,
            page.HasNextPage,
            page.TotalCount);
    }

    [GraphQLDescription("The entry types with their counts and, for one type, the values to filter by. Entries of locked books are not counted.")]
    public static async Task<CompendiumFiltersModel> GetCompendiumFiltersAsync(
        string systemId,
        string? type,
        [ID("Campaign")] CampaignId? campaignId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        CompendiumFiltersModel.From(
            await mediator.Send(new GetCompendiumFiltersQuery(systemId, type, locale, campaignId), cancellationToken));

    [GraphQLDescription("Returns entries by id. An entry of a book that is closed to the viewer shows only its name.")]
    public static async Task<IReadOnlyList<CompendiumEntryModel>> GetCompendiumEntriesByIdsAsync(
        IReadOnlyList<string> ids,
        [ID("Campaign")] CampaignId? campaignId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en",
        [GraphQLDescription("Includes the books assigned to the viewer, as for an own character.")] bool includeOwnBooks = false,
        [GraphQLDescription(
            "For the character of someone else: in a campaign only the unlocked books, without one also the books assigned to the viewer. "
            + "Without it administrators get every book outside a campaign. onlyUnlocked wins over it.")]
        bool onlyAssigned = false,
        [GraphQLDescription(
            "Only what is open to everyone in the campaign, such as for a stat block. "
            + "Leaves out what only the viewer may read; includeOwnBooks then has no effect.")]
        bool onlyUnlocked = false,
        [GraphQLDescription(
            "The source of a book, such as phb-2024, whose version of the entries is wanted. "
            + "It changes nothing when this book is closed to the viewer or does not have the entry.")]
        string? preferredSource = null)
    {
        var scope = onlyUnlocked ? SourceScope.Campaign : ScopeOf(includeOwnBooks, onlyAssigned);
        var entries = await mediator.Send(new GetCompendiumEntriesQuery(ids, locale, campaignId, scope, preferredSource), cancellationToken);

        return [.. entries.Select(entry => CompendiumEntryModel.From(entry, locale, campaignId, scope, preferredSource))];
    }

    [GraphQLDescription("The compendium entries of one rule system that texts can link to. Entries of closed books are left out.")]
    public static async Task<IReadOnlyList<CompendiumLinkTargetModel>> GetCompendiumLinkTargetsAsync(
        string systemId,
        [ID("Campaign")] CampaignId? campaignId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en",
        [GraphQLDescription("Includes the books assigned to the viewer, as for an own character.")] bool includeOwnBooks = false,
        [GraphQLDescription(
            "For the character of someone else: in a campaign only the unlocked books, without one also the books assigned to the viewer. "
            + "Without it administrators get every book outside a campaign.")]
        bool onlyAssigned = false) =>
        [
            .. (await mediator.Send(
                    new ListCompendiumLinkTargetsQuery(systemId, campaignId, ScopeOf(includeOwnBooks, onlyAssigned), locale),
                    cancellationToken))
                .Select(CompendiumLinkTargetModel.From),
        ];

    [GraphQLDescription("Checks the prerequisites of compendium entries against a character draft given as JSON.")]
    public static async Task<IReadOnlyList<PrerequisiteCheckModel>> CheckPrerequisitesAsync(
        IReadOnlyList<string> entryIds,
        string character,
        [ID("Campaign")] CampaignId? campaignId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        [
            .. (await mediator.Send(
                    new CheckPrerequisitesQuery(entryIds, JsonArguments.Parse(character, "character"), campaignId),
                    cancellationToken))
                .Select(PrerequisiteCheckModel.From),
        ];

    private static SourceScope ScopeOf(bool includeOwnBooks, bool onlyAssigned) =>
        (includeOwnBooks, onlyAssigned) switch
        {
            (_, true) => SourceScope.OthersCharacter,
            (true, false) => SourceScope.Character,
            _ => SourceScope.Reader,
        };
}
