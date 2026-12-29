using System.ComponentModel;
using System.Text.Json;
using DmTool.Application.Exceptions;
using DmTool.Application.Links;
using DmTool.Application.Links.Queries.ListCampaignLinkTargets;
using DmTool.Application.Links.Queries.ListWorldLinkTargets;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using Mediator;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class ContentTools(IMediator mediator)
{
    [McpServerTool(Name = "search_content", ReadOnly = true)]
    [Description(
        "Finds articles (also NPCs and scenes), characters and stat blocks by name or alias in any language, not by their text. Pass exactly one of campaignId "
        + "(includes the wiki of its world, if the user may read it) or worldId. Spells, monsters and rules are in search_compendium. "
        + "When there are more matches than returned, a second text says how many and how to get the next ones.")]
    public async Task<CallToolResult> SearchContent(
        [Description("The name or a part of it.")] string query,
        [Description("The id of the campaign (a UUID).")] Guid? campaignId = null,
        [Description("The id of the world (a UUID).")] Guid? worldId = null,
        [Description("Article, Character or Statblock. All when empty.")] LinkTargetKind? kind = null,
        [Description("How many results to return, at most 100.")] int limit = 20,
        [Description("How many results to skip.")] int offset = 0,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(async () =>
        {
            var targets = await ((campaignId, worldId) switch
            {
                ({ } campaign, null) => mediator.Send(new ListCampaignLinkTargetsQuery(CampaignId.From(campaign)), cancellationToken),
                (null, { } world) => mediator.Send(new ListWorldLinkTargetsQuery(WorldId.From(world)), cancellationToken),
                _ => throw new InvalidInputException("Pass either campaignId or worldId."),
            });

            return ToResult(ContentSearch.Find(targets, query, kind, offset, limit));
        });

    // The first text stays the plain list, which older clients read.
    private static CallToolResult ToResult(ContentSearchPage page)
    {
        var list = new TextContentBlock { Text = JsonSerializer.Serialize(page.Targets, McpJson.Options) };

        return new CallToolResult
        {
            Content = page.Rest is { } rest ? [list, new TextContentBlock { Text = rest }] : [list],
        };
    }
}
