using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.RemoveCharacterAddition;

public sealed class RemoveCharacterAdditionCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterAccess access,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterCalculator calculator,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RemoveCharacterAdditionCommand, CharacterResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<CharacterResponse> Handle(RemoveCharacterAdditionCommand command, CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            try
            {
                return await ChangeAsync(command, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
            }
        }
    }

    private async Task<CharacterResponse> ChangeAsync(RemoveCharacterAdditionCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadAsync(command.CharacterId, policy, cancellationToken);
        access.EnsureCanChangeAdditions(character, campaign, policy);

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.Plugin;
        var renamed = await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken);
        var entry = renamed.InId(command.EntryId);
        if (!CompendiumEntryId.IsValid(entry))
        {
            throw new InvalidInputException($"'{command.EntryId}' is not the id of an entry.");
        }

        character.RemoveAddition(CompendiumEntryId.From(entry), clock.GetCurrentInstant());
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
        if (locked.Count == 0)
        {
            return;
        }

        // A plugin may leave out a granted entry that it cannot read
        var isStillFrozen = locked.Any(entry => requested.Contains(entry.Entry?.Id.Value ?? entry.Id))
            || (await options.FindLockedInAsync(character, ruleSet.Plugin, bookAccess, cancellationToken)).Count > 0;
        if (isStillFrozen)
        {
            character.RecordCalculation(former!);
        }
    }
}
