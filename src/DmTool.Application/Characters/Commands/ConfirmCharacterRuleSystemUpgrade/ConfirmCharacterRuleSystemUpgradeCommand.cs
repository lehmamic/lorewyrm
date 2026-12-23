using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ConfirmCharacterRuleSystemUpgrade;

public sealed record ConfirmCharacterRuleSystemUpgradeCommand(CharacterId CharacterId) : ICommand<CharacterResponse>;
