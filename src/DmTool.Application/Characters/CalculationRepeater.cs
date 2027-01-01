using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Application.Characters;

public sealed class CalculationRepeater(
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterOptions options,
    CharacterCalculator calculator,
    IClock clock)
{
    public async Task RepeatIfDueAsync(Character character, Campaign? campaign, CancellationToken cancellationToken)
    {
        if (!character.IsCalculationDue(clock.GetCurrentInstant()))
        {
            return;
        }

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        if (ruleSet.Plugin is null)
        {
            return;
        }

        // The owner's books, so that who reads the character has no say in what is stored
        var access = await options.AccessOfOwnerAsync(character, campaign, withBooksOfCaller: true, cancellationToken);
        if ((await options.FindLockedInAsync(character, ruleSet.Plugin, access, cancellationToken)).Count > 0)
        {
            return;
        }

        await calculator.CalculateAsync(character, ruleSet, access, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);
    }
}
