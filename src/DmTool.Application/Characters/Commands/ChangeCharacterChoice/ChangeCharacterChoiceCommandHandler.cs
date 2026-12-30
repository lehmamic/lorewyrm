using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterChoice;

public sealed class ChangeCharacterChoiceCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterRuleEngine engine,
    CharacterCalculator calculator,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterChoiceCommand, CharacterResponse>
{
    public const int MaxRetries = 3;

    private const string Choices = "choices";

    public async ValueTask<CharacterResponse> Handle(ChangeCharacterChoiceCommand command, CancellationToken cancellationToken)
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

    private async Task<CharacterResponse> ChangeAsync(
        ChangeCharacterChoiceCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);
        character.EnsureChoicesCanChange();

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.RequirePlugin();
        var renamed = await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken);
        var sent = command.Changes.Select(change => Read(renamed, change)).ToList();
        if (sent.Count == 0)
        {
            throw new InvalidInputException("There is no choice to change.");
        }

        if (sent.GroupBy(change => change.Key, StringComparer.Ordinal).FirstOrDefault(group => group.Count() > 1) is { } twice)
        {
            throw new InvalidInputException($"The choice '{twice.Key}' is sent twice.");
        }

        var finished = JsonNode.Parse(character.RequireFinishedState())!.AsObject();

        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        var session = engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, bookAccess);
        var offers = new OfferedEntries(options, character.RuleSystemId, plugin, bookAccess, session);
        var check = new CharacterStepCheck(
            session, character, campaign, plugin, PluginWorkflow.FindCreate(plugin.Pack), offers, command.Locale);
        await ApplyAsync(character, plugin, check, finished, sent, cancellationToken);

        var changed = finished.ToJsonString();
        var ruled = CharacterAdditions.AddTo(changed, character.Additions);
        var state = CharacterState.Read(ruled, character.RuleSystemId);
        await options.EnsureNothingBlocksAsync(character, state, plugin, bookAccess, cancellationToken);
        await check.EnsurePassesAsync(ruled, state, cancellationToken);

        character.ChangeChoices(changed, clock.GetCurrentInstant());
        await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }

    private static async Task ApplyAsync(
        Character character,
        RulePlugin plugin,
        CharacterStepCheck check,
        JsonObject finished,
        IReadOnlyList<(string Key, JsonNode? Selection)> sent,
        CancellationToken cancellationToken)
    {
        var made = finished[Choices]!.AsObject();
        Task<IReadOnlyDictionary<string, JsonElement>> OfferedAsync()
        {
            var ruled = CharacterAdditions.AddTo(finished.ToJsonString(), character.Additions);
            return check.OfferedChoicesAsync(
                ruled, CharacterState.Read(ruled, character.RuleSystemId), cancellationToken);
        }

        var before = await OfferedAsync();
        var written = await WriteAllowedChangesAsync(plugin, made, before, sent, OfferedAsync);
        var offered = await RemoveClosedChoicesAsync(made, before, written, OfferedAsync);

        if (sent.FirstOrDefault(change => change.Selection is not null && !offered.ContainsKey(change.Key))
            is { Selection: not null } lost)
        {
            throw new InvalidInputException($"The choice '{lost.Key}' is not offered after this change.");
        }
    }

    private static async Task<IReadOnlyDictionary<string, JsonElement>> WriteAllowedChangesAsync(
        RulePlugin plugin,
        JsonObject made,
        IReadOnlyDictionary<string, JsonElement> before,
        IReadOnlyList<(string Key, JsonNode? Selection)> sent,
        Func<Task<IReadOnlyDictionary<string, JsonElement>>> offeredAsync)
    {
        var madeBefore = made.Select(choice => choice.Key).ToHashSet(StringComparer.Ordinal);
        var offered = before;
        var pending = sent.ToList();
        var gaps = FilledGaps(made, before, pending);
        var former = made.DeepClone().AsObject();
        var wanted = Applied(made, sent);
        var applied = new List<(string Key, JsonNode? Selection, JsonNode? Before)>();
        var due = pending
            .Where(change => gaps.Contains(change.Key)
                             || (madeBefore.Contains(change.Key)
                                 && before.TryGetValue(change.Key, out var choice)
                                 && ChoiceChanges.IsAtRest(choice, plugin.Pack)))
            .ToList();
        while (pending.Count > 0)
        {
            if (due.Count == 0)
            {
                var refused = pending[0].Key;
                throw new InvalidInputException(madeBefore.Contains(refused)
                    ? $"The choice '{refused}' cannot be changed after the character was created."
                    : $"The character has not made the choice '{refused}'.");
            }

            foreach (var change in due)
            {
                pending.Remove(change);
                applied.Add((change.Key, change.Selection, former[change.Key]));
                if (change.Selection is null)
                {
                    made.Remove(change.Key);
                }
                else
                {
                    made[change.Key] = change.Selection;
                }
            }

            offered = await offeredAsync();
            due =
            [
                .. pending.Where(change => !IsSame(before, offered, change.Key)
                                           || MovedAnswers.Explains(change.Key, former, wanted, applied)),
            ];
        }

        return offered;
    }

    private static JsonObject Applied(JsonObject made, IReadOnlyList<(string Key, JsonNode? Selection)> sent)
    {
        var applied = made.DeepClone().AsObject();
        foreach (var (key, selection) in sent)
        {
            applied.Remove(key);
            if (selection is not null)
            {
                applied[key] = selection.DeepClone();
            }
        }

        return applied;
    }

    // A gap can be filled at any time, but only completely: afterwards nothing allows to add the rest.
    private static HashSet<string> FilledGaps(
        JsonObject made,
        IReadOnlyDictionary<string, JsonElement> before,
        IReadOnlyList<(string Key, JsonNode? Selection)> sent)
    {
        var filled = new HashSet<string>(StringComparer.Ordinal);
        foreach (var (key, selection) in sent)
        {
            if (before.TryGetValue(key, out var choice) && ChoiceChanges.GapMinimum(choice, made[key]) is { } minimum)
            {
                if (ChoiceChanges.PickCount(selection) < minimum)
                {
                    throw new InvalidInputException($"The choice '{key}' needs at least {minimum} picks.");
                }

                filled.Add(key);
            }
        }

        return filled;
    }

    private static async Task<IReadOnlyDictionary<string, JsonElement>> RemoveClosedChoicesAsync(
        JsonObject made,
        IReadOnlyDictionary<string, JsonElement> before,
        IReadOnlyDictionary<string, JsonElement> offered,
        Func<Task<IReadOnlyDictionary<string, JsonElement>>> offeredAsync)
    {
        while (made.Select(choice => choice.Key)
                   .Where(key => before.ContainsKey(key) && !offered.ContainsKey(key))
                   .ToList() is { Count: > 0 } closed)
        {
            foreach (var key in closed)
            {
                made.Remove(key);
            }

            offered = await offeredAsync();
        }

        return offered;
    }

    private static bool IsSame(
        IReadOnlyDictionary<string, JsonElement> before,
        IReadOnlyDictionary<string, JsonElement> after,
        string key) =>
        before.TryGetValue(key, out var former)
            ? after.TryGetValue(key, out var choice) && JsonElement.DeepEquals(former, choice)
            : !after.ContainsKey(key);

    private static (string Key, JsonNode? Selection) Read(EntryReplacements renamed, ChoiceSelectionChange change)
    {
        if (change.Selection is { } selection)
        {
            RequireValidSelection(selection);
        }

        // Replaced like a sent draft, where the key is a property name
        var replaced = JsonNode.Parse(renamed.InJson(new JsonObject
        {
            [change.Key] = change.Selection is null ? null : JsonNode.Parse(change.Selection),
        }.ToJsonString()))!
            .AsObject()
            .Single();

        return (replaced.Key, replaced.Value?.DeepClone());
    }

    private static void RequireValidSelection(string selection)
    {
        JsonElement sent;
        try
        {
            using var document = JsonDocument.Parse(selection, new JsonDocumentOptions { AllowDuplicateProperties = false });
            sent = document.RootElement.Clone();
        }
        catch (JsonException exception)
        {
            throw new InvalidInputException($"The selection is no valid JSON ({exception.Message}).");
        }

        var errors = RulePluginSchemas.Errors(RulePluginSchemas.ChoiceSelection, sent);
        if (errors.Count > 0)
        {
            throw new InvalidInputException($"The selection is not valid: {string.Join("; ", errors)}.");
        }
    }
}
