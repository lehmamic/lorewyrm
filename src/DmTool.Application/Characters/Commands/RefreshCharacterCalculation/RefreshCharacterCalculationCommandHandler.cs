using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Characters.Commands.RefreshCharacterCalculation;

public sealed class RefreshCharacterCalculationCommandHandler(
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterOptions options,
    CharacterCalculator calculator,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy)
    : ICommandHandler<RefreshCharacterCalculationCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(
        RefreshCharacterCalculationCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
        character.RequireFinishedState();

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        var locked = await options.FindLockedAsync(
            CharacterOptions.UsedBy(character), character.RuleSystemId, ruleSet.Plugin, bookAccess, cancellationToken);
        if (locked.Count == 0)
        {
            await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
            await characters.UpdateAsync(character, cancellationToken);
        }

        return await responses.CreateAsync(character, cancellationToken);
    }
}
