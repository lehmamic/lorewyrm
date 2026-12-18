using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListMyCharacters;

[AllowWithoutResourceAuthorization("Lists only the characters the caller owns.")]
public sealed class ListMyCharactersQueryHandler(
    ICharacterRepository characters, CharacterResponses responses, ICurrentUser currentUser)
    : IQueryHandler<ListMyCharactersQuery, IReadOnlyList<CharacterResponse>>
{
    public async ValueTask<IReadOnlyList<CharacterResponse>> Handle(
        ListMyCharactersQuery query, CancellationToken cancellationToken)
    {
        Character[] mine =
        [
            .. (await characters.ListByOwnerAsync(currentUser.Id, cancellationToken))
                .OrderBy(character => character.CreatedAt)
                .ThenBy(character => character.Id.Value),
        ];

        return await responses.CreateAsync(mine, cancellationToken);
    }
}
