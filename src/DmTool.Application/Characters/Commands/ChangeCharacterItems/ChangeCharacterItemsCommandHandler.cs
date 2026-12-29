using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Play;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterItems;

public sealed class ChangeCharacterItemsCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterCalculator calculator,
    CharacterRuleEngine engine,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterItemsCommand, CharacterItemsChangeResponse>
{
    public async ValueTask<CharacterItemsChangeResponse> Handle(
        ChangeCharacterItemsCommand command, CancellationToken cancellationToken)
    {
        if (new object?[] { command.Add, command.Change, command.Remove }.Count(part => part is not null) != 1)
        {
            throw new InvalidInputException("Name exactly one item to add, change or remove.");
        }

        var changer = new CharacterPlayChanger(
            characters, loader, rules, options, replacements, calculator, policy, clock);
        CharacterCalculation? calculation = null;
        IReadOnlyList<PlayItemResponse> items = [];
        IReadOnlyList<PlayAttackResponse> attacks = [];
        PlayContext? latest = null;
        var character = await changer.ChangeAsync(
            command.CharacterId,
            async context =>
            {
                latest = context;
                calculation = context.Character.Calculation;
                var reader = engine.Reader(context, command.Locale, cancellationToken);
                items = await reader.ItemsAsync();
                attacks = reader.Attacks(calculation);
                return await PatchAsync(command, context, reader.Sheet, cancellationToken);
            },
            cancellationToken);

        var after = engine.Reader(latest! with { Character = character }, command.Locale, cancellationToken);
        var current = await after.ItemsAsync();
        var currentAttacks = after.Attacks(character.Calculation);

        return new CharacterItemsChangeResponse(
            character.Id.Value,
            [.. current.Where(item => items.All(former => !IsSame(former, item)))],
            [.. items.Where(former => current.All(item => item.Id != former.Id))],
            after.CalculatedChanges(calculation),
            [.. currentAttacks.Except(attacks)],
            [.. attacks.Except(currentAttacks)],
            character.Calculation?.ContentPacks is null);
    }

    private static bool IsSame(PlayItemResponse left, PlayItemResponse right) =>
        left.Id == right.Id
        && left.Quantity == right.Quantity
        && left.IsEquipped == right.IsEquipped
        && left.Note == right.Note
        && left.States.SequenceEqual(right.States);

    private async Task<string> PatchAsync(
        ChangeCharacterItemsCommand command, PlayContext context, PlaySheet sheet, CancellationToken cancellationToken)
    {
        var character = context.Character;
        var play = CharacterPlay.Read(character.Play);
        // Without a calculation the starting equipment is unknown and the first change would drop it
        if (play[CharacterPlay.Inventory] is null && character.Calculation is null)
        {
            throw new InvalidInputException(
                "The values of this character are not calculated yet, so its items cannot be changed.");
        }

        var editor = new InventoryEditor(
            play[CharacterPlay.Inventory] as JsonObject,
            CharacterPlay.CalculatedInventoryOf(character),
            play[CharacterPlay.InventoryOrder] as JsonArray);

        if (command.Add is { } addition)
        {
            await AddAsync(editor, addition, context, sheet, cancellationToken);
        }
        else if (command.Change is { } edit)
        {
            Edit(editor, edit);
        }
        else
        {
            editor.Remove(command.Remove!);
        }

        return editor.Patch().ToJsonString();
    }

    private static void Edit(InventoryEditor editor, CharacterItemEdit edit)
    {
        editor.Require(edit.ItemId);
        if (edit.Quantity is { } quantity)
        {
            editor.SetQuantity(edit.ItemId, Checked(quantity));
        }

        if (edit.Note is { } note)
        {
            editor.SetNote(edit.ItemId, note);
        }

        if (edit.IsEquipped is { } isEquipped)
        {
            editor.Equip(edit.ItemId, isEquipped);
        }

        foreach (var (state, isOn) in edit.States ?? new Dictionary<string, bool>())
        {
            editor.SetState(edit.ItemId, state, isOn);
        }
    }

    private static int Checked(int quantity) =>
        quantity is >= 1 and <= InventoryEditor.MaxQuantity
            ? quantity
            : throw new InvalidInputException(
                $"A quantity is from 1 to {InventoryEditor.MaxQuantity}. Remove the item to have none of it.");

    private async Task AddAsync(
        InventoryEditor editor,
        CharacterItemAddition addition,
        PlayContext context,
        PlaySheet sheet,
        CancellationToken cancellationToken)
    {
        var quantity = Checked(addition.Quantity);
        if (string.IsNullOrWhiteSpace(addition.EntryId) == string.IsNullOrWhiteSpace(addition.Name))
        {
            throw new InvalidInputException("An item to add has either the id of an entry or a name of its own.");
        }

        var id = addition.EntryId is { } entry && !string.IsNullOrWhiteSpace(entry)
            ? editor.AddEntry(await OfferedAsync(entry, context, sheet, cancellationToken), quantity, addition.Note)
            : editor.AddOwn(addition.Name!, quantity, addition.Note);
        if (addition.IsEquipped is not { } isEquipped)
        {
            return;
        }

        if (editor.Require(id).IsEquipped is null && editor.Require(id).Entry is not null)
        {
            editor.UseDerived(await CalculatedWithAsync(editor, context, cancellationToken));
        }

        editor.Equip(id, isEquipped);
    }

    // The rules say only for carried items whether and where they are worn
    private async Task<JsonObject?> CalculatedWithAsync(
        InventoryEditor editor, PlayContext context, CancellationToken cancellationToken)
    {
        var character = context.Character;
        var plugin = context.RuleSet.RequirePlugin();
        var play = CharacterPlay.Read(character.Play);
        play[CharacterPlay.Inventory] = editor.Inventory.DeepClone();
        try
        {
            var calculation = await calculator.ComputeAsync(
                CharacterAdditions.AddTo(character.RequireFinishedState(), character.Additions),
                play.ToJsonString(),
                plugin,
                engine.Open((context.RuleSet.SystemId, context.RuleSet.Major), plugin, context.Access),
                cancellationToken);
            return JsonNode.Parse(calculation.Stats)![CharacterPlay.Inventory] as JsonObject;
        }
        catch (Abstractions.RuleEngine.RuleEngineException)
        {
            throw new InvalidInputException(
                "The values of this character cannot be calculated, so add the item without equipping it.");
        }
    }

    // Only what the inventory of the sheet offers, and only of open books
    private async Task<string> OfferedAsync(
        string sent, PlayContext context, PlaySheet sheet, CancellationToken cancellationToken)
    {
        var id = context.Replacements.InId(sent);
        var plugin = context.RuleSet.RequirePlugin();
        if (sheet.ItemFilter is { } filter)
        {
            var (parsed, open) = await options.OfferedIdsAsync(
                filter, context.Character.RuleSystemId, plugin, context.Access, cancellationToken);
            if (open.Contains(id)
                && await engine.Open((context.RuleSet.SystemId, context.RuleSet.Major), plugin, context.Access)
                    .FindEntryAsync(id, cancellationToken) is { } found
                && parsed.Matches(
                    id, found.GetProperty("type").GetString()!, Workflows.PluginTexts.Strings(found, "tags")))
            {
                return id;
            }
        }

        if ((await options.ClosedAsync([id], plugin, context.Access, cancellationToken)).Count > 0)
        {
            await options.EnsureAllOpenAsync(
                [id], context.Character.RuleSystemId, plugin, context.Access, cancellationToken);
        }

        throw new InvalidInputException(
            $"The inventory does not offer the entry '{sent}'. Search the compendium for items, or add it by name.");
    }
}
