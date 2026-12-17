using System.Text.RegularExpressions;
using Vogen;

namespace DmTool.Domain.Compendium;

[ValueObject<string>]
public readonly partial struct ContentPackId
{
    private static Validation Validate(string value) =>
        value is not null && SlugPattern().IsMatch(value)
            ? Validation.Ok
            : Validation.Invalid("A content pack id is a lower-case slug.");

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex SlugPattern();
}
