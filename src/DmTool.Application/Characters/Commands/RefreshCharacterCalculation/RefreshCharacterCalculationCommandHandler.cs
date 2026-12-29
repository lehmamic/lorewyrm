using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Characters.Commands.RefreshCharacterCalculation;

public sealed class RefreshCharacterCalculationCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    CharacterCalculator calculator,
    CharacterResponses responses,
    IAuthorizationPolicy policy)
    : ICommandHandler<RefreshCharacterCalculationCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(
        RefreshCharacterCalculationCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);
        character.RequireFinishedState();

        if (character.MigrationHold is not null)
        {
            return await responses.CreateAsync(character, cancellationToken);
        }

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        var locked = await options.FindLockedInAsync(
            character, ruleSet.Plugin, bookAccess, cancellationToken);
        if (locked.Count == 0)
        {
            await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
            await characters.UpdateAsync(character, cancellationToken);
        }

        return await responses.CreateAsync(character, cancellationToken);
    }
}
