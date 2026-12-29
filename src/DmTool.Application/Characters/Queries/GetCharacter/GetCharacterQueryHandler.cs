using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacter;

public sealed class GetCharacterQueryHandler(
    CharacterLoader loader,
    CharacterResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetCharacterQuery, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(GetCharacterQuery query, CancellationToken cancellationToken)
    {
        var (character, _) = await loader.LoadForReadAsync(query.CharacterId, policy, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
