using System.Text.RegularExpressions;
using Vogen;

namespace DmTool.Domain.RuleSystems;

[ValueObject<string>]
public readonly partial struct RuleSystemId
{
    private static Validation Validate(string value) =>
        SlugPattern().IsMatch(value) ? Validation.Ok : Validation.Invalid("A rule system id is a lower-case slug.");

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex SlugPattern();
}
