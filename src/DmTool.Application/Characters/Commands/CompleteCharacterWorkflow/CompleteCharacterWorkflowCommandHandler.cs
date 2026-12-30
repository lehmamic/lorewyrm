using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;

public sealed class CompleteCharacterWorkflowCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    CharacterRuleEngine engine,
    CharacterCalculator calculator,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CompleteCharacterWorkflowCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(CompleteCharacterWorkflowCommand command, CancellationToken cancellationToken)
    {
        var completer = new CharacterWorkflowCompleter(
            characters, loader, rules, options, engine, calculator, policy, clock);
        var completed = await completer.CompleteAsync(command.CharacterId, command.Locale, command.Level, cancellationToken);

        return await responses.CreateAsync(completed.Character, cancellationToken);
    }
}
