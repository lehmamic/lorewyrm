using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Application.Characters;

public sealed class CharacterAdditionEditor(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterAccess access,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterCalculator calculator,
    CharacterResponses responses,
    IClock clock)
{
    public const int MaxRetries = 3;

    internal async Task<CharacterResponse> ChangeAsync(
        CharacterId id,
        string entryId,
        IAuthorizationPolicy policy,
        Func<Character, CompendiumEntryId, Instant, IEnumerable<CharacterAddition>> touched,
        Action<Character, CompendiumEntryId, Instant> change,
        CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            try
            {
                return await ChangeOnceAsync(id, entryId, policy, touched, change, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
            }
        }
    }

    private async Task<CharacterResponse> ChangeOnceAsync(
        CharacterId id,
        string entryId,
        IAuthorizationPolicy policy,
        Func<Character, CompendiumEntryId, Instant, IEnumerable<CharacterAddition>> touched,
        Action<Character, CompendiumEntryId, Instant> change,
        CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(id, policy, cancellationToken);
        var allowed = access.AdditionAccessOf(character, campaign, policy);
        if (allowed == CharacterAdditionAccess.None)
        {
            throw new AccessDeniedException("Only the game master of the campaign changes the additions of a character.");
        }

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var renamed = await replacements.LoadAsync(character.RuleSystemId, ruleSet.Plugin, cancellationToken);
        var entry = renamed.InId(entryId);
        if (!CompendiumEntryId.IsValid(entry))
        {
            throw new InvalidInputException($"'{entryId}' is not the id of an entry.");
        }

        var changed = CompendiumEntryId.From(entry);
        var now = clock.GetCurrentInstant();
        if (allowed != CharacterAdditionAccess.All
            && touched(character, changed, now).Any(addition => addition.IsFromGameMaster))
        {
            throw new AccessDeniedException(
                "Only the game master of the campaign changes an addition of the game master.");
        }

        change(character, changed, now);
        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        await RecalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }

    private async Task RecalculateAsync(
        Character character, CharacterRuleSet ruleSet, SourceAccess bookAccess, CancellationToken cancellationToken)
    {
        var former = character.Calculation;
        var locked = await options.FindLockedInAsync(character, ruleSet.Plugin, bookAccess, cancellationToken);
        if (locked.Count > 0 && former is null)
        {
            return;
        }

        var requested = await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        if (former is null || locked.Count == 0)
        {
            return;
        }

        // A plugin may leave out a granted entry that it cannot read
        var isStillFrozen = locked.Any(entry => requested.Contains(entry.Entry?.Id.Value ?? entry.Id))
            || (await options.FindLockedInAsync(character, ruleSet.Plugin, bookAccess, cancellationToken)).Count > 0;
        if (isStillFrozen)
        {
            character.RecordCalculation(former.AsOutdated());
        }
    }
}
