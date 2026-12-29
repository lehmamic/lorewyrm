using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterSecret;

public sealed record ChangeCharacterSecretCommand(CharacterSecretId SecretId, CharacterSecretContent Content)
    : ICommand<CharacterSecretResponse>;
