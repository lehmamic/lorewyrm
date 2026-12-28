using Mediator;

namespace DmTool.Application.Books.Queries.ListBooks;

public sealed record ListBooksQuery(string Locale = "en", bool IncludeOpen = false, bool IncludeText = false)
    : IQuery<IReadOnlyList<BookResponse>>;
