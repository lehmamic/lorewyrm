using Mediator;

namespace DmTool.Application.Books.Queries.ListBooks;

public sealed record ListBooksQuery(string Locale = "en", bool IncludeOpen = false) : IQuery<IReadOnlyList<BookResponse>>;
