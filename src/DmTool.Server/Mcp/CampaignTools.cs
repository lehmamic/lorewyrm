using System.ComponentModel;
using DmTool.Application.Appearances;
using DmTool.Application.Campaigns;
using DmTool.Application.Campaigns.Commands.CreateCampaign;
using DmTool.Application.Campaigns.Queries.GetCampaign;
using DmTool.Application.Campaigns.Queries.ListMyCampaigns;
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

    [McpServerTool(Name = "create_campaign")]
    [Description("Starts a campaign or one-shot in an existing world. The signed-in user becomes its game master.")]
    public async Task<CampaignResponse> CreateCampaign(
        [Description("The id of the world (a UUID).")] Guid worldId,
        [Description("The name of the campaign.")] string name,
        [Description("The rule system id, e.g. dnd-2024. Must match the world if it is an official setting.")]
        string ruleSystemId,
        [Description("An optional pitch.")] string? pitch = null,
        [Description("Campaign or OneShot.")] CampaignKind kind = CampaignKind.Campaign,
        [Description("The start level, 1 to 20.")] int startLevel = 1,
        [Description("The colour of the campaign.")] AppearanceColor color = AppearanceColor.Indigo,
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
                new PartyData(null, []),
                new RhythmData(RhythmKind.ByArrangement, []),
                new AppearanceData(color, null)),
            cancellationToken));
}
