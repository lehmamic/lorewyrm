using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Notifications;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Characters.Secrets;

public sealed partial class CharacterSecretNotifier(
    INotificationRepository notifications,
    ICurrentUser currentUser,
    IClock clock,
    ILogger<CharacterSecretNotifier> logger)
{
    // The release is already saved, so neither a failure nor a disconnected client may stop its news
    public async Task NotifyAsync(CharacterSecret secret, Campaign campaign)
    {
        var now = clock.GetCurrentInstant();
        Notification[] created =
        [
            .. campaign.Members.GameMasters
                .Where(recipient => recipient != currentUser.Id)
                .Select(recipient => Notification.CreateForSecret(
                    recipient, campaign.Id, new NotificationSecret(secret.CharacterId, secret.Id), currentUser.Id, now)),
        ];

        if (created.Length == 0)
        {
            return;
        }

        try
        {
            await notifications.AddAsync(created, CancellationToken.None);
        }
        catch (Exception exception)
        {
            LogNotificationsFailed(logger, exception);
        }
    }

    public Task RemoveAsync(IReadOnlyCollection<CharacterSecretId> secrets, CancellationToken cancellationToken) =>
        notifications.RemoveForSecretsAsync(secrets, cancellationToken);

    [LoggerMessage(Level = LogLevel.Error, Message = "The notifications for a released secret could not be saved.")]
    private static partial void LogNotificationsFailed(ILogger logger, Exception exception);
}
