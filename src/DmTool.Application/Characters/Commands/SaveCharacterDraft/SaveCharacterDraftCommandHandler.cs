using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Migrations;
using DmTool.Application.RulePlugins;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.SaveCharacterDraft;

public sealed class SaveCharacterDraftCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    CharacterRuleEngine engine,
    EntryReplacementCatalog replacements,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SaveCharacterDraftCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(SaveCharacterDraftCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);
        character.StateVersion.EnsureIsStill(command.StateVersion);
        character.RequireDraft();

        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        await new CharacterDraftSaver(characters, options, engine, replacements, clock).SaveAsync(
            character, campaign, ruleSet, command.StepId, command.State, command.Name, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
