using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterStep;

public sealed class ChangeCharacterStepCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    CharacterRuleEngine engine,
    EntryReplacementCatalog replacements,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterStepCommand, CharacterStepChangeResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<CharacterStepChangeResponse> Handle(
        ChangeCharacterStepCommand command, CancellationToken cancellationToken)
    {
        EnsureNoNulls(command.Changes);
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

    private async Task<CharacterStepChangeResponse> ChangeAsync(
        ChangeCharacterStepCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);
        character.RequireDraft();
        var context = await CharacterWorkflowContext.OpenAsync(
            character, campaign, rules, options, engine, command.Locale, cancellationToken);
        context.Workflow.EnsureHasStep(command.StepId);

        var changes = command.Changes;
        var changed = new List<string>();
        var name = character.Name;
        if (changes.Name is { } wanted)
        {
            name = NameOf(wanted, context.Workflow);
            changed.Add($"Name: {name}");
        }

        var step = context.Workflow.Steps.FirstOrDefault(candidate => candidate.Id == command.StepId);
        var (problems, fallen) = await FallenChoices.DuringAsync(context, async () =>
        {
            if (step is null)
            {
                return ChangesMoreThanTheName(changes)
                    ? throw new InvalidInputException($"The step '{command.StepId}' only takes the name.")
                    : WorkflowStepReader.ProblemsOfName(name);
            }

            if (!step.AppliesTo(context.State()))
            {
                throw new InvalidInputException($"The step '{step.Id}' does not apply to this character.");
            }

            changed.AddRange(await new StepChangeApplier(context, step).ApplyAsync(changes));
            changed.AddRange(await PutBackLockedAsync(context, changes, cancellationToken));
            var (issues, _) = await context.Check.IssuesAsync(step, context.Ruled(), context.State(), cancellationToken);
            return [.. issues.Distinct()];
        });

        // Nothing that can fail may follow the save, else a saved change is answered with an error
        var steps = await WorkflowStepReader.ListAsync(context, command.StepId, name);
        await new CharacterDraftSaver(characters, options, engine, replacements, clock).SaveAsync(
            character,
            campaign,
            context.RuleSet,
            command.StepId,
            context.Saved(),
            name,
            cancellationToken);

        return new CharacterStepChangeResponse(
            character.Id.Value,
            command.StepId,
            changed,
            fallen,
            problems,
            [.. steps.Where(open => open.Problems > 0).Select(open => open.Id)]);
    }

    // A swap taken back leaves changes that are no longer offered, an agent could not undo them itself
    private static async Task<IReadOnlyList<string>> PutBackLockedAsync(
        CharacterWorkflowContext context, CharacterStepChanges changes, CancellationToken cancellationToken)
    {
        var lines = new List<string>();
        // A locked choice that the call itself changes stays, so that saving refuses it
        var done = (changes.Choices ?? []).Select(choice => choice.Key).ToHashSet(StringComparer.Ordinal);
        while (true)
        {
            var locked = await EarlierChoices.NotOfferedAsync(
                context.Character, context.Workflow, context.Saved(), context.Check, cancellationToken);
            var open = locked.Count > 0 ? await context.OpenChoiceKeysAsync() : null;
            var due = locked
                .Where(choice => !done.Contains(choice.Key) && (!choice.IsRemoved || open!.Contains(choice.Key)))
                .ToList();
            if (due.Count == 0)
            {
                return lines;
            }

            foreach (var choice in due)
            {
                done.Add(choice.Key);
                await context.Editor.ChooseAsync(choice.Key, choice.Before.DeepClone().AsObject());
                lines.Add($"Put '{choice.Key}' back to the earlier choice, this step does not offer to change it.");
            }
        }
    }

    private static bool ChangesMoreThanTheName(CharacterStepChanges changes) =>
        changes.Entries is { Count: > 0 }
        || changes.Choices is { Count: > 0 }
        || changes.Values is { Count: > 0 }
        || changes.Texts is { Count: > 0 }
        || changes.Purchases is { Count: > 0 };

    // The JSON of an agent can hold null where the types say there is none
    private static void EnsureNoNulls(CharacterStepChanges changes)
    {
        Refuse("entries", changes.Entries?.Any(entry => entry?.Id is null));
        Refuse("choices", changes.Choices?.Any(choice =>
            choice?.Key is null
            || choice.Options?.Any(id => id is null) == true
            || choice.Entries?.Any(id => id is null) == true));
        Refuse("texts", changes.Texts?.Values.Any(text => text is null));
        Refuse("purchases", changes.Purchases?.Any(purchase => purchase?.EntryId is null));

        static void Refuse(string field, bool? holdsNull)
        {
            if (holdsNull == true)
            {
                throw new InvalidInputException(
                    $"'{field}' holds null or an item without its id. Leave out what should not change.");
            }
        }
    }

    private static string NameOf(string wanted, PluginWorkflow workflow)
    {
        var name = wanted.Trim();
        if (workflow.Kind != PluginWorkflow.Create)
        {
            throw new InvalidInputException("The name is only set while a character is created.");
        }

        return name.Length is > 0 and <= Character.NameMaxLength
            ? name
            : throw new InvalidInputException($"A name has 1 to {Character.NameMaxLength} characters.");
    }
}
