using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Users;
using Mediator;
using NodaTime;

namespace DmTool.Application.Users.Commands.ProvisionUser;

[AllowWithoutResourceAuthorization("Runs for every signed-in caller and only touches the caller's own user.")]
public sealed class ProvisionUserCommandHandler(IUserRepository users, IClock clock)
    : ICommandHandler<ProvisionUserCommand, UserId>
{
    public async ValueTask<UserId> Handle(ProvisionUserCommand command, CancellationToken cancellationToken)
    {
        var existing = await users.FindBySubjectAsync(command.Subject, cancellationToken);

        if (existing is null)
        {
            var provisioned = User.Provision(
                command.Subject, command.DisplayName, command.Email, clock.GetCurrentInstant());

            try
            {
                await users.AddAsync(provisioned, cancellationToken);
                return provisioned.Id;
            }
            catch (DuplicateUserException)
            {
                existing = await users.FindBySubjectAsync(command.Subject, cancellationToken)
                           ?? throw new InvalidOperationException(
                               "The user was reported as duplicate but cannot be found by its subject.");
            }
        }

        if (existing.SyncFromIdentityProvider(command.DisplayName, command.Email, clock.GetCurrentInstant()))
        {
            await users.UpdateAsync(existing, cancellationToken);
        }

        return existing.Id;
    }
}
