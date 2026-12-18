using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Books.Commands.AssignBook;

public sealed record AssignBookCommand(UserId UserId, string BookId) : ICommand<BookOwnerResponse>;
