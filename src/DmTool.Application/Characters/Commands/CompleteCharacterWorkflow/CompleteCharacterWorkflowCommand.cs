using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;

public sealed record CompleteCharacterWorkflowCommand(
    CharacterId CharacterId, string Locale = "en", PluginCompatibility? Client = null)
    : ICommand<CharacterResponse>;
