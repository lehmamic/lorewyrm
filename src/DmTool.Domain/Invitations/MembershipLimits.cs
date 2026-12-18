using NodaTime;

namespace DmTool.Domain.Invitations;

public static class MembershipLimits
{
    public const int MaxOpenInvitations = 50;

    public static readonly Duration UndoWindow = Duration.FromMinutes(10);

    public static bool CanUndo(Instant removedAt, Instant now) => now - removedAt <= UndoWindow;
}
