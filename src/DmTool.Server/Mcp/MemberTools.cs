using System.ComponentModel;
using DmTool.Application.Campaigns;
using DmTool.Application.Campaigns.Commands.InviteToCampaign;
using DmTool.Application.Campaigns.Queries.GetCampaignMembership;
using DmTool.Application.Invitations;
using DmTool.Application.Invitations.Queries.ListKnownPeople;
using DmTool.Application.Worlds;
using DmTool.Application.Worlds.Commands.InviteToWorld;
using DmTool.Application.Worlds.Queries.GetWorldMembership;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class MemberTools(IMediator mediator)
{
    private const string InviteHint =
        "Pass exactly one of userId, email or name. An invitation by email sends a mail. Only with the user's consent.";

    [McpServerTool(Name = "list_campaign_members", ReadOnly = true)]
    [Description("Lists the members of a campaign with their roles; for game masters also emails and open invitations with their token. The link of an invitation is /invitations/<token>.")]
    public async Task<CampaignMembershipResponse> ListCampaignMembers(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new GetCampaignMembershipQuery(CampaignId.From(campaignId)), cancellationToken));

    [McpServerTool(Name = "list_world_members", ReadOnly = true)]
    [Description("Lists the members of a world: the owner, contributors who edit and readers who only view. Inherited members are readers through a campaign of the world, listed with those campaigns the user may see. For the owner also emails and open invitations with their token. The link of an invitation is /invitations/<token>.")]
    public async Task<WorldMembershipResponse> ListWorldMembers(
        [Description("The id of the world (a UUID).")] Guid worldId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new GetWorldMembershipQuery(WorldId.From(worldId)), cancellationToken));

    [McpServerTool(Name = "list_known_people", ReadOnly = true)]
    [Description("Lists the people who share a campaign or world with the signed-in user, or every user for an administrator; they can be invited by their user id.")]
    public async Task<IReadOnlyList<KnownPersonResponse>> ListKnownPeople(CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new ListKnownPeopleQuery(), cancellationToken));

    [McpServerTool(Name = "invite_to_campaign")]
    [Description("Invites a person to a campaign (game master). " + InviteHint)]
    public async Task<CampaignResponse> InviteToCampaign(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        [Description("The id of a known person (a UUID), from list_known_people.")] Guid? userId = null,
        [Description("The email address; an invitation is mailed to it.")] string? email = null,
        [Description("Just a name, for an invitation link to pass on.")] string? name = null,
        [Description("Player or GameMaster.")] CampaignRole role = CampaignRole.Player,
        [Description("Language of the mail, en or de.")] string? locale = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new InviteToCampaignCommand(
                CampaignId.From(campaignId), ToInvitee(userId, email, name), role, locale), cancellationToken));

    [McpServerTool(Name = "invite_to_world")]
    [Description("Invites a person to contribute to a world (owner). " + InviteHint)]
    public async Task<WorldResponse> InviteToWorld(
        [Description("The id of the world (a UUID).")] Guid worldId,
        [Description("The id of a known person (a UUID), from list_known_people.")] Guid? userId = null,
        [Description("The email address; an invitation is mailed to it.")] string? email = null,
        [Description("Just a name, for an invitation link to pass on.")] string? name = null,
        [Description("Language of the mail, en or de.")] string? locale = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new InviteToWorldCommand(WorldId.From(worldId), ToInvitee(userId, email, name), locale), cancellationToken));

    private static InviteeData ToInvitee(Guid? userId, string? email, string? name) =>
        new(userId is { } id ? UserId.From(id) : null, email, name);
}
