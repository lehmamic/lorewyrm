using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;

namespace DmTool.Application.Invitations;

public sealed class Invitees(IUserRepository users, KnownPeople knownPeople)
{
    public async Task<Invitee> ResolveAsync(
        InviteeData data, IReadOnlyCollection<UserId> members, CancellationToken cancellationToken) =>
        data switch
        {
            { UserId: { } user, Email: null, Name: null } => await ResolveUserAsync(user, cancellationToken),
            { UserId: null, Email: { } email, Name: null } => await ResolveEmailAsync(email, members, cancellationToken),
            { UserId: null, Email: null, Name: { } name } => Invitee.ForName(name),
            _ => throw new DomainException("Invite a person by user, by email or by name."),
        };

    private async Task<Invitee> ResolveUserAsync(UserId user, CancellationToken cancellationToken) =>
        (await knownPeople.ListAsync(cancellationToken)).Contains(user)
            ? Invitee.ForUser(user)
            : throw new ResourceNotFoundException("user");

    private async Task<Invitee> ResolveEmailAsync(
        string email, IReadOnlyCollection<UserId> members, CancellationToken cancellationToken)
    {
        var invitee = Invitee.ForEmail(email);
        var existing = await users.FindByIdsAsync(members, cancellationToken);

        return existing.Any(user => user.Email is { } taken && Invitee.NormalizeEmail(taken) == invitee.Email)
            ? throw new DomainException("This person is already a member.")
            : invitee;
    }
}
