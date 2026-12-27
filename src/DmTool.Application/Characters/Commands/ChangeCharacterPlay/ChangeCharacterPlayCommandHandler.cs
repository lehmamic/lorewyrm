using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterPlay;

public sealed class ChangeCharacterPlayCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterCalculator calculator,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterPlayCommand, CharacterResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<CharacterResponse> Handle(ChangeCharacterPlayCommand command, CancellationToken cancellationToken)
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

    private async Task<CharacterResponse> ChangeAsync(ChangeCharacterPlayCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadAsync(command.CharacterId, policy, cancellationToken);
        character.RequireFinishedState();

        var before = CharacterPlay.Read(character.Play);
        var knownInventory = CharacterPlay.InventoryOf(character);
        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var renamed = await replacements.LoadAsync(character.RuleSystemId, ruleSet.Plugin, cancellationToken);
        var after = CharacterPlay.Patch(character.Play, renamed.InSentJson(command.Patch));
        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);

        var added = CharacterPlay.ReferencesOf(after).ToHashSet(StringComparer.Ordinal);
        added.ExceptWith(CharacterPlay.ReferencesOf(before));
        added.ExceptWith(CharacterPlay.EntriesOf(knownInventory));
        await options.EnsureAllOpenAsync(
            added, character.RuleSystemId, ruleSet.Plugin, bookAccess, cancellationToken);

        if (CharacterPlay.NeedsCalculation(
                before, after, knownInventory, CharacterPlay.CalculatedInventoryOf(character))
            && await IsFrozenAsync())
        {
            throw new InvalidInputException(
                "Equipment and overridden values cannot change while an option of this character is not available or its migration is open.");
        }

        character.ChangePlay(after.ToJsonString(), clock.GetCurrentInstant());
        if (CharacterPlay.ChangesCalculation(before, after) && !await IsFrozenAsync())
        {
            await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
            // A frozen character only gets items back that it had, so its states are not checked again
            ItemStates.EnsureAllowed(
                knownInventory, after[CharacterPlay.Inventory] as JsonObject, ruleSet.Plugin, character.Calculation);
        }

        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);

        async Task<bool> IsFrozenAsync() =>
            character.MigrationHold is not null
            || (await options.FindLockedInAsync(character, ruleSet.Plugin, bookAccess, cancellationToken)).Count > 0;
    }
}
