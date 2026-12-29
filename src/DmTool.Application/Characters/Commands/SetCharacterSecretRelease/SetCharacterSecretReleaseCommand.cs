using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.SetCharacterSecretRelease;

public sealed record SetCharacterSecretReleaseCommand(CharacterSecretId SecretId, bool IsReleased)
    : ICommand<CharacterSecretResponse>;
