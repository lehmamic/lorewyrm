using System.Text.Json;
using System.Text.Json.Nodes;

namespace DmTool.Application.Characters.Workflows;

// Twin of reduceWithEntries of the app, both run fixtures/draft-cases.json
internal sealed class CharacterDraftEditor(
    JsonObject character,
    IReadOnlyDictionary<string, int> startValues,
    Func<string, Task<JsonElement?>> find,
    EntryLevels? levels,
    Func<IReadOnlyCollection<string>, Task>? load = null)
{
    public const string EquippedRole = "equipped";

    private const string Choices = "choices";
    private const string Entries = "entries";
    private const string Values = "values";

    private readonly Dictionary<string, JsonNode> _fallen = new(StringComparer.Ordinal);

    public JsonObject Character { get; private set; } = character;

    public IReadOnlyDictionary<string, JsonNode> Fallen => _fallen;

    public Task SelectEntryAsync(string entryId, IReadOnlyCollection<string> replaces)
    {
        if (OwnEntries().Any(entry => IdOf(entry) == entryId))
        {
            return Task.CompletedTask;
        }

        return ChangeAsync(() =>
        {
            RemoveEntries(replaces);
            EntryList().Add(new JsonObject { ["id"] = entryId });
        });
    }

    public Task ToggleEntryAsync(string entryId) =>
        ChangeAsync(() =>
        {
            if (OwnEntries().Any(entry => IdOf(entry) == entryId))
            {
                RemoveEntries([entryId]);
            }
            else
            {
                EntryList().Add(new JsonObject { ["id"] = entryId });
            }
        });

    public Task ToggleEquippedAsync(string entryId) =>
        ChangeAsync(() =>
        {
            foreach (var entry in OwnEntries().Where(entry => IdOf(entry) == entryId).ToList())
            {
                if ((string?)entry["as"] == EquippedRole)
                {
                    entry.Remove("as");
                }
                else
                {
                    entry["as"] = EquippedRole;
                }
            }
        });

    public Task SetPurchaseAsync(string entryId, long? bundle, long quantity) =>
        ChangeAsync(() =>
        {
            bool IsSame(JsonNode? entry) =>
                IsPurchase(entry!.AsObject()) && IdOf(entry.AsObject()) == entryId && (long?)entry["bundle"] == bundle;

            JsonObject? Bought()
            {
                if (quantity <= 0)
                {
                    return null;
                }

                var bought = new JsonObject
                {
                    ["id"] = entryId,
                    ["as"] = CharacterShop.PurchasedRole,
                    ["quantity"] = quantity,
                };
                if (bundle is { } size)
                {
                    bought["bundle"] = size;
                }

                return bought;
            }

            var entries = EntryList();
            var places = Enumerable.Range(0, entries.Count).Where(index => IsSame(entries[index])).Reverse().ToList();
            foreach (var index in places)
            {
                entries.RemoveAt(index);
                if (Bought() is { } replacement)
                {
                    entries.Insert(index, replacement);
                }
            }

            if (places.Count == 0 && Bought() is { } added)
            {
                entries.Add(added);
            }
        });

    public void SetValues(IReadOnlyDictionary<string, int?> changes)
    {
        var values = Character[Values]!.AsObject();
        foreach (var (key, value) in changes)
        {
            if (value is { } number)
            {
                values[key] = number;
            }
            else
            {
                values.Remove(key);
            }
        }
    }

    public void SetDetail(string field, string text)
    {
        var data = Character["data"] as JsonObject;
        if (data is null)
        {
            data = [];
            Character["data"] = data;
        }

        if (data["details"] is not JsonObject details)
        {
            details = [];
            data["details"] = details;
        }

        details.Remove(field);
        if (text.Length > 0)
        {
            details[field] = text;
        }
    }

    public Task ChooseAsync(
        string key,
        JsonObject? selection,
        IReadOnlyDictionary<string, int?>? values = null,
        IReadOnlyCollection<string>? drops = null,
        IReadOnlyCollection<string>? resets = null) =>
        ChangeAsync(
            () =>
            {
                if (drops is not null)
                {
                    RemoveChoices(drops.Contains);
                }

                var choices = Character[Choices]!.AsObject();
                var previous = choices[key];
                choices.Remove(key);
                if (selection is not null)
                {
                    choices[key] = selection.DeepClone();
                }

                var changes = StartValuesFor(CharacterState.WrittenTargets(previous));
                foreach (var reset in StartValuesFor(resets ?? []))
                {
                    changes[reset.Key] = reset.Value;
                }

                foreach (var written in values ?? new Dictionary<string, int?>())
                {
                    changes[written.Key] = written.Value;
                }

                SetValues(changes);
            },
            takenBack: key);

    // Another base can have taken what choices of the draft depend on
    public Task RebaseAsync(JsonObject rebased) => ChangeAsync(() => Character = rebased);

    private async Task ChangeAsync(Action change, string? takenBack = null)
    {
        var before = Character.DeepClone().AsObject();
        change();
        await RemoveGoneAsync(before);
        RememberFallen(before, takenBack);
    }

    private async Task RemoveGoneAsync(JsonObject before)
    {
        var earlier = await TraceAsync(before);
        var current = await TraceAsync(Character);
        var left = current.Select(entry => entry.Id).ToHashSet(StringComparer.Ordinal);
        var isOfGone = BelongsTo([.. earlier.Select(entry => entry.Id).Where(id => !left.Contains(id))]);
        // Where entries have levels, one that another entry took closes choices although their entry stays,
        // and so does a pick less of an entry for the choices of its last pick
        var closed = KeysOf(earlier).Except(KeysOf(current), StringComparer.Ordinal)
            .Where(key => levels is not null || PickKeys.Split(key).Pick > 1)
            .ToHashSet(StringComparer.Ordinal);
        RemoveChoices(key => isOfGone(key) || closed.Contains(key));

        while (true)
        {
            var traced = await TraceAsync(Character);
            var ids = traced.Select(entry => entry.Id).ToHashSet(StringComparer.Ordinal);
            bool IsOrphan(string key) => OwnerOf(key).Contains(':', StringComparison.Ordinal) && !ids.Contains(OwnerOf(key));
            if (!Character[Choices]!.AsObject().Any(choice => IsOrphan(choice.Key))
                || traced.Any(entry => entry.Entry is null))
            {
                return;
            }

            RemoveChoices(IsOrphan);
        }
    }

    private void RememberFallen(JsonObject before, string? takenBack)
    {
        foreach (var (key, selection) in before[Choices]!.AsObject())
        {
            if (key != takenBack)
            {
                _fallen[key] = selection!.DeepClone();
            }
        }

        foreach (var (key, _) in Character[Choices]!.AsObject())
        {
            _fallen.Remove(key);
        }
    }

    private Task<IReadOnlyList<TracedEntry>> TraceAsync(JsonObject traced) =>
        CharacterTrace.OfAsync(JsonSerializer.SerializeToElement(traced), find, levels, load);

    private void RemoveEntries(IReadOnlyCollection<string> ids)
    {
        var entries = EntryList();
        var remaining = entries
            .Where(entry => IsPurchase(entry!.AsObject()) || !ids.Contains(IdOf(entry.AsObject())))
            .Select(entry => IdOf(entry!.AsObject()))
            .ToHashSet(StringComparer.Ordinal);
        var gone = ids.Where(id => !remaining.Contains(id)).ToList();
        RemoveChoices(BelongsTo(gone));
        for (var index = entries.Count - 1; index >= 0; index--)
        {
            var entry = entries[index]!.AsObject();
            if (!IsPurchase(entry) && ids.Contains(IdOf(entry)))
            {
                entries.RemoveAt(index);
            }
        }
    }

    private void RemoveChoices(Func<string, bool> isDropped)
    {
        var choices = Character[Choices]!.AsObject();
        var removed = choices.Where(choice => isDropped(choice.Key)).ToList();
        foreach (var choice in removed)
        {
            choices.Remove(choice.Key);
        }

        SetValues(StartValuesFor(removed.SelectMany(choice => CharacterState.WrittenTargets(choice.Value))));
    }

    private Dictionary<string, int?> StartValuesFor(IEnumerable<string> targets) =>
        targets.Distinct(StringComparer.Ordinal).ToDictionary(
            target => target,
            target => startValues.TryGetValue(target, out var value) ? value : (int?)null,
            StringComparer.Ordinal);

    private static Func<string, bool> BelongsTo(IReadOnlyCollection<string> ids) =>
        key => ids.Any(id => key.StartsWith($"{id}#", StringComparison.Ordinal));

    private static IEnumerable<string> KeysOf(IEnumerable<TracedEntry> traced) =>
        traced.SelectMany(entry => entry.Choices).Select(choice => choice.Key);

    private static string OwnerOf(string key) => key[..Math.Max(key.LastIndexOf('#'), 0)];

    private JsonArray EntryList() => Character[Entries]!.AsArray();

    private IEnumerable<JsonObject> OwnEntries() =>
        EntryList().Select(entry => entry!.AsObject()).Where(entry => !IsPurchase(entry));

    private static bool IsPurchase(JsonObject entry) => (string?)entry["as"] == CharacterShop.PurchasedRole;

    private static string IdOf(JsonObject entry) => (string)entry["id"]!;
}
