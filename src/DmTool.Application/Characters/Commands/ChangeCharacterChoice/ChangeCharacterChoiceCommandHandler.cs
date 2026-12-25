using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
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
        var (character, campaign) = await loader.LoadAsync(command.CharacterId, policy, cancellationToken);
        character.EnsureChoicesCanChange();

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.RequirePlugin();
        var renamed = await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken);
        var (key, selection) = Read(renamed, command.Key, command.Selection);

        var finished = JsonNode.Parse(character.RequireFinishedState())!.AsObject();
        if (!finished[Choices]!.AsObject().ContainsKey(key))
        {
            throw new InvalidInputException($"The character has not made the choice '{key}'.");
        }

        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        var session = engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, bookAccess);
        var check = new CharacterStepCheck(
            session, character, campaign, plugin, PluginWorkflow.FindCreate(plugin.Pack), command.Locale);

        var former = CharacterAdditions.AddTo(finished.ToJsonString(), character.Additions);
        var choice = await check.FindChoiceAsync(
            former, CharacterState.Read(former, character.RuleSystemId), key, cancellationToken);
        if (choice?.TryGetProperty("changeAt", out _) != true)
        {
            throw new InvalidInputException($"The choice '{key}' cannot be changed after the character was created.");
        }

        finished[Choices]![key] = selection;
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

    private static (string Key, JsonNode Selection) Read(EntryReplacements renamed, string key, string selection)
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

        // Replaced like a sent draft, where the key is a property name
        var replaced = JsonNode.Parse(renamed.InJson(new JsonObject { [key] = JsonNode.Parse(selection) }.ToJsonString()))!
            .AsObject()
            .Single();

        return (replaced.Key, replaced.Value!.DeepClone());
    }
}
