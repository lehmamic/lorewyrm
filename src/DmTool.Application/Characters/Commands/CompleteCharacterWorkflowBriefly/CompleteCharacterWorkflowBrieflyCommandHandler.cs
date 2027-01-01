using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Play;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.CompleteCharacterWorkflowBriefly;

public sealed class CompleteCharacterWorkflowBrieflyCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterRuleEngine engine,
    CharacterCalculator calculator,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CompleteCharacterWorkflowBrieflyCommand, CharacterCompletionResponse>
{
    public async ValueTask<CharacterCompletionResponse> Handle(
        CompleteCharacterWorkflowBrieflyCommand command, CancellationToken cancellationToken)
    {
        var completer = new CharacterWorkflowCompleter(
            characters, loader, rules, options, engine, calculator, policy, clock);
        var completed = await completer.CompleteAsync(command.CharacterId, command.Locale, command.Level, cancellationToken);
        var character = completed.Character;
        if (character is { Draft: { } draft, WorkflowBase: { } passed })
        {
            return new CharacterCompletionResponse(
                character.Id.Value,
                character.Name,
                CharacterState.LevelOf(passed),
                [],
                [],
                IsOutOfDate: false,
                OpenWorkflowResponse.Of(draft, PluginWorkflow.AllOf(completed.RuleSet.RequirePlugin().Pack), command.Locale),
                CharacterState.StartLevelOf(passed));
        }

        var renamed = await replacements.LoadAsync(character.RuleSystemId, completed.RuleSet.Plugin, cancellationToken);
        var reader = await engine.ReaderAsync(
            new PlayContext(character, completed.Campaign, completed.RuleSet, renamed, completed.Access),
            command.Locale,
            cancellationToken);

        return new CharacterCompletionResponse(
            character.Id.Value,
            character.Name,
            CharacterState.LevelOf(character.State),
            reader.Resources(),
            reader.Calculated(),
            character.Calculation?.IsMarkedOutdated != false);
    }
}
