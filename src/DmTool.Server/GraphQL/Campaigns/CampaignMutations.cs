using DmTool.Application.Appearances;
using DmTool.Application.Campaigns;
using DmTool.Application.Campaigns.Commands.ChangeCampaignAppearance;
using DmTool.Application.Campaigns.Commands.ChangeCampaignMemberRole;
using DmTool.Application.Campaigns.Commands.ChangeCampaignParty;
using DmTool.Application.Campaigns.Commands.ChangeCampaignRhythm;
using DmTool.Application.Campaigns.Commands.ChangeCampaignRuleOptions;
using DmTool.Application.Campaigns.Commands.CreateCampaign;
using DmTool.Application.Campaigns.Commands.DeleteCampaign;
using DmTool.Application.Campaigns.Commands.InviteToCampaign;
using DmTool.Application.Campaigns.Commands.RemoveCampaignMember;
using DmTool.Application.Campaigns.Commands.RestoreCampaign;
using DmTool.Application.Campaigns.Commands.RestoreCampaignInvitation;
using DmTool.Application.Campaigns.Commands.RestoreCampaignMember;
using DmTool.Application.Campaigns.Commands.UpdateCampaignBasics;
using DmTool.Application.Campaigns.Commands.WithdrawCampaignInvitation;
using DmTool.Application.Invitations;
using DmTool.Application.Worlds;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Campaigns;

[MutationType]
internal static partial class CampaignMutations
{
    [Error<ValidationError>]
    public static async Task<CampaignModel> CreateCampaignAsync(
        [ID("World")] WorldId? worldId,
        WorldDraft? newWorld,
        CampaignKind kind,
        string name,
        string? pitch,
        string ruleSystemId,
        int startLevel,
        PartyData party,
        RhythmData rhythm,
        AppearanceData appearance,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(
            await mediator.Send(
                new CreateCampaignCommand(
                    worldId, newWorld, kind, name, pitch, ruleSystemId, startLevel, party, rhythm, appearance),
                cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> UpdateCampaignBasicsAsync(
        [ID("Campaign")] CampaignId id,
        CampaignKind kind,
        string name,
        string? pitch,
        string ruleSystemId,
        int startLevel,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(
            await mediator.Send(
                new UpdateCampaignBasicsCommand(id, kind, name, pitch, ruleSystemId, startLevel), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> ChangeCampaignPartyAsync(
        [ID("Campaign")] CampaignId id, PartyData party, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new ChangeCampaignPartyCommand(id, party), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> ChangeCampaignRhythmAsync(
        [ID("Campaign")] CampaignId id, RhythmData rhythm, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new ChangeCampaignRhythmCommand(id, rhythm), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> ChangeCampaignRuleOptionsAsync(
        [ID("Campaign")] CampaignId id,
        IReadOnlyList<RuleOptionData> options,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new ChangeCampaignRuleOptionsCommand(id, options), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> ChangeCampaignAppearanceAsync(
        [ID("Campaign")] CampaignId id,
        AppearanceData appearance,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(
            await mediator.Send(new ChangeCampaignAppearanceCommand(id, appearance), cancellationToken));

    [Error<ValidationError>]
    [ID("Campaign")]
    public static async Task<CampaignId> DeleteCampaignAsync(
        [ID("Campaign")] CampaignId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteCampaignCommand(id), cancellationToken);

    [Error<ValidationError>]
    public static async Task<CampaignModel> RestoreCampaignAsync(
        [ID("Campaign")] CampaignId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new RestoreCampaignCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> InviteToCampaignAsync(
        [ID("Campaign")] CampaignId id,
        InviteeData invitee,
        CampaignRole role,
        string? locale,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new InviteToCampaignCommand(id, invitee, role, locale), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> WithdrawCampaignInvitationAsync(
        [ID("Campaign")] CampaignId id,
        [ID("Invitation")] InvitationId invitationId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new WithdrawCampaignInvitationCommand(id, invitationId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> RestoreCampaignInvitationAsync(
        [ID("Campaign")] CampaignId id,
        [ID("Invitation")] InvitationId invitationId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new RestoreCampaignInvitationCommand(id, invitationId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> ChangeCampaignMemberRoleAsync(
        [ID("Campaign")] CampaignId id,
        [ID("User")] UserId userId,
        CampaignRole role,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new ChangeCampaignMemberRoleCommand(id, userId, role), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> RemoveCampaignMemberAsync(
        [ID("Campaign")] CampaignId id,
        [ID("User")] UserId userId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new RemoveCampaignMemberCommand(id, userId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<CampaignModel> RestoreCampaignMemberAsync(
        [ID("Campaign")] CampaignId id,
        [ID("User")] UserId userId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        CampaignModel.From(await mediator.Send(new RestoreCampaignMemberCommand(id, userId), cancellationToken));
}
