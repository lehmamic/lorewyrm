using Vogen;

namespace DmTool.Domain.Notifications;

[ValueObject<Guid>]
public readonly partial struct NotificationId
{
    public static NotificationId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A notification id must not be empty.") : Validation.Ok;
}
