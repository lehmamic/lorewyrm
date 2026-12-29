namespace DmTool.Domain.Notifications;

public static class NotificationMails
{
    public static bool HasMail(this NotificationKind kind) => kind != NotificationKind.DateProposed && Enum.IsDefined(kind);
}
