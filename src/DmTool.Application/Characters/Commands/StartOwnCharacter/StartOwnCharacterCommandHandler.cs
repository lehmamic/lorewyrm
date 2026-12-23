using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.StartOwnCharacter;

[AllowWithoutResourceAuthorization("The character belongs to the caller and to no campaign.")]
public sealed class StartOwnCharacterCommandHandler(
    ICharacterRepository characters,
    CharacterRules rules,
    RuleSystemDirectory ruleSystems,
    CharacterResponses responses,
    ICurrentUser currentUser,
    IClock clock)
    : ICommandHandler<StartOwnCharacterCommand, CharacterResponse>
{
    private const int DefaultLevel = 1;

    public async ValueTask<CharacterResponse> Handle(StartOwnCharacterCommand command, CancellationToken cancellationToken)
    {
        var system = (await ruleSystems.LoadAsync(cancellationToken))
            .Get(RuleSystemMapper.ParseRuleSystemId(command.RuleSystemId));
        system.EnsureActive();
        var plugin = (await rules.ResolveAsync(system.Id, cancellationToken)).RequirePlugin();
        var workflow = PluginWorkflow.FindCreate(plugin.Pack);

        var character = Character.Start(
            campaignId: null,
            currentUser.Id,
            system.Id,
            workflow.Id,
            workflow.FirstStep.Id,
            CharacterState.New(system.Id, DefaultLevel, plugin.Pack),
            plugin.Manifest.Version,
            clock.GetCurrentInstant());
        await characters.AddAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
