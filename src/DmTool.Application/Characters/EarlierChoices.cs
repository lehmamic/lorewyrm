using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

// Which earlier choices a level-up may change is what the rule plugin offers for it
internal static class EarlierChoices
{
    private const string Choices = "choices";

    public static async Task EnsureOfferedAsync(
        Character character, PluginWorkflow workflow, string sent, CharacterStepCheck check, CancellationToken cancellationToken)
    {
        var locked = await NotOfferedAsync(character, workflow, sent, check, cancellationToken);
        if (locked.FirstOrDefault(choice => !choice.IsRemoved) is { } changed)
        {
            throw new InvalidInputException(
                "Earlier choices of a character do not change in this workflow. "
                + $"No step offers the choice '{changed.Key}' for a swap, and no swap opens it.");
        }
    }

    // The changed earlier choices that neither the plugin nor an allowed change before them offers
    public static async Task<IReadOnlyList<LockedChoice>> NotOfferedAsync(
        Character character, PluginWorkflow workflow, string sent, CharacterStepCheck check, CancellationToken cancellationToken)
    {
        if (workflow.Kind != PluginWorkflow.Advance || character.WorkflowBase is not { } finished)
        {
            return [];
        }

        var start = JsonNode.Parse(CharacterState.ForWorkflow(finished, workflow))![Choices]!.AsObject();
        var draft = JsonNode.Parse(sent)!.AsObject();
        var made = draft[Choices]!.AsObject();
        var wanted = made.DeepClone().AsObject();
        var applied = new List<(string Key, JsonNode? Selection, JsonNode? Before)>();
        var pending = start
            .Where(choice => !made.TryGetPropertyValue(choice.Key, out var selection)
                             || !JsonNode.DeepEquals(choice.Value, selection))
            .Select(choice => (choice.Key, Selection: made[choice.Key]?.DeepClone(), Before: choice.Value!.DeepClone()))
            .ToList();
        if (pending.Count == 0)
        {
            return [];
        }

        foreach (var (key, _, before) in pending)
        {
            made[key] = before.DeepClone();
        }

        Task<IReadOnlyDictionary<string, JsonElement>> OfferedAsync(string? asked = null)
        {
            var ruled = CharacterAdditions.AddTo(asked ?? draft.ToJsonString(), character.Additions);
            return check.OfferedChoicesAsync(
                ruled, CharacterState.Read(ruled, character.RuleSystemId), cancellationToken);
        }

        void Apply(List<(string Key, JsonNode? Selection, JsonNode Before)> due)
        {
            foreach (var change in due)
            {
                pending.Remove(change);
                applied.Add(change);
                if (change.Selection is null)
                {
                    made.Remove(change.Key);
                }
                else
                {
                    made[change.Key] = change.Selection;
                }
            }
        }

        var unchanged = await OfferedAsync();
        if (pending.Any(change => PickAdditions.KeepEarlier(change.Before, change.Selection)))
        {
            var beforeLevel = await OfferedAsync(finished);
            while (pending
                       .Where(change => PickAdditions.KeepEarlier(change.Before, change.Selection)
                                        && unchanged.TryGetValue(change.Key, out var choice)
                                        && !IsSwap(choice, workflow)
                                        && PickAdditions.IsEnlarged(choice, change.Before, beforeLevel.GetValueOrDefault(change.Key)))
                       .ToList() is { Count: > 0 } additions)
            {
                Apply(additions);
                // Further picks are no swap, so what they change about other offers opens nothing
                unchanged = await OfferedAsync();
            }
        }

        var offered = unchanged;
        while (pending
                   .Where(change => MovedAnswers.Explains(change.Key, start, wanted, applied)
                                    || (offered.TryGetValue(change.Key, out var choice)
                                        && (IsSwap(choice, workflow)
                                            || !unchanged.TryGetValue(change.Key, out var before)
                                            || !JsonElement.DeepEquals(before, choice))))
                   .ToList() is { Count: > 0 } due)
        {
            Apply(due);
            offered = await OfferedAsync();
        }

        return [.. pending.Select(change => new LockedChoice(change.Key, change.Before, change.Selection is null))];
    }

    private static bool IsSwap(JsonElement choice, PluginWorkflow workflow) =>
        ChoiceChanges.Of(choice).Any(change => change.At == workflow.Id);
}
