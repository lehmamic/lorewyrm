using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterPlay;

public sealed class ChangeCharacterPlayCommandHandler(
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterOptions options,
    CharacterCalculator calculator,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterPlayCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(ChangeCharacterPlayCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
        character.RequireFinishedState();

        var before = CharacterPlay.Read(character.Play);
        var after = CharacterPlay.Patch(character.Play, command.Patch);
        var knownInventory = CharacterPlay.InventoryOf(character);
        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var bookAccess = await options.AccessAsync(character, campaign, cancellationToken);

        var added = CharacterPlay.ReferencesOf(after).ToHashSet(StringComparer.Ordinal);
        added.ExceptWith(CharacterPlay.ReferencesOf(before));
        added.ExceptWith(CharacterPlay.EntriesOf(knownInventory));
        await options.EnsureAllOpenAsync(
            added, character.RuleSystemId, ruleSet.Plugin, bookAccess, cancellationToken);

        if (CharacterPlay.NeedsCalculation(before, after, knownInventory)
            && await IsFrozenAsync())
        {
            throw new InvalidInputException(
                "Equipment and overridden values cannot change while an option of this character is not available.");
        }

        character.ChangePlay(after.ToJsonString(), clock.GetCurrentInstant());
        if (CharacterPlay.ChangesCalculation(before, after) && !await IsFrozenAsync())
        {
            await calculator.CalculateAsync(character, ruleSet, bookAccess, cancellationToken);
        }

        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);

        async Task<bool> IsFrozenAsync() =>
            (await options.FindLockedAsync(
                CharacterOptions.UsedBy(character), character.RuleSystemId, ruleSet.Plugin, bookAccess, cancellationToken))
            .Count > 0;
    }
}
