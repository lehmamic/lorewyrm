using System.Text.RegularExpressions;
using DmTool.Domain.RuleSystems;
using Vogen;

namespace DmTool.Domain.Compendium;

[ValueObject<string>]
public readonly partial struct BookId
{
    public RuleSystemId SystemId => RuleSystemId.From(Value.Split(':')[0]);

    public string Source => Value.Split(':')[1];

    public static BookId Of(RuleSystemId system, string source) => From($"{system.Value}:{source}");

    private static Validation Validate(string value) =>
        value is { Length: <= 200 } && IdPattern().IsMatch(value)
            ? Validation.Ok
            : Validation.Invalid($"'{value}' is not a book id (<system>:<source>).");

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*:[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex IdPattern();
}
