using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListLockedOptions;

public sealed class ListLockedOptionsQueryHandler(
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterOptions options,
    BookCatalog books,
    CharacterAccess access,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListLockedOptionsQuery, IReadOnlyList<LockedOptionResponse>>
{
    public async ValueTask<IReadOnlyList<LockedOptionResponse>> Handle(
        ListLockedOptionsQuery query, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(query.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
        if (character.State is null)
        {
            return [];
        }

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var locked = await options.FindLockedAsync(
            CharacterOptions.UsedBy(character),
            character.RuleSystemId,
            ruleSet.Plugin,
            await options.AccessAsync(character, campaign, cancellationToken),
            cancellationToken);
        if (locked.Count == 0)
        {
            return [];
        }

        var chosen = CharacterOptions.ChosenIn(character);
        var catalog = (await books.ListAsync(cancellationToken)).ToDictionary(book => book.Id);

        return
        [
            .. locked.Select(option => new LockedOptionResponse(
                option.Id,
                option.NameIn(query.Locale),
                option.Entry?.Type,
                [.. BooksOf(option.Entry).Select(id => catalog.TryGetValue(id, out var book)
                    ? book.Name.Resolve(query.Locale, book.OriginalLanguage).Text
                    : id.Source)],
                chosen.Contains(option.Id))),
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
