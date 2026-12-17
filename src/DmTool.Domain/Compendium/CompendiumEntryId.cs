using System.Text.RegularExpressions;
using DmTool.Domain.RuleSystems;
using Vogen;

namespace DmTool.Domain.Compendium;

[ValueObject<string>]
public readonly partial struct CompendiumEntryId
{
    public RuleSystemId SystemId => RuleSystemId.From(Value.Split(':')[0]);

    public string Type => Value.Split(':')[1];

    public string Slug => Value.Split(':')[2];

    public static bool IsValid(string? value) => value is { Length: <= 200 } && IdPattern().IsMatch(value);

    private static Validation Validate(string value) =>
        IsValid(value)
            ? Validation.Ok
            : Validation.Invalid($"'{value}' is not a compendium entry id (<system>:<type>:<slug>).");

    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*:[a-z0-9]+(-[a-z0-9]+)*:[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex IdPattern();
}
