using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Appearances;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Application.RuleSystems;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.CreateCampaign;

public sealed class CreateCampaignCommandHandler(
    IWorldRepository worlds,
    ICampaignRepository campaigns,
    IRulePluginRepository rulePlugins,
    RuleSystemDirectory ruleSystems,
    IAuthorizationPolicy policy,
    WorldDrafts drafts,
    CoverImages coverImages,
    CampaignResponses responses,
    ICurrentUser currentUser,
    IClock clock)
    : ICommandHandler<CreateCampaignCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(CreateCampaignCommand command, CancellationToken cancellationToken)
    {
        var (world, isNewWorld) = await ResolveWorldAsync(command, cancellationToken);
        var ruleSystem = (await ruleSystems.LoadAsync(cancellationToken))
            .Get(RuleSystemMapper.ParseRuleSystemId(command.RuleSystemId));

        var campaign = Campaign.Start(
            world,
            currentUser.Id,
            command.Kind,
            command.Name,
            command.Pitch,
            ruleSystem,
            await rulePlugins.LatestMajorAsync(ruleSystem.Id, cancellationToken),
            command.StartLevel,
            command.Party.ToParty(),
            command.Rhythm.ToRhythm(),
            await coverImages.ToAppearanceAsync(command.Appearance, null, cancellationToken),
            clock.GetCurrentInstant());

        if (isNewWorld)
        {
            await worlds.AddAsync(world, cancellationToken);
        }

        try
        {
            await campaigns.AddAsync(campaign, cancellationToken);
        }
        catch when (isNewWorld)
        {
            await worlds.RemoveAsync(world.Id, CancellationToken.None);
            throw;
        }

        return await responses.CreateAsync(campaign, world, cancellationToken);
    }

    private async Task<(World World, bool IsNew)> ResolveWorldAsync(
        CreateCampaignCommand command, CancellationToken cancellationToken)
    {
        switch (command)
        {
            case { WorldId: { } worldId, NewWorld: null }:
                var world = await worlds.LoadLiveAsync(worldId, cancellationToken);
                policy.EnsureCan(world.Members, WorldPermission.EditContent);
                return (world, false);
            case { WorldId: null, NewWorld: { } draft }:
                return await drafts.CreateAsync(draft, cancellationToken);
            default:
                throw new InvalidInputException("Choose an existing world or describe a new one.");
        }
    }
}
