using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Play;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterPlayValues;

public sealed class ChangeCharacterPlayValuesCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterCalculator calculator,
    CharacterRuleEngine engine,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterPlayValuesCommand, CharacterPlayValuesChangeResponse>
{
    public async ValueTask<CharacterPlayValuesChangeResponse> Handle(
        ChangeCharacterPlayValuesCommand command, CancellationToken cancellationToken)
    {
        var changer = new CharacterPlayChanger(
            characters, loader, rules, options, replacements, calculator, policy, clock);
        var changes = new List<PlayChangeResponse>();
        var character = await changer.ChangeAsync(
            command.CharacterId,
            async context =>
            {
                changes = [];
                var patch = new PlayValuesPatch(
                    context,
                    await engine.ReaderAsync(context, command.Locale, cancellationToken),
                    options,
                    changes,
                    cancellationToken);
                return (await patch.BuildAsync(command)).ToJsonString();
            },
            cancellationToken);

        return new CharacterPlayValuesChangeResponse(character.Id.Value, changes);
    }
}
