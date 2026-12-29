using System.Globalization;
using System.Text.Json.Nodes;
using DmTool.Application.Characters.Play;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters.Commands.ChangeCharacterPlayValues;

// Checks each sent value like the sheet of the app offers it and collects the patch with before and after
internal sealed class PlayValuesPatch(
    PlayContext context,
    CharacterPlayReader reader,
    CharacterOptions options,
    List<PlayChangeResponse> changes,
    CancellationToken cancellationToken)
{
    public async Task<JsonObject> BuildAsync(ChangeCharacterPlayValuesCommand command)
    {
        var patch = new JsonObject();
        SetResources(patch, command.Resources);
        SetValues(patch, command.Values);
        await SetConditionsAsync(patch, command.Conditions);
        SetNotes(patch, command.Notes, command.NoteGroups);
        return patch;
    }

    private void SetResources(JsonObject patch, IReadOnlyDictionary<string, int>? sent)
    {
        if (sent is not { Count: > 0 })
        {
            return;
        }

        var resources = reader.Resources().ToDictionary(resource => resource.Key, StringComparer.Ordinal);
        var used = new JsonObject();
        foreach (var (key, remaining) in sent)
        {
            if (!resources.TryGetValue(key, out var resource))
            {
                throw new InvalidInputException(
                    $"The character has no resource '{key}'. Its resources are {Listed(resources.Keys)}.");
            }

            if (remaining < 0 || remaining > resource.Max)
            {
                throw new InvalidInputException($"Of '{resource.Label}' from 0 to {resource.Max} can remain.");
            }

            used[key] = remaining == resource.Max ? null : resource.Max - remaining;
            Note(key, resource.Label, Text(resource.Remaining), Text(remaining));
        }

        patch["used"] = used;
    }

    private void SetValues(JsonObject patch, IReadOnlyDictionary<string, int?>? sent)
    {
        if (sent is not { Count: > 0 })
        {
            return;
        }

        var kinds = reader.Sheet.Changeable().ToDictionary(kind => kind.Key, StringComparer.Ordinal);
        var values = new JsonObject();
        foreach (var (key, value) in sent)
        {
            if (!kinds.TryGetValue(key, out var kind))
            {
                throw new InvalidInputException(
                    $"'{key}' is not a value a player tracks: what the rules calculate or what needs an override is not "
                    + $"set here. A player changes {Listed(kinds.Keys)}.");
            }

            if (value < kind.Min || value > kind.Max)
            {
                throw new InvalidInputException(
                    kind.Max is { } max ? $"'{kind.Label}' is from {kind.Min} to {max}." : $"'{kind.Label}' is not negative.");
            }

            var before = reader.ValueOf(key);
            values[key] = value == 0 && kind.IsRemovedAtZero ? null : value;
            Note(key, kind.Label, Text(before), Text(value));
        }

        patch["values"] = values;
    }

    private async Task SetConditionsAsync(JsonObject patch, IReadOnlyDictionary<string, int>? sent)
    {
        if (sent is not { Count: > 0 })
        {
            return;
        }

        var held = CharacterPlay.Read(context.Character.Play)["conditions"] as JsonObject ?? [];
        var conditions = new JsonObject();
        foreach (var (given, level) in sent)
        {
            var id = context.Replacements.InId(given);
            if (level != 0)
            {
                await EnsureOfferedAsync(id, given, level);
            }

            conditions[id] = level == 0 ? null : level;
            Note(id, await reader.NameOfAsync(id), Text((int?)held[id] ?? 0), Text(level));
        }

        patch["conditions"] = conditions;
    }

    private async Task EnsureOfferedAsync(string id, string given, int level)
    {
        var plugin = context.RuleSet.RequirePlugin();
        var offered = reader.Sheet.HasConditions && reader.Sheet.ConditionFilter is { } filter
            ? (await options.OfferedIdsAsync(
                filter, context.Character.RuleSystemId, plugin, context.Access, cancellationToken)).Ids
            : [];
        if (!offered.Contains(id))
        {
            await options.EnsureAllOpenAsync(
                (await options.ClosedAsync([id], plugin, context.Access, cancellationToken)).ToList(),
                context.Character.RuleSystemId, plugin, context.Access, cancellationToken);
            throw new InvalidInputException(
                $"The sheet does not offer the condition '{given}'. Search the compendium for conditions.");
        }

        var highest = reader.Sheet.HighestLevelOf(id);
        if (level < 0 || level > highest)
        {
            throw new InvalidInputException($"The level of '{given}' is from 0, which removes it, to {highest}.");
        }
    }

    private void SetNotes(JsonObject patch, string? notes, IReadOnlyDictionary<string, string>? groups)
    {
        if (notes is not null)
        {
            patch[CharacterPlay.Notes] = string.IsNullOrWhiteSpace(notes) ? null : notes;
            NoteText(CharacterPlay.Notes, "Notes", notes);
        }

        if (groups is not { Count: > 0 })
        {
            return;
        }

        var known = reader.NoteGroups().ToDictionary(group => group.Id, StringComparer.Ordinal);
        var texts = new JsonObject();
        foreach (var (id, text) in groups)
        {
            if (!known.TryGetValue(id, out var group))
            {
                throw new InvalidInputException(
                    $"The sheet has no note group '{id}'. Its groups are {Listed(known.Keys)}.");
            }

            if (text is null)
            {
                throw new InvalidInputException($"The note group '{id}' got null. An empty text clears it.");
            }

            texts[id] = string.IsNullOrWhiteSpace(text) ? null : text;
            NoteText($"{CharacterPlay.Notes}.{id}", group.Label, text);
        }

        patch[CharacterPlay.NoteGroups] = texts;
    }

    private void Note(string key, string label, string? before, string? after) =>
        changes.Add(new PlayChangeResponse(key, label, before, after));

    // A text can be long and the caller knows it, so only its length comes back
    private void NoteText(string key, string label, string text) =>
        Note(key, label, null, string.IsNullOrWhiteSpace(text) ? "cleared" : $"changed, {text.Length} characters");

    private static string? Text(int? number) => number?.ToString(CultureInfo.InvariantCulture);

    private static string Listed(IEnumerable<string> keys) =>
        string.Join(", ", keys.Select(key => $"'{key}'").DefaultIfEmpty("none"));
}
