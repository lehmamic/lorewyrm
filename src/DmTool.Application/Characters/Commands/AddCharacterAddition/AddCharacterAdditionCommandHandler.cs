using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.AddCharacterAddition;

public sealed class AddCharacterAdditionCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterAccess access,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterCalculator calculator,
    CharacterRuleEngine engine,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<AddCharacterAdditionCommand, CharacterAdditionAttemptResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<CharacterAdditionAttemptResponse> Handle(AddCharacterAdditionCommand command, CancellationToken cancellationToken)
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

    private async Task<CharacterAdditionAttemptResponse> ChangeAsync(AddCharacterAdditionCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);
        var allowed = access.AdditionAccessOf(character, campaign, policy);

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.RequirePlugin();
        var kind = PluginAdditionKind.Find(plugin.Pack, command.KindId);
        if (allowed != CharacterAdditionAccess.All
            && !(allowed == CharacterAdditionAccess.OwnEntries && kind.OwnerMayAdd))
        {
            throw new AccessDeniedException(
                "Only the game master of the campaign adds this to a character. "
                + "Its player adds only the kinds that the rule system opens to players.");
        }

        var renamed = await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken);
        var entry = renamed.InId(command.EntryId);
        if (!CompendiumEntryId.IsValid(entry))
        {
            throw new InvalidInputException($"'{command.EntryId}' is not the id of an entry.");
        }

        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);
        await options.EnsureReleasedAsync(
            character, CompendiumEntryId.From(entry), kind, plugin, bookAccess, cancellationToken);
        if ((await options.FindLockedInAsync(character, plugin, bookAccess, cancellationToken)).Count > 0)
        {
            throw new InvalidInputException(
                "No entry can be added while an option of this character is not available.");
        }

        var isAdded = true;
        if (kind.HasTerms)
        {
            isAdded = await SettleTermsAsync(command, character, kind, entry, ruleSet, bookAccess, cancellationToken);
        }
        else if (command.Way is not null || command.RollTotal is not null)
        {
            throw new InvalidInputException(
                $"The kind '{kind.Id}' has no terms, so send neither a way nor a roll total.");
        }

        if (isAdded)
        {
            character.AddAddition(
                CompendiumEntryId.From(entry),
                kind.Role,
                command.Note,
                isFromGameMaster: campaign is not null && allowed == CharacterAdditionAccess.All,
                clock.GetCurrentInstant());
        }

        await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);

        return new CharacterAdditionAttemptResponse(await responses.CreateAsync(character, cancellationToken), isAdded);
    }

    // Takes what the chosen way costs and says whether the entry is added
    private async Task<bool> SettleTermsAsync(
        AddCharacterAdditionCommand command,
        Character character,
        PluginAdditionKind kind,
        string entry,
        CharacterRuleSet ruleSet,
        SourceAccess access,
        CancellationToken cancellationToken)
    {
        if (CharacterEntryReferences.OwnedBy(character).Contains(entry))
        {
            throw new InvalidInputException("This character already has this entry.");
        }

        character.EnsureCanAddAddition(CompendiumEntryId.From(entry));
        var session = engine.Open((ruleSet.SystemId, ruleSet.Major), ruleSet.RequirePlugin(), access);
        RuleResultResponse answer;
        try
        {
            answer = await session.InvokeAsync(
                PluginOperation.AdditionTerms,
                (RulePluginSchemas.AdditionTermsRequest, AdditionTerms.Request(character, kind.Id, entry)),
                RulePluginSchemas.AdditionTerms,
                seed: 0,
                command.Locale,
                cancellationToken);
        }
        catch (RuleEngineException exception)
        {
            throw new InvalidInputException(
                $"The rule system cannot say on which terms the character gets '{entry}': {exception.Message}");
        }

        var way = AdditionTerms.Choose(answer.Result, entry, command.Way);
        var outcome = way.OutcomeOf(command.RollTotal);
        var patch = AdditionTerms.PlayPatch(character, kind.Currencies, way, outcome);
        if (patch.Count > 0)
        {
            character.ChangePlay(
                CharacterPlay.Patch(character.Play, patch.ToJsonString()).ToJsonString(), clock.GetCurrentInstant());
        }

        return outcome.IsAdded;
    }
}
