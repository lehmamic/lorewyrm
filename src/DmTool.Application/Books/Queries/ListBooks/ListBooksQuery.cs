using Mediator;

namespace DmTool.Application.Books.Queries.ListBooks;

public sealed record ListBooksQuery(string Locale = "en") : IQuery<IReadOnlyList<BookResponse>>;
