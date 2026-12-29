using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListCharacterSecrets;

public sealed class ListCharacterSecretsQueryHandler(
    ICharacterRepository characters, CharacterAccess access, CharacterSecrets secrets, IAuthorizationPolicy policy)
    : IQueryHandler<ListCharacterSecretsQuery, IReadOnlyList<CharacterSecretResponse>>
{
    public async ValueTask<IReadOnlyList<CharacterSecretResponse>> Handle(
        ListCharacterSecretsQuery query, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(query.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeReadAsync(character, policy, cancellationToken);

        return await secrets.ListAsync(character, campaign, policy, cancellationToken);
    }
}
