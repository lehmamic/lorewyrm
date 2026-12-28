using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;

namespace DmTool.Application.Sessions.Logs;

public sealed class SessionLogResponses(
    IUserRepository users,
    ICharacterRepository characters,
    SessionLogAccess access,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy)
{
    public async Task<SessionLogResponse> CreateAsync(
        SessionLog log, Campaign campaign, CancellationToken cancellationToken) =>
        (await CreateAsync([log], campaign, cancellationToken))[0];

    public async Task<IReadOnlyList<SessionLogResponse>> CreateAsync(
        IReadOnlyList<SessionLog> logs, Campaign campaign, CancellationToken cancellationToken, bool asPlayers = false)
    {
        if (logs.Count == 0)
        {
            return [];
        }

        var people = await LoadPeopleAsync(logs, cancellationToken);

        var isGameMaster = policy.RoleIn(campaign.Members) == CampaignRole.GameMaster;

        return [.. logs.Select(Create)];

        SessionLogResponse Create(SessionLog log)
        {
            var secret = (asPlayers ? null : policy.Reveal(log.Secret, campaign.Members)) ?? log.ReleasedSecret;
            var visibleSecret = string.IsNullOrEmpty(secret) ? null : secret;

            return log.ToResponse(
                people.AuthorOf(log),
                people.CharacterOf(log),
                visibleSecret,
                visibleSecret is null ? null : log.IsSecretReleased,
                access.CanChange(log, campaign, policy),
                log.IsByGameMaster && !isGameMaster ? null : log.UpdatedAt);
        }
    }

    public async Task<SessionLogPeople> LoadPeopleAsync(
        IReadOnlyCollection<SessionLog> logs, CancellationToken cancellationToken)
    {
        UserId[] authorIds = [.. logs.Select(log => log.AuthorId).Distinct()];
        CharacterId[] characterIds = [.. logs.Select(log => log.CharacterId).OfType<CharacterId>().Distinct()];
        var authorsById = authorIds.Length == 0
            ? []
            : (await users.FindByIdsAsync(authorIds, cancellationToken)).ToDictionary(user => user.Id);
        var charactersById = characterIds.Length == 0
            ? []
            : (await characters.FindByIdsAsync(characterIds, cancellationToken)).ToDictionary(character => character.Id);

        return new SessionLogPeople(authorsById, charactersById, currentUser.Id);
    }
}
