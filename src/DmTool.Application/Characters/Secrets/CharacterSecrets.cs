using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Characters.Secrets;

public sealed class CharacterSecrets(
    ICharacterSecretRepository secrets,
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterSecretNotifier notifier,
    ICurrentUser currentUser,
    IClock clock)
{
    private const string Resource = "character secret";

    public async Task<IReadOnlyList<CharacterSecretResponse>> ListAsync(
        Character character, Campaign? campaign, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var isGameMaster = campaign is not null && policy.RoleIn(campaign.Members) == CampaignRole.GameMaster;

        return
        [
            .. (await secrets.ListByCharacterAsync(character.Id, cancellationToken))
                .Where(secret => policy.IsCurrentUser(secret.AuthorId) || (isGameMaster && secret.IsReleasedIn(character)))
                .Select(secret => Describe(secret, character, campaign, policy)),
        ];
    }

    public async Task<CharacterSecretResponse> CreateAsync(
        CharacterId characterId,
        CharacterSecretContent content,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(characterId, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(character, policy, cancellationToken);
        if (!access.IsOwner(character))
        {
            throw new AccessDeniedException("Only the player of a character writes its secrets.");
        }

        var secret = CharacterSecret.Create(character.Id, currentUser.Id, content, clock.GetCurrentInstant());
        await EnsureHasRoomAsync(character.Id, secret.AuthorId, cancellationToken);
        await secrets.AddAsync(secret, cancellationToken);

        return Describe(secret, character, campaign, policy);
    }

    public async Task<CharacterSecretResponse> ChangeAsync(
        CharacterSecretId id,
        CharacterSecretContent content,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        var (secret, character, campaign) = await LoadOwnAsync(id, policy, cancellationToken);

        secret.Change(content, clock.GetCurrentInstant());
        await secrets.UpdateAsync(secret, cancellationToken);

        return Describe(secret, character, campaign, policy);
    }

    public async Task<CharacterSecretResponse> ReleaseAsync(
        CharacterSecretId id, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var (secret, character, campaign) = await LoadOwnAsync(id, policy, cancellationToken);
        if (!access.IsOwner(character))
        {
            throw new InvalidInputException("Only the current player of the character releases a secret.");
        }

        if (campaign is null)
        {
            throw new InvalidInputException("The character does not play in a campaign.");
        }

        if (secret.IsDeleted || !secret.IsReleasedIn(character))
        {
            secret.ReleaseIn(character, clock.GetCurrentInstant());
            await secrets.UpdateAsync(secret, cancellationToken);
            await notifier.NotifyAsync(secret, campaign);
        }

        return Describe(secret, character, campaign, policy);
    }

    public async Task<CharacterSecretResponse> WithdrawAsync(
        CharacterSecretId id, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var (secret, character, campaign) = await LoadOwnAsync(id, policy, cancellationToken);

        await EndReleaseAsync(secret, cancellationToken);

        return Describe(secret, character, campaign, policy);
    }

    public async Task DeleteAsync(CharacterSecretId id, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var (secret, _, _) = await LoadOwnAsync(id, policy, cancellationToken);

        secret.Delete(clock.GetCurrentInstant());
        await notifier.RemoveAsync([secret.Id], cancellationToken);
        await secrets.UpdateAsync(secret, cancellationToken);
    }

    public async Task<CharacterSecretResponse> RestoreAsync(
        CharacterSecretId id, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        var (secret, character, campaign) = await LoadOwnAsync(id, policy, cancellationToken);

        if (secret.IsDeleted)
        {
            await EnsureHasRoomAsync(character.Id, secret.AuthorId, cancellationToken);
            secret.Restore(clock.GetCurrentInstant());
            await secrets.UpdateAsync(secret, cancellationToken);

            if (campaign is not null && secret.IsReleasedIn(character))
            {
                await notifier.NotifyAsync(secret, campaign);
            }
        }

        return Describe(secret, character, campaign, policy);
    }

    public async Task EndReleasesAsync(CharacterId characterId, CancellationToken cancellationToken)
    {
        foreach (var secret in await secrets.ListReleasedWithDeletedAsync(characterId, cancellationToken))
        {
            await EndReleaseAsync(secret, cancellationToken);
        }
    }

    // The copy is already saved, so a disconnected client does not stop its secrets
    public async Task CopyOwnAsync(Character source, CharacterId copyId, IAuthorizationPolicy policy)
    {
        foreach (var secret in await secrets.ListByCharacterAsync(source.Id, CancellationToken.None))
        {
            if (policy.IsCurrentUser(secret.AuthorId))
            {
                await secrets.AddAsync(secret.CopyTo(copyId), CancellationToken.None);
            }
        }
    }

    // Only after the character is saved as deleted, so that a failure never lets the secrets of a living one expire
    public Task ExpireWithAsync(Character character) =>
        secrets.SetCharacterDeletedAtAsync(character.Id, character.DeletedAt, CancellationToken.None);

    // Only before the character is saved as restored, for the same reason
    public Task KeepAsync(CharacterId characterId, CancellationToken cancellationToken) =>
        secrets.SetCharacterDeletedAtAsync(characterId, null, cancellationToken);

    // Decided on every read, because a notification can outlive the release
    public async Task<IReadOnlyList<NotificationId>> FilterReleasedAsync(
        IReadOnlyList<Notification> found,
        IReadOnlyDictionary<CampaignId, Campaign> campaigns,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        (NotificationId Id, CampaignId CampaignId, NotificationSecret Secret)[] forGameMaster =
        [
            .. from notification in found
            where notification.Secret is not null
                  && campaigns.TryGetValue(notification.CampaignId, out var campaign)
                  && policy.RoleIn(campaign.Members) == CampaignRole.GameMaster
            select (notification.Id, notification.CampaignId, notification.Secret),
        ];
        if (forGameMaster.Length == 0)
        {
            return [];
        }

        CharacterSecretId[] secretIds = [.. forGameMaster.Select(notification => notification.Secret.CharacterSecretId).Distinct()];
        CharacterId[] characterIds = [.. forGameMaster.Select(notification => notification.Secret.CharacterId).Distinct()];
        var secretsById = (await secrets.FindByIdsAsync(secretIds, cancellationToken)).ToDictionary(secret => secret.Id);
        var charactersById = (await characters.FindByIdsAsync(characterIds, cancellationToken))
            .ToDictionary(character => character.Id);

        return
        [
            .. from notification in forGameMaster
            where secretsById.TryGetValue(notification.Secret.CharacterSecretId, out var secret)
                  && charactersById.TryGetValue(notification.Secret.CharacterId, out var character)
                  && !secret.IsDeleted
                  && character.CampaignId == notification.CampaignId
                  && secret.IsReleasedIn(character)
            select notification.Id,
        ];
    }

    private async Task<(CharacterSecret Secret, Character Character, Campaign? Campaign)> LoadOwnAsync(
        CharacterSecretId id, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        if (await secrets.FindByIdAsync(id, cancellationToken) is not { } secret
            || !policy.IsCurrentUser(secret.AuthorId)
            || await characters.FindByIdAsync(secret.CharacterId, cancellationToken) is not { IsDeleted: false } character)
        {
            throw new ResourceNotFoundException(Resource);
        }

        return (secret, character, await access.FindLiveCampaignAsync(character, cancellationToken));
    }

    // A notification that outlives the release would tell the game master about a private secret
    private async Task EndReleaseAsync(CharacterSecret secret, CancellationToken cancellationToken)
    {
        await notifier.RemoveAsync([secret.Id], cancellationToken);
        secret.EndRelease(clock.GetCurrentInstant());
        await secrets.UpdateAsync(secret, cancellationToken);
    }

    private async Task EnsureHasRoomAsync(CharacterId characterId, UserId authorId, CancellationToken cancellationToken)
    {
        if (await secrets.CountAsync(characterId, authorId, cancellationToken) >= CharacterSecret.MaxPerAuthor)
        {
            throw new InvalidInputException($"A character has at most {CharacterSecret.MaxPerAuthor} secrets.");
        }
    }

    private CharacterSecretResponse Describe(
        CharacterSecret secret, Character character, Campaign? campaign, IAuthorizationPolicy policy)
    {
        var isAuthor = policy.IsCurrentUser(secret.AuthorId);

        return new CharacterSecretResponse(
            secret.Id.Value,
            secret.Content,
            campaign is not null && secret.IsReleasedIn(character),
            isAuthor,
            isAuthor && campaign is not null && access.IsOwner(character));
    }
}
