using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions.Logs;

public sealed class SessionLogAccess(
    ISessionRepository sessions, SessionAccess access, ICharacterRepository characters, ICurrentUser currentUser)
{
    public async Task<(Session Session, Campaign Campaign)> AuthorizeViewAsync(
        SessionId sessionId, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var session = await sessions.LoadLiveAsync(sessionId, cancellationToken);

        return (session, await access.AuthorizeViewAsync(session, policy, cancellationToken));
    }

    public bool CanView(SessionLog log, SessionStatus status, Campaign campaign, IAuthorizationPolicy policy) =>
        log.IsVisibleTo(currentUser.Id, policy.RoleIn(campaign.Members), status);

    public bool CanView(DiaryHead diary, Campaign campaign, IAuthorizationPolicy policy) =>
        diary.IsVisibleTo(currentUser.Id, policy.RoleIn(campaign.Members));

    public bool CanChange(SessionLog log, Campaign campaign, IAuthorizationPolicy policy) =>
        log.AuthorId == currentUser.Id && policy.Can(campaign.Members, PermissionFor(log.Kind));

    public async Task<Campaign> AuthorizeChangeAsync(
        SessionLog log, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var (session, campaign) = await AuthorizeViewAsync(log.SessionId, policy, cancellationToken);

        if (!CanView(log, session.Status, campaign, policy))
        {
            throw new ResourceNotFoundException(SessionLogLoading.Resource);
        }

        if (log.AuthorId != currentUser.Id)
        {
            throw new AccessDeniedException("Only the author changes a log.");
        }

        policy.EnsureCan(campaign.Members, PermissionFor(log.Kind));

        return campaign;
    }

    public static void EnsureCanWrite(SessionLogKind kind, Campaign campaign, IAuthorizationPolicy policy)
    {
        policy.EnsureCan(campaign.Members, PermissionFor(kind));

        if (kind != SessionLogKind.GameMaster && policy.RoleIn(campaign.Members) != CampaignRole.Player)
        {
            throw new AccessDeniedException("Only players write a diary, a summary or notes. A game master writes the log.");
        }
    }

    public async Task EnsureCharacterAsync(
        CharacterId? characterId, Campaign campaign, CancellationToken cancellationToken)
    {
        if (characterId is not { } id)
        {
            return;
        }

        var character = await characters.FindByIdAsync(id, cancellationToken);

        if (character is not { IsDeleted: false } || character.OwnerId != currentUser.Id || character.CampaignId != campaign.Id)
        {
            throw new ReferenceNotFoundException("A diary belongs to one of your own characters in this campaign.");
        }
    }

    private static CampaignPermission PermissionFor(SessionLogKind kind) =>
        kind == SessionLogKind.GameMaster ? CampaignPermission.EditContent : CampaignPermission.View;
}
