using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.DeleteCharacter;

public sealed record DeleteCharacterCommand(CharacterId CharacterId) : ICommand<CharacterId>;
