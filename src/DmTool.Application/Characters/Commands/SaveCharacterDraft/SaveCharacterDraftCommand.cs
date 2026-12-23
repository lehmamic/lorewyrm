using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Commands.SaveCharacterDraft;

public sealed record SaveCharacterDraftCommand(
    CharacterId CharacterId, string StepId, string State, string? Name, PluginCompatibility? Client = null)
    : ICommand<CharacterResponse>;
