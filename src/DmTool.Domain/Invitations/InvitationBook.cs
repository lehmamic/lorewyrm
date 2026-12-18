using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Invitations;

public sealed class InvitationBook<TInvitation>
    where TInvitation : Invitation
{
    private readonly List<TInvitation> _open;
    private readonly List<WithdrawnInvitation<TInvitation>> _withdrawn;

    private InvitationBook(
        IEnumerable<TInvitation> open, IEnumerable<WithdrawnInvitation<TInvitation>> withdrawn)
    {
        _open = [.. open];
        _withdrawn = [.. withdrawn];
    }

    public IReadOnlyList<TInvitation> Open => _open;

    public IReadOnlyList<WithdrawnInvitation<TInvitation>> Withdrawn => _withdrawn;

    public static InvitationBook<TInvitation> Empty() => new([], []);

    public static InvitationBook<TInvitation> Restore(
        IEnumerable<TInvitation> open, IEnumerable<WithdrawnInvitation<TInvitation>> withdrawn) =>
        new(open, withdrawn);

    public TInvitation? FindOpen(InvitationToken token) => _open.Find(invitation => invitation.Token == token);

    internal void Add(TInvitation invitation, Instant now)
    {
        DropExpired(now);
        EnsureRoomFor(invitation);
        _open.Add(invitation);
    }

    internal void Withdraw(InvitationId id, Instant now)
    {
        DropExpired(now);
        var invitation = _open.Find(open => open.Id == id)
                         ?? throw new DomainException("This invitation is no longer open.");

        _open.Remove(invitation);
        _withdrawn.Add(new WithdrawnInvitation<TInvitation>(invitation, now));
    }

    internal void PutBack(InvitationId id, Func<UserId, bool> isMember, Instant now)
    {
        DropExpired(now);
        var withdrawn = _withdrawn.Find(entry => entry.Invitation.Id == id)
                        ?? throw new DomainException("This invitation can no longer be restored.");

        if (withdrawn.Invitation.Invitee.UserId is { } user && isMember(user))
        {
            throw new DomainException("This person is already a member.");
        }

        EnsureRoomFor(withdrawn.Invitation);
        _withdrawn.Remove(withdrawn);
        _open.Add(withdrawn.Invitation);
    }

    internal TInvitation Take(InvitationToken token, UserId user, bool isMember, Instant now)
    {
        DropExpired(now);

        if (FindOpen(token) is not { } invitation || !invitation.Invitee.MayAccept(user))
        {
            throw new DomainException("This invitation is no longer open.");
        }

        if (isMember)
        {
            throw new DomainException("You are already a member.");
        }

        _open.Remove(invitation);
        return invitation;
    }

    internal void DropAllFor(UserId user, string? email)
    {
        var normalized = email is null ? null : Invitee.NormalizeEmail(email);
        _open.RemoveAll(invitation => invitation.Invitee.IsAddressedTo(user, normalized));
        _withdrawn.RemoveAll(entry => entry.Invitation.Invitee.IsAddressedTo(user, normalized));
    }

    private void EnsureRoomFor(TInvitation invitation)
    {
        if (_open.Exists(open => open.Invitee.IsSamePerson(invitation.Invitee)))
        {
            throw new DomainException("This person already has an open invitation.");
        }

        if (_open.Count >= MembershipLimits.MaxOpenInvitations)
        {
            throw new DomainException($"There can be at most {MembershipLimits.MaxOpenInvitations} open invitations.");
        }
    }

    private void DropExpired(Instant now) =>
        _withdrawn.RemoveAll(entry => !MembershipLimits.CanUndo(entry.WithdrawnAt, now));
}
