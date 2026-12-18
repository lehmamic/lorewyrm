using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Authorization;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.StartCharacter;

public sealed class StartCharacterCommandHandler(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    IRulePluginRepository plugins,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<StartCharacterCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(StartCharacterCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var (resolved, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        var plugin = resolved.Require(campaign);
        var workflow = PluginWorkflow.Find(plugin.Pack, command.WorkflowId);
        if (workflow.Kind != PluginWorkflow.Create)
        {
            throw new InvalidInputException($"The workflow '{workflow.Id}' does not create a character.");
        }

        var character = Character.Start(
            campaign.Id,
            currentUser.Id,
            campaign.RuleSystemId,
            workflow.Id,
            workflow.FirstStep.Id,
            CharacterState.New(campaign, plugin.Pack),
            clock.GetCurrentInstant());
        await characters.AddAsync(character, cancellationToken);

        return character.ToResponse(viewerCanEdit: true);
    }
}
