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
        var context = await changer.OpenAsync(query.CharacterId, cancellationToken);
        var reader = engine.Reader(context, query.Locale, cancellationToken);
        var calculation = context.Character.Calculation;

        return new CharacterPlayResponse(
            context.Character.Id.Value,
            await reader.ItemsAsync(),
            reader.Resources(),
            reader.Values(),
            await reader.ConditionsAsync(),
            reader.Notes(),
            reader.NoteGroups(),
            reader.Calculated(),
            reader.Attacks(calculation),
            await changer.IsFrozenAsync(context, cancellationToken),
            calculation?.ContentPacks is null);
    }
}
