using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.DeleteCharacterSecret;

public sealed record DeleteCharacterSecretCommand(CharacterSecretId SecretId) : ICommand<CharacterSecretId>;
