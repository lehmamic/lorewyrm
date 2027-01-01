using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Play;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Queries.GetCharacterPlay;

public sealed class GetCharacterPlayQueryHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterAccess characterAccess,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterCalculator calculator,
    CharacterRuleEngine engine,
    IAuthorizationPolicy policy,
    IClock clock)
    : IQueryHandler<GetCharacterPlayQuery, CharacterPlayResponse>
{
    public async ValueTask<CharacterPlayResponse> Handle(GetCharacterPlayQuery query, CancellationToken cancellationToken)
    {
        var changer = new CharacterPlayChanger(
            characters, loader, rules, options, replacements, calculator, policy, clock);
        var (character, campaign) = await loader.LoadForReadAsync(query.CharacterId, policy, cancellationToken);
        var context = await changer.OpenAsync(character, campaign, cancellationToken);
        var canReadNotes = characterAccess.CanEdit(character, campaign, policy);
        var reader = await engine.ReaderAsync(context, query.Locale, cancellationToken);
        var calculation = character.Calculation;

        return new CharacterPlayResponse(
            character.Id.Value,
            await reader.ItemsAsync(),
            reader.Resources(),
            reader.Values(),
            await reader.ConditionsAsync(),
            canReadNotes ? reader.Notes() : null,
            canReadNotes ? reader.NoteGroups() : null,
            reader.Calculated(),
            reader.Attacks(calculation),
            await changer.IsFrozenAsync(context, cancellationToken),
            calculation?.IsMarkedOutdated != false);
    }
}
