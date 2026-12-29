using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.CreateCharacterSecret;

public sealed record CreateCharacterSecretCommand(CharacterId CharacterId, CharacterSecretContent Content)
    : ICommand<CharacterSecretResponse>;
