using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters.Play;

// Twin of inventory-rows.ts of the app as far as the tools need it, both run fixtures/inventory-cases.json
internal sealed class InventoryEditor
{
    public const int MaxQuantity = 1_000_000;

    // No id of an item state is empty
    private const string EquippedMark = "";

    private readonly JsonObject? _stored;
    private readonly JsonObject _start;
    private readonly JsonArray? _order;
    private JsonObject? _derived;

    public InventoryEditor(JsonObject? stored, JsonObject? calculated, JsonArray? order)
    {
        _stored = stored;
        _derived = calculated;
        _order = order;
        _start = (stored ?? calculated)?.DeepClone().AsObject() ?? [];
        RemoveDerivedFields(_start);

        Inventory = _start.DeepClone().AsObject();
    }

    public JsonObject Inventory { get; }

    private IReadOnlyList<InventoryEntry> Items => InventoryEntry.Read(Inventory, _derived, _order);

    public void UseDerived(JsonObject? derived) => _derived = derived;

    public InventoryEntry Require(string id) =>
        Items.FirstOrDefault(item => item.Id == id)
        ?? throw new InvalidInputException($"The character carries no item with the id '{id}'.");

    public string AddEntry(string entryId, int quantity, string? note)
    {
        var owned = note is null
            ? Items.LastOrDefault(item => item.Entry == entryId && string.IsNullOrEmpty(item.Note) && item.Holds is null)
            : null;
        if (owned is not null && owned.Quantity + (long)quantity <= MaxQuantity)
        {
            Inventory[owned.Id]!["quantity"] = owned.Quantity + quantity;
            return owned.Id;
        }

        var parts = entryId.Split(':');
        var item = new JsonObject { ["entry"] = entryId, ["quantity"] = quantity };
        return Add(string.Join('-', parts.Skip(1)), item, note);
    }

    public string AddOwn(string name, int quantity, string? note) =>
        Add("own", new JsonObject { ["name"] = name.Trim(), ["quantity"] = quantity }, note);

    // Only the difference counts, so what the player changed since then stays
    public void ApplyStartingChange(JsonObject before, JsonObject after)
    {
        var former = StartingAmounts(before);
        var current = StartingAmounts(after);
        foreach (var (item, quantity) in former)
        {
            Reduce(item, quantity - current.GetValueOrDefault(item));
        }

        foreach (var (item, quantity) in current)
        {
            var added = Math.Min(MaxQuantity, quantity - former.GetValueOrDefault(item));
            if (added > 0 && item.Entry is { } entry)
            {
                AddEntry(entry, (int)added, note: null);
            }
            else if (added > 0)
            {
                AddOwn(item.Name!, (int)added, note: null);
            }
        }
    }

    public void SetQuantity(string id, int quantity) => Inventory[Require(id).Id]!["quantity"] = quantity;

    public void SetNote(string id, string note)
    {
        var item = Inventory[Require(id).Id]!.AsObject();
        if (string.IsNullOrWhiteSpace(note))
        {
            item.Remove("note");
        }
        else
        {
            item["note"] = note;
        }
    }

    public void Remove(string id) => Inventory.Remove(Require(id).Id);

    public void EquipReplacingSameSlot(string id, bool isEquipped)
    {
        var items = Items;
        var row = Require(id);
        if (row.IsEquipped is null)
        {
            throw new InvalidInputException($"The item '{id}' cannot be equipped.");
        }

        var groups = GroupsOf(items);
        var target = groups[row.GroupKey];
        var copy = CopyOf(target, id);
        if (IsMarked(target, copy, EquippedMark) == isEquipped)
        {
            return;
        }

        var slot = row.Slot;
        var taken = items.Select(item => item.Id).ToHashSet(StringComparer.Ordinal);
        var touched = groups.Values.Where(group =>
            group == target
            || (slot is not null && group.Stored.Any(item => item.Slot == slot && item.IsEquipped == true))).ToList();
        foreach (var group in touched)
        {
            foreach (var leaving in slot is null ? [copy] : group.Marked.Keys.ToList())
            {
                Mark(group, leaving, EquippedMark, isOn: false);
            }

            if (group == target && isEquipped)
            {
                Mark(group, copy, EquippedMark, isOn: true);
            }

            Write(group, taken);
        }
    }

    public void SetState(string id, string state, bool isOn)
    {
        var items = Items;
        var row = Require(id);
        if (!GroupsOf(items).TryGetValue(row.GroupKey, out var group))
        {
            EnsureNothingToSwitch(id, state, isOn);
            return;
        }

        var copy = CopyOf(group, id);
        if (isOn && !row.OfferedStates.Contains(state))
        {
            EnsureNothingToSwitch(id, state, isOn);
        }

        if (IsMarked(group, copy, state) == isOn)
        {
            return;
        }

        Mark(group, copy, state, isOn);
        Write(group, items.Select(item => item.Id).ToHashSet(StringComparer.Ordinal));
    }

    public JsonObject Patch()
    {
        if (JsonNode.DeepEquals(_start, Inventory))
        {
            return [];
        }

        // A character without a stored inventory shows its starting equipment, which the first change stores whole
        return new JsonObject
        {
            [CharacterPlay.Inventory] = _stored is null ? Inventory.DeepClone() : Difference(_start, Inventory),
        };
    }

    private static Dictionary<(string? Entry, string? Name), long> StartingAmounts(JsonObject inventory) =>
        InventoryEntry.Read(inventory, derived: null, order: null)
            .GroupBy(item => (item.Entry, item.Name))
            .ToDictionary(group => group.Key, group => group.Sum(item => (long)item.Quantity));

    private void Reduce((string? Entry, string? Name) item, long quantity)
    {
        // Plain copies go first, those with a note, a state or in use last
        var owned = Items.Where(one => (one.Entry, one.Name) == item)
            .Reverse()
            .OrderBy(one => !string.IsNullOrEmpty(one.Note))
            .ThenBy(one => (bool?)one.Item["equipped"] == true || ItemStates.On(one.Item).Count > 0)
            .ToList();
        foreach (var one in owned.TakeWhile(_ => quantity > 0))
        {
            if (one.Quantity > quantity)
            {
                SetQuantity(one.Id, (int)(one.Quantity - quantity));
            }
            else
            {
                Remove(one.Id);
            }

            quantity -= one.Quantity;
        }
    }

    private static void RemoveDerivedFields(JsonObject inventory)
    {
        foreach (var (_, item) in inventory)
        {
            item!.AsObject().Remove("slot");
            item.AsObject().Remove("stateLocks");
        }
    }

    private static void EnsureNothingToSwitch(string id, string state, bool isOn)
    {
        if (isOn)
        {
            throw new InvalidInputException($"The item '{id}' does not offer the state '{state}'.");
        }
    }

    private static JsonObject Difference(JsonObject before, JsonObject after)
    {
        var difference = new JsonObject();
        foreach (var (key, value) in before)
        {
            if (!after.ContainsKey(key))
            {
                difference[key] = null;
            }
            else if (value is JsonObject nested && after[key] is JsonObject changed)
            {
                if (!JsonNode.DeepEquals(nested, changed))
                {
                    difference[key] = Difference(nested, changed);
                }
            }
            else if (!JsonNode.DeepEquals(value, after[key]))
            {
                difference[key] = after[key]?.DeepClone();
            }
        }

        foreach (var (key, value) in after)
        {
            if (!before.ContainsKey(key))
            {
                difference[key] = value?.DeepClone();
            }
        }

        return difference;
    }

    private string Add(string prefix, JsonObject item, string? note)
    {
        var id = FreeId(prefix, Items.Select(stored => stored.Id).ToHashSet(StringComparer.Ordinal));
        if (!string.IsNullOrWhiteSpace(note))
        {
            item["note"] = note;
        }

        Inventory[id] = item;
        return id;
    }

    private static string FreeId(string prefix, IReadOnlySet<string> taken)
    {
        var number = 1;
        while (taken.Contains($"{prefix}-{number}"))
        {
            number++;
        }

        return $"{prefix}-{number}";
    }

    private static Dictionary<string, InventoryGroup> GroupsOf(IReadOnlyList<InventoryEntry> items)
    {
        var byCopy = items.Where(item => item.IsEquipped is not null || item.OfferedStates.Count > 0)
            .Select(item => item.GroupKey)
            .ToHashSet(StringComparer.Ordinal);
        // Like the rules, the first equipped item of the stored inventory takes a slot
        var wearers = items.Where(item => item.Slot is not null && item.IsEquipped == true)
            .GroupBy(item => item.Slot!)
            .ToDictionary(slot => slot.Key, slot => slot.MinBy(item => item.Index)!.Id, StringComparer.Ordinal);
        var groups = new Dictionary<string, InventoryGroup>(StringComparer.Ordinal);
        foreach (var item in items.Where(item => byCopy.Contains(item.GroupKey)))
        {
            if (!groups.TryGetValue(item.GroupKey, out var group))
            {
                groups[item.GroupKey] = group = new InventoryGroup();
            }

            var marks = new HashSet<string>(ItemStates.On(item.Item), StringComparer.Ordinal);
            if (item.IsEquipped == true && (item.Slot is null || wearers[item.Slot] == item.Id))
            {
                marks.Add(EquippedMark);
            }

            if (marks.Count > 0)
            {
                group.Marked[group.Total] = marks;
            }

            group.Stored.Add(item);
            group.Total += item.Quantity;
        }

        return groups;
    }

    private static int CopyOf(InventoryGroup group, string id) =>
        group.Stored.TakeWhile(item => item.Id != id).Sum(item => item.Quantity);

    private static bool IsMarked(InventoryGroup group, int copy, string mark) =>
        group.Marked.TryGetValue(copy, out var marks) && marks.Contains(mark);

    private static void Mark(InventoryGroup group, int copy, string mark, bool isOn)
    {
        var marks = group.Marked.GetValueOrDefault(copy) ?? new HashSet<string>(StringComparer.Ordinal);
        if (isOn)
        {
            marks.Add(mark);
        }
        else
        {
            marks.Remove(mark);
        }

        if (marks.Count > 0)
        {
            group.Marked[copy] = marks;
        }
        else
        {
            group.Marked.Remove(copy);
        }
    }

    private void Write(InventoryGroup group, HashSet<string> taken)
    {
        var starts = group.Total == 0 ? [] : group.Marked.Keys.Append(0).Distinct().Order().ToList();
        var segments = starts.SelectMany((start, index) =>
        {
            var quantity = (index + 1 < starts.Count ? starts[index + 1] : group.Total) - start;
            var parts = (int)Math.Ceiling(quantity / (double)MaxQuantity);
            return Enumerable.Range(0, parts).Select(part => (
                Quantity: Math.Min(MaxQuantity, quantity - (part * MaxQuantity)),
                Marks: part == 0 ? group.Marked.GetValueOrDefault(start) : null));
        }).ToList();
        var isEquippable = group.Stored.Any(item => item.IsEquipped is not null);
        var template = group.Stored[0];
        for (var index = 0; index < segments.Count; index++)
        {
            var (quantity, marks) = segments[index];
            var isEquipped = marks?.Contains(EquippedMark) == true;
            var states = (marks ?? []).Where(mark => mark != EquippedMark).ToList();
            if (index >= group.Stored.Count)
            {
                var id = FreeId(
                    template.Entry is { } entry ? string.Join('-', entry.Split(':').Skip(1)) : "own", taken);
                taken.Add(id);
                var created = template.Entry is null
                    ? new JsonObject { ["name"] = template.Name }
                    : new JsonObject { ["entry"] = template.Entry };
                if (template.Item["note"] is { } note)
                {
                    created["note"] = note.DeepClone();
                }

                created["quantity"] = quantity;
                if (isEquippable)
                {
                    created["equipped"] = isEquipped;
                }

                if (states.Count > 0)
                {
                    created["states"] = new JsonObject(states.Select(state => KeyValuePair.Create(state, (JsonNode?)true)));
                }

                Inventory[id] = created;
                continue;
            }

            var shown = group.Stored[index];
            var item = Inventory[shown.Id]!.AsObject();
            var on = ItemStates.On(shown.Item);
            if (shown.Quantity != quantity)
            {
                item["quantity"] = quantity;
            }

            if ((shown.IsEquipped == true) != isEquipped)
            {
                item["equipped"] = isEquipped;
            }

            foreach (var state in on.Except(states))
            {
                item["states"]![state] = false;
            }

            foreach (var state in states.Except(on))
            {
                item["states"] ??= new JsonObject();
                item["states"]![state] = true;
            }
        }

        foreach (var unused in group.Stored.Skip(segments.Count))
        {
            Inventory.Remove(unused.Id);
        }
    }
}
