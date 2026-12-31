using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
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
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<AddCharacterAdditionCommand, CharacterResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<CharacterResponse> Handle(AddCharacterAdditionCommand command, CancellationToken cancellationToken)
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

    private async Task<CharacterResponse> ChangeAsync(AddCharacterAdditionCommand command, CancellationToken cancellationToken)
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

        character.AddAddition(
            CompendiumEntryId.From(entry),
            kind.Role,
            command.Note,
            isFromGameMaster: campaign is not null && allowed == CharacterAdditionAccess.All,
            clock.GetCurrentInstant());
        await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
