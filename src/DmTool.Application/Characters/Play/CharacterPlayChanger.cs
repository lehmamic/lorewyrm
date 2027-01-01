using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Application.Characters.Play;

internal sealed class CharacterPlayChanger(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterCalculator calculator,
    IAuthorizationPolicy policy,
    IClock clock)
{
    public const int MaxRetries = 3;

    public async Task<PlayContext> OpenAsync(Character character, Campaign? campaign, CancellationToken cancellationToken)
    {
        character.RequireFinishedState();

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var renamed = await replacements.LoadAsync(character.RuleSystemId, ruleSet.Plugin, cancellationToken);
        var access = await options.AccessAsync(character, campaign, cancellationToken);
        return new PlayContext(character, campaign, ruleSet, renamed, access);
    }

    public async Task<bool> IsFrozenAsync(PlayContext context, CancellationToken cancellationToken) =>
        context.Character.MigrationHold is not null
        || (await options.FindLockedInAsync(context.Character, context.RuleSet.Plugin, context.Access, cancellationToken))
            .Count > 0;

    // The patch is built again from the freshly loaded character when someone else saved in between
    public async Task<Character> ChangeAsync(
        CharacterId id, Func<PlayContext, Task<string>> patchOf, CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            try
            {
                return await ApplyAsync(id, patchOf, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
            }
        }
    }

    private async Task<Character> ApplyAsync(
        CharacterId id, Func<PlayContext, Task<string>> patchOf, CancellationToken cancellationToken)
    {
        var (loaded, campaign) = await loader.LoadForEditAsync(id, policy, cancellationToken);
        var context = await OpenAsync(loaded, campaign, cancellationToken);
        var (character, _, ruleSet, renamed, access) = context;
        var before = CharacterPlay.Read(character.Play);
        var knownInventory = CharacterPlay.InventoryOf(character);
        var after = CharacterPlay.Patch(character.Play, renamed.InSentJson(await patchOf(context)));
        HoldingTurns.EnsureAllowed(before, after, campaign, policy);

        var added = CharacterPlay.ReferencesOf(after).ToHashSet(StringComparer.Ordinal);
        added.ExceptWith(CharacterPlay.ReferencesOf(before));
        added.ExceptWith(CharacterPlay.EntriesOf(knownInventory));
        await options.EnsureAllOpenAsync(added, character.RuleSystemId, ruleSet.Plugin, access, cancellationToken);
        var held = ItemContents.NewIn(knownInventory, after[CharacterPlay.Inventory] as JsonObject);
        if (held.Count > 0)
        {
            await options.EnsureMayHoldAsync(
                held, character.RuleSystemId, ruleSet.RequirePlugin(), access, cancellationToken);
        }

        if (CharacterPlay.NeedsCalculation(
                before, after, knownInventory, CharacterPlay.CalculatedInventoryOf(character))
            && await IsFrozenAsync(context, cancellationToken))
        {
            throw new InvalidInputException(
                "Equipment and overridden values cannot change while an option of this character is not available or its migration is open.");
        }

        character.ChangePlay(after.ToJsonString(), clock.GetCurrentInstant());
        if (CharacterPlay.ChangesCalculation(before, after) && !await IsFrozenAsync(context, cancellationToken))
        {
            await calculator.CalculateAsync(character, ruleSet, access, cancellationToken);
            // A frozen character only gets items back that it had, so its states are not checked again
            ItemStates.EnsureAllowed(
                knownInventory, after[CharacterPlay.Inventory] as JsonObject, ruleSet.Plugin, character.Calculation);
        }

        await characters.UpdateAsync(character, cancellationToken);
        return character;
    }
}
