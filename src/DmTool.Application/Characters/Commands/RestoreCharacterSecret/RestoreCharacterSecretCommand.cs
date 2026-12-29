using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.RestoreCharacterSecret;

public sealed record RestoreCharacterSecretCommand(CharacterSecretId SecretId) : ICommand<CharacterSecretResponse>;
