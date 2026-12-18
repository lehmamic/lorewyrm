using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Books.Commands.RevokeBook;

public sealed record RevokeBookCommand(UserId UserId, string BookId) : ICommand<BookOwnerResponse>;
