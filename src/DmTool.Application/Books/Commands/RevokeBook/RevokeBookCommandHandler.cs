using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Books.Commands.RevokeBook;

public sealed class RevokeBookCommandHandler(
    IUserRepository users,
    IBookLicenseRepository licenses,
    BookCatalog catalog,
    IAuthorizationPolicy policy)
    : ICommandHandler<RevokeBookCommand, BookOwnerResponse>
{
    public async ValueTask<BookOwnerResponse> Handle(RevokeBookCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var book = BookCatalog.Parse(command.BookId);
        var user = await users.FindByIdAsync(command.UserId, cancellationToken)
                   ?? throw new ResourceNotFoundException("user");

        await licenses.RemoveAsync(user.Id, book, cancellationToken);

        return (await licenses.ToOwnersAsync([user], catalog, cancellationToken))[0];
    }
}
