using System.Globalization;
using System.Text;
using System.Text.Json;
using DmTool.Application.Compendium.Queries.CheckPrerequisites;
using DmTool.Application.Compendium.Queries.GetCompendiumEntries;
using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Domain;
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
    public static async Task<Connection<CompendiumEntryModel>> GetCompendiumEntriesAsync(
        string systemId,
        IReadOnlyList<string>? types,
        string? search,
        int? first,
        string? after,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en")
    {
        var offset = after is null ? 0 : Offset(after) + 1;
        var page = await mediator.Send(
            new SearchCompendiumQuery(systemId, types, search, locale, offset, first ?? SearchCompendiumQuery.DefaultLimit),
            cancellationToken);

        var edges = page.Entries
            .Select((entry, index) => new Edge<CompendiumEntryModel>(CompendiumEntryModel.From(entry), Cursor(offset + index)))
            .ToArray();

        return new Connection<CompendiumEntryModel>(
            edges,
            new ConnectionPageInfo(page.HasNextPage, offset > 0, edges.FirstOrDefault()?.Cursor, edges.LastOrDefault()?.Cursor),
            page.TotalCount);
    }

    public static async Task<IReadOnlyList<CompendiumEntryModel>> GetCompendiumEntriesByIdsAsync(
        IReadOnlyList<string> ids, [Service] IMediator mediator, CancellationToken cancellationToken, string locale = "en") =>
        [.. (await mediator.Send(new GetCompendiumEntriesQuery(ids, locale), cancellationToken)).Select(CompendiumEntryModel.From)];

    [GraphQLDescription("Checks the prerequisites of compendium entries against a character draft given as JSON.")]
    public static async Task<IReadOnlyList<PrerequisiteCheckModel>> CheckPrerequisitesAsync(
        IReadOnlyList<string> entryIds, string character, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        JsonElement draft;
        try
        {
            using var document = JsonDocument.Parse(character);
            draft = document.RootElement.Clone();
        }
        catch (JsonException exception)
        {
            throw new DomainException($"The character is no valid JSON ({exception.Message}).");
        }

        return [.. (await mediator.Send(new CheckPrerequisitesQuery(entryIds, draft), cancellationToken)).Select(PrerequisiteCheckModel.From)];
    }

    private static string Cursor(int offset) =>
        Convert.ToBase64String(Encoding.UTF8.GetBytes(offset.ToString(CultureInfo.InvariantCulture)));

    private static int Offset(string cursor)
    {
        try
        {
            var text = Encoding.UTF8.GetString(Convert.FromBase64String(cursor));
            return int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out var offset)
                ? offset
                : throw new DomainException("The cursor is invalid.");
        }
        catch (FormatException)
        {
            throw new DomainException("The cursor is invalid.");
        }
    }
}
