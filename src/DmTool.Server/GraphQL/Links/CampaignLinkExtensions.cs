using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Links.Queries.ListCampaignLinkTargets;
using DmTool.Application.Links.Queries.ListCompendiumLinkTargets;
using DmTool.Server.GraphQL.Campaigns;
using Mediator;

namespace DmTool.Server.GraphQL.Links;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignLinkExtensions
{
    [GraphQLDescription("The articles, characters and own stat blocks that texts of the campaign can link to.")]
    public static async Task<IReadOnlyList<LinkTargetModel>> GetLinkTargetsAsync(
        [Parent] CampaignModel campaign,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        [GraphQLDescription("Only the articles every player of the campaign may open.")] bool asPlayers = false) =>
        [
            .. (await mediator.Send(new ListCampaignLinkTargetsQuery(campaign.Id, asPlayers), cancellationToken))
                .Select(LinkTargetModel.From),
        ];

    [GraphQLDescription("The compendium entries that texts of the campaign can link to. Entries of locked books are left out.")]
    public static async Task<IReadOnlyList<CompendiumLinkTargetModel>> GetCompendiumLinkTargetsAsync(
        [Parent] CampaignModel campaign,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        [
            .. (await mediator.Send(new ListCompendiumLinkTargetsQuery(campaign.RuleSystem.Id, campaign.Id, SourceScope.Campaign, locale), cancellationToken))
                .Select(CompendiumLinkTargetModel.From),
        ];
}
