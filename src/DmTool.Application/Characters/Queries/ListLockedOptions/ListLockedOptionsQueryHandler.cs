using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListLockedOptions;

public sealed class ListLockedOptionsQueryHandler(
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    BookCatalog books,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListLockedOptionsQuery, IReadOnlyList<LockedOptionResponse>>
{
    public async ValueTask<IReadOnlyList<LockedOptionResponse>> Handle(
        ListLockedOptionsQuery query, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForReadAsync(query.CharacterId, policy, cancellationToken);
        if (character.State is null)
        {
            return [];
        }

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var locked = await options.FindLockedInAsync(
            character,
            ruleSet.Plugin,
            await options.AccessAsync(character, campaign, cancellationToken),
            cancellationToken);
        if (locked.Count == 0)
        {
            return [];
        }

        var catalog = (await books.ListIncludingRetiredAsync(cancellationToken)).ToDictionary(book => book.Id);

        return
        [
            .. locked.Select(option => new LockedOptionResponse(
                option.Id,
                option.NameIn(query.Locale),
                option.Entry?.Type,
                [.. BooksOf(option.Entry).Select(id => catalog.TryGetValue(id, out var book)
                    ? book.Name.Resolve(query.Locale, book.OriginalLanguage).Text
                    : id.Source)],
                option.IsChosen,
                option.IsItem)),
        ];
    }

    private static IEnumerable<BookId> BooksOf(CompendiumEntry? entry) =>
        entry is null
            ? []
            : entry.Sources
                .Where(source => source.Kind == SourceKind.Book)
                .Select(source => BookId.Of(entry.SystemId, source.Source))
                .Distinct();
}
