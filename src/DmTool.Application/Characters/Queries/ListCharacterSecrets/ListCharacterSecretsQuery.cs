using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListCharacterSecrets;

public sealed record ListCharacterSecretsQuery(CharacterId CharacterId)
    : IQuery<IReadOnlyList<CharacterSecretResponse>>;
