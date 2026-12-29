namespace DmTool.Domain.Notifications;

public static class NotificationMails
{
    public static bool HasMail(this NotificationKind kind) =>
        kind is not (NotificationKind.DateProposed or NotificationKind.SecretReleased) && Enum.IsDefined(kind);
}
