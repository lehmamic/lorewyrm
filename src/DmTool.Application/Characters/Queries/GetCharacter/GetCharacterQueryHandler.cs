using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacter;

public sealed class GetCharacterQueryHandler(
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetCharacterQuery, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(GetCharacterQuery query, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(query.CharacterId, cancellationToken);
        await access.AuthorizeAsync(character, policy, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
