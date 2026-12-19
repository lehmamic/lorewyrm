using System.ComponentModel;
using DmTool.Application.Appearances;
using DmTool.Application.Articles.Queries.ListCampaignArticles;
using DmTool.Application.Campaigns;
using DmTool.Application.Campaigns.Commands.CreateCampaign;
using DmTool.Application.Campaigns.Queries.GetCampaign;
using DmTool.Application.Campaigns.Queries.GetCampaignMembership;
using DmTool.Application.Campaigns.Queries.ListMyCampaigns;
using DmTool.Application.Characters.Queries.ListCampaignCharacters;
using DmTool.Application.Encounters.Queries.ListCampaignEncounters;
using DmTool.Application.Sessions.Queries.ListCampaignSessions;
using DmTool.Application.Statblocks.Queries.ListCampaignStatblocks;
using DmTool.Domain.Appearances;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class CampaignTools(IMediator mediator)
{
    [McpServerTool(Name = "list_campaigns", ReadOnly = true)]
    [Description("Lists the campaigns the signed-in user leads or plays in, with their world and the user's role.")]
    public async Task<IReadOnlyList<CampaignResponse>> ListCampaigns(CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new ListMyCampaignsQuery(), cancellationToken));

    [McpServerTool(Name = "get_campaign", ReadOnly = true)]
    [Description("Returns one campaign with its world, rule system, party and rhythm.")]
    public async Task<CampaignResponse> GetCampaign(
        [Description("The id of the campaign (a UUID).")] Guid campaignId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new GetCampaignQuery(CampaignId.From(campaignId)), cancellationToken));

    [McpServerTool(Name = "get_campaign_overview", ReadOnly = true)]
    [Description(
        "Returns one campaign with short lists of its members, articles, encounters, sessions, characters and stat blocks. Players get "
        + "only what they may see. Read details with the get_ tools.")]
    public async Task<CampaignOverview> GetCampaignOverview(
        [Description("The id of the campaign (a UUID).")] Guid campaignId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(async () =>
        {
            var id = CampaignId.From(campaignId);
            var campaign = await mediator.Send(new GetCampaignQuery(id), cancellationToken);
            var membership = await mediator.Send(new GetCampaignMembershipQuery(id), cancellationToken);
            var articles = await mediator.Send(new ListCampaignArticlesQuery(id), cancellationToken);
            var encounters = await mediator.Send(new ListCampaignEncountersQuery(id), cancellationToken);
            var sessions = await mediator.Send(new ListCampaignSessionsQuery(id), cancellationToken);
            var characters = await mediator.Send(new ListCampaignCharactersQuery(id), cancellationToken);
            var statblocks = await mediator.Send(new ListCampaignStatblocksQuery(id), cancellationToken);

            return new CampaignOverview(
                campaign,
                [.. membership.Members.Select(OverviewMember.From)],
                [.. articles.Select(OverviewArticle.From)],
                [.. encounters.Select(OverviewEncounter.From)],
                [.. sessions.Select(OverviewSession.From)],
                [.. characters.Select(CharacterSummary.From)],
                [.. statblocks.Select(OverviewStatblock.From)]);
        });

    [McpServerTool(Name = "create_campaign")]
    [Description("Starts a campaign or one-shot in an existing world. The signed-in user becomes its game master. Invite the players with invite_to_campaign.")]
    public async Task<CampaignResponse> CreateCampaign(
        [Description("The id of the world (a UUID).")] Guid worldId,
        [Description("The name of the campaign.")] string name,
        [Description("The rule system id, e.g. dnd-2024. Must match the world if it is an official setting.")]
        string ruleSystemId,
        [Description("An optional pitch.")] string? pitch = null,
        [Description("Campaign or OneShot.")] CampaignKind kind = CampaignKind.Campaign,
        [Description("The start level, 1 to 20.")] int startLevel = 1,
        [Description("The colour of the campaign.")] AppearanceColor color = AppearanceColor.Indigo,
        [Description("An optional name of the party.")] string? partyName = null,
        [Description("The names of the planned players; this invites nobody.")] IReadOnlyList<string>? plannedPlayers = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new CreateCampaignCommand(
                WorldId.From(worldId),
                null,
                kind,
                name,
                pitch,
                ruleSystemId,
                startLevel,
                new PartyData(partyName, plannedPlayers ?? []),
                new RhythmData(RhythmKind.ByArrangement, []),
                new AppearanceData(color, null)),
            cancellationToken));
}
