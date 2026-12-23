using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Compendium;
using Mediator;
using NodaTime;

namespace DmTool.Application.Books.Commands.AssignBook;

public sealed class AssignBookCommandHandler(
    IUserRepository users,
    IBookLicenseRepository licenses,
    BookCatalog catalog,
    IAuthorizationPolicy policy,
    ICurrentUser currentUser,
    IClock clock)
    : ICommandHandler<AssignBookCommand, BookOwnerResponse>
{
    public async ValueTask<BookOwnerResponse> Handle(AssignBookCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var book = BookCatalog.Parse(command.BookId);
        var user = await users.FindByIdAsync(command.UserId, cancellationToken)
                   ?? throw new ResourceNotFoundException("user");
        await catalog.EnsureKnownAsync(book, cancellationToken);

        await licenses.AddAsync(
            BookLicense.Assign(user.Id, book, currentUser.Id, clock.GetCurrentInstant()), cancellationToken);

        return (await licenses.ToOwnersAsync([user], catalog, cancellationToken))[0];
    }
}
