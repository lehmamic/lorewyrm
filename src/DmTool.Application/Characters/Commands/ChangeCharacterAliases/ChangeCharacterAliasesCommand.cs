using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterAliases;

public sealed record ChangeCharacterAliasesCommand(CharacterId CharacterId, IReadOnlyList<string> Aliases)
    : ICommand<CharacterResponse>;
