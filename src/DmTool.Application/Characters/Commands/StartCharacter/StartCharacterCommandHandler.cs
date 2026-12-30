using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.StartCharacter;

public sealed class StartCharacterCommandHandler(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterResponses responses,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<StartCharacterCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(StartCharacterCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var plugin = (await rules.ResolveAsync(campaign, cancellationToken)).RequirePlugin();
        var workflow = command.WorkflowId is { } id
            ? PluginWorkflow.Find(plugin.Pack, id)
            : PluginWorkflow.FindCreate(plugin.Pack);
        if (workflow.Kind != PluginWorkflow.Create)
        {
            throw new InvalidInputException($"The workflow '{workflow.Id}' does not create a character.");
        }

        var character = Character.Start(
            campaign.Id,
            currentUser.Id,
            campaign.RuleSystemId,
            workflow.Id,
            workflow.EntryStepId,
            CharacterState.ForCreation(campaign.RuleSystemId, campaign.StartLevel, plugin),
            plugin.Manifest.Version,
            clock.GetCurrentInstant());
        await characters.AddAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
