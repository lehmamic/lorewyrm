using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterDetails;

public sealed class ChangeCharacterDetailsCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    CharacterCalculator calculator,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterDetailsCommand, CharacterResponse>
{
    public const int MaxRetries = 3;

    private const string Data = "data";
    private const string Details = "details";

    public async ValueTask<CharacterResponse> Handle(ChangeCharacterDetailsCommand command, CancellationToken cancellationToken)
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
        ChangeCharacterDetailsCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);
        character.EnsureChoicesCanChange();
        RequireChangesOfDifferentFields(command.Changes);

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.RequirePlugin();
        var finished = character.RequireFinishedState();
        var fields = FieldsOf(
            PluginWorkflow.FindCreate(plugin.Pack),
            CharacterState.Read(CharacterAdditions.AddTo(finished, character.Additions), character.RuleSystemId));
        foreach (var change in command.Changes)
        {
            RequireAllowed(fields, change);
        }

        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        var isLocked = (await options.FindLockedInAsync(character, plugin, bookAccess, cancellationToken)).Count > 0;

        character.ChangeDetails(Write(finished, command.Changes), clock.GetCurrentInstant());
        if (!isLocked)
        {
            await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        }
        else if (character.Calculation is { } former)
        {
            character.RecordCalculation(former.AsOutdated());
        }

        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }

    private static void RequireChangesOfDifferentFields(IReadOnlyList<DetailChange> changes)
    {
        if (changes.Count == 0)
        {
            throw new InvalidInputException("There is no field to change.");
        }

        if (changes.GroupBy(change => change.FieldId, StringComparer.Ordinal).FirstOrDefault(group => group.Count() > 1)
            is { } twice)
        {
            throw new InvalidInputException($"The field '{twice.Key}' is sent twice.");
        }
    }

    private static Dictionary<string, PluginTextField> FieldsOf(PluginWorkflow create, JsonElement character) =>
        create.Steps
            .Where(step => step.AppliesTo(character))
            .SelectMany(step => step.Fields)
            .Where(field => field.Section is not null)
            .ToDictionary(field => field.Id, StringComparer.Ordinal);

    private static void RequireAllowed(Dictionary<string, PluginTextField> fields, DetailChange change)
    {
        if (!fields.TryGetValue(change.FieldId, out var field))
        {
            throw new InvalidInputException($"The character has no field '{change.FieldId}' that can be changed.");
        }

        if (string.IsNullOrWhiteSpace(change.Text))
        {
            return;
        }

        if (field.Options is { } offered && !offered.Contains(change.Text))
        {
            throw new InvalidInputException($"The field '{field.Id}' has no option '{change.Text}'.");
        }

        if (change.Text.Length > field.MaxLength)
        {
            throw new InvalidInputException(
                $"The text of the field '{field.Id}' is longer than {field.MaxLength} characters.");
        }
    }

    private static string Write(string finished, IReadOnlyList<DetailChange> changes)
    {
        var character = JsonNode.Parse(finished)!.AsObject();
        if (character[Data] is not JsonObject data)
        {
            character[Data] = data = [];
        }

        if (data[Details] is not JsonObject details)
        {
            data[Details] = details = [];
        }

        foreach (var change in changes)
        {
            if (string.IsNullOrWhiteSpace(change.Text))
            {
                details.Remove(change.FieldId);
            }
            else
            {
                details[change.FieldId] = change.Text;
            }
        }

        return character.ToJsonString();
    }
}
