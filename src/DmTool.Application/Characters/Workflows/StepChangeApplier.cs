using System.Text.Json;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters.Workflows;

// Applies the changes of one step to the draft, judged one after the other, nothing is saved here
internal sealed class StepChangeApplier(CharacterWorkflowContext context, PluginWorkflowStep step)
{
    private readonly List<string> _changed = [];

    public async Task<IReadOnlyList<string>> ApplyAsync(CharacterStepChanges changes)
    {
        await EntriesAsync(changes.Entries);
        foreach (var change in changes.Choices ?? [])
        {
            await ChoiceAsync(change);
        }

        Values(changes.Values);
        Texts(changes.Texts);
        await PurchasesAsync(changes.Purchases);

        return _changed;
    }

    private async Task ChoiceAsync(StepChoiceChange change)
    {
        // Read again for each change, a pick can open the next choice
        var state = context.State();
        var options = await context.Check.OptionsAsync(step, context.Ruled(), context.Cancellation);
        var offered = await context.Check.ChoicesOfAsync(step, options, state, context.Cancellation);
        var (key, choice) = offered.FirstOrDefault(open => open.Key == change.Key);
        if (key is null)
        {
            var keys = string.Join(", ", offered.Select(open => open.Key));
            throw new InvalidInputException(
                $"The step '{step.Id}' does not offer the choice '{change.Key}'. It offers: {(keys.Length > 0 ? keys : "none")}.");
        }

        var selection = await ChoiceSelector.SelectAsync(
            context, key, choice, PluginTexts.Field(PluginTexts.Field(options, "states"), key), change);
        await context.Editor.ChooseAsync(key, selection.Selection, selection.Values, selection.Drops, selection.Resets);
        _changed.Add(selection.Summary);
    }

    private async Task EntriesAsync(IReadOnlyList<StepEntryChange>? wanted)
    {
        if (wanted is null)
        {
            return;
        }

        if (!WorkflowStepReader.HasEntryList(step))
        {
            throw new InvalidInputException($"The step '{step.Id}' has no list of entries.");
        }

        var isEquipment = step.Kind == PluginWorkflowStep.EquipmentKind;
        if (wanted.Select(entry => entry.Id).Distinct(StringComparer.Ordinal).Count() != wanted.Count)
        {
            throw new InvalidInputException("The same entry cannot be taken twice.");
        }

        if (!isEquipment && (wanted.Count != 1 || wanted[0].IsEquipped))
        {
            throw new InvalidInputException($"The step '{step.Id}' takes exactly one entry, which is not equipped.");
        }

        var before = await CandidatesAsync();
        if (isEquipment)
        {
            foreach (var gone in before.Where(chosen => chosen.IsChosen && wanted.All(entry => entry.Id != chosen.Id)))
            {
                await context.Editor.ToggleEntryAsync(gone.Id);
                _changed.Add($"Removed {gone.Name}");
            }
        }

        foreach (var entry in wanted)
        {
            await EntryAsync(entry, isEquipment);
        }
    }

    private async Task EntryAsync(StepEntryChange entry, bool isEquipment)
    {
        var candidates = await CandidatesAsync();
        var candidate = candidates.FirstOrDefault(offered => offered.Id == entry.Id);
        if (candidate is not { IsChosen: true })
        {
            await context.EnsureNotClosedAsync([entry.Id]);
            if (candidate is null)
            {
                throw new InvalidInputException($"The step '{step.Id}' does not offer the entry '{entry.Id}'.");
            }

            if (candidate.View.Reason is { } reason)
            {
                throw new InvalidInputException($"'{candidate.Name}' cannot be taken: {reason}");
            }

            if (isEquipment)
            {
                await context.Editor.ToggleEntryAsync(entry.Id);
            }
            else
            {
                await context.Editor.SelectEntryAsync(
                    entry.Id, await WorkflowStepReader.OwnedOfStepAsync(context, step));
            }

            _changed.Add($"Chose {candidate.Name}");
        }

        if (isEquipment && (candidate.IsEquipped ?? false) != entry.IsEquipped)
        {
            await context.Editor.ToggleEquippedAsync(entry.Id);
            _changed.Add($"{(entry.IsEquipped ? "Equipped" : "Unequipped")} {candidate.Name}");
        }
    }

    private async Task<IReadOnlyList<OptionCandidate>> CandidatesAsync() =>
        await WorkflowStepReader.EntriesAsync(
            context, step, await context.Check.OptionsAsync(step, context.Ruled(), context.Cancellation));

    private void Values(IReadOnlyDictionary<string, int>? values)
    {
        foreach (var (key, value) in values ?? new Dictionary<string, int>())
        {
            if (!step.Values.Contains(key))
            {
                throw new InvalidInputException($"The step '{step.Id}' has no value '{key}'.");
            }

            var definition = context.ValueDefinition(key);
            if (value < PluginTexts.Number(definition, "min") || value > PluginTexts.Number(definition, "max"))
            {
                throw new InvalidInputException(
                    $"The value '{key}' is from {PluginTexts.Number(definition, "min")} to {PluginTexts.Number(definition, "max")}.");
            }

            context.Editor.SetValues(new Dictionary<string, int?> { [key] = value });
            _changed.Add($"{context.ValueLabel(key)}: {value}");
        }
    }

    private void Texts(IReadOnlyDictionary<string, string>? texts)
    {
        foreach (var (id, text) in texts ?? new Dictionary<string, string>())
        {
            var field = step.Fields.FirstOrDefault(candidate => candidate.Id == id)
                ?? throw new InvalidInputException($"The step '{step.Id}' has no text '{id}'.");
            if (text.Length > field.MaxLength)
            {
                throw new InvalidInputException($"The text '{id}' has at most {field.MaxLength} characters.");
            }

            if (text.Length > 0 && field.Options?.Contains(text) == false)
            {
                throw new InvalidInputException($"The text '{id}' is one of: {string.Join(", ", field.Options)}.");
            }

            context.Editor.SetDetail(id, text);
            var label = PluginTexts.In(field.Label, context.Locale) ?? id;
            _changed.Add(text.Length > 0 ? $"Wrote {label}" : $"Cleared {label}");
        }
    }

    private async Task PurchasesAsync(IReadOnlyList<StepPurchaseChange>? purchases)
    {
        if (purchases is not { Count: > 0 })
        {
            return;
        }

        var options = await context.Check.OptionsAsync(step, context.Ruled(), context.Cancellation);
        if (step.Kind != PluginWorkflowStep.EquipmentKind || PluginTexts.Field(options, "shop") is not { } declared)
        {
            throw new InvalidInputException($"The step '{step.Id}' has no shop.");
        }

        var shop = new CharacterShop(declared);
        var items = await context.OfferedAsync(PluginTexts.Field(declared, "entries"));
        var spentBefore = await context.SpentAsync(shop);
        foreach (var purchase in purchases)
        {
            await PurchaseAsync(shop, items, purchase);
        }

        // A draft that costs too much already can be paid back one item after the other
        var spent = await context.SpentAsync(shop);
        if (spent > shop.Budget && spent > spentBefore)
        {
            throw new InvalidInputException(CharacterStepCheck.Overspent);
        }
    }

    private async Task PurchaseAsync(CharacterShop shop, IReadOnlyList<JsonElement> items, StepPurchaseChange purchase)
    {
        if (purchase.Quantity < 0)
        {
            throw new InvalidInputException("A quantity is 0 or more, 0 takes the item out.");
        }

        var bundle = purchase.Bundle is 0 ? null : purchase.Bundle;
        var name = await context.NameOfAsync(purchase.EntryId);
        if (purchase.Quantity == 0)
        {
            var held = Bought(purchase.EntryId).Select(BundleOf).ToList();
            if (!held.Contains(bundle))
            {
                throw new InvalidInputException(
                    $"'{name}' was not bought {Sold(bundle)}. "
                    + (held.Count == 0 ? "Nothing of it is bought." : $"It is held {string.Join(" and ", held.Select(Sold))}."));
            }

            await context.Editor.SetPurchaseAsync(purchase.EntryId, bundle, 0);
            _changed.Add($"Returned {name}");
            return;
        }

        await context.EnsureNotClosedAsync([purchase.EntryId]);
        var item = items.FirstOrDefault(entry => PluginTexts.String(entry, "id") == purchase.EntryId);
        if (item.ValueKind == JsonValueKind.Undefined || !shop.OffersOf(item).ContainsKey(bundle ?? 0))
        {
            throw new InvalidInputException($"The shop does not sell '{purchase.EntryId}' {Sold(bundle)}.");
        }

        await context.Editor.SetPurchaseAsync(purchase.EntryId, bundle, purchase.Quantity);
        if (shop.WorthOf(Bought(purchase.EntryId).Single(one => BundleOf(one) == bundle), item) is null)
        {
            throw new InvalidInputException(
                $"The shop does not sell {purchase.Quantity} of '{purchase.EntryId}'"
                + (bundle is { } size ? $", only multiples of {size}." : "."));
        }

        _changed.Add($"Bought {purchase.Quantity} x {name}");
    }

    private IEnumerable<JsonElement> Bought(string entryId) =>
        CharacterShop.PurchasesOf(context.State()).Where(one => PluginTexts.String(one, "id") == entryId);

    private static long? BundleOf(JsonElement purchase) => PluginTexts.Field(purchase, "bundle")?.GetInt64();

    private static string Sold(long? bundle) => bundle is { } size ? $"in bundles of {size}" : "without a bundle";
}
