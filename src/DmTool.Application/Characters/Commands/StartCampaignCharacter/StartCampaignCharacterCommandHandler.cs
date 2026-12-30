using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.StartCampaignCharacter;

public sealed class StartCampaignCharacterCommandHandler(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<StartCampaignCharacterCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(StartCampaignCharacterCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);
        campaign.EnsureMember(command.OwnerId);

        var plugin = (await rules.ResolveAsync(campaign, cancellationToken)).RequirePlugin();
        var workflow = PluginWorkflow.FindCreate(plugin.Pack);

        var character = Character.StartForCampaign(
            campaign.Id,
            command.OwnerId,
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
