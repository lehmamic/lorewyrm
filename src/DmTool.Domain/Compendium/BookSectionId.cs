using System.Text.RegularExpressions;
using Vogen;

namespace DmTool.Domain.Compendium;

[ValueObject<string>]
public readonly partial struct BookSectionId
{
    public BookId BookId => BookId.From(string.Join(':', Value.Split(':')[..2]));

    public string Chapter => Value.Split(':')[2];

    public string Section => Value.Split(':')[3];

    public static BookSectionId Of(BookId book, string chapter, string section) => From($"{book.Value}:{chapter}:{section}");

    private static Validation Validate(string value) =>
        value is { Length: <= 400 } && IdPattern().IsMatch(value)
            ? Validation.Ok
            : Validation.Invalid($"'{value}' is not a book section id (<system>:<source>:<chapter>:<section>).");

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*(:[a-z0-9]+(-[a-z0-9]+)*){3}$")]
    private static partial Regex IdPattern();
}
