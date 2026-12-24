using System.Text.RegularExpressions;
using DmTool.Domain.RuleSystems;
using Vogen;

namespace DmTool.Domain.RulePlugins;

[ValueObject<string>]
public readonly partial struct RulePluginId
{
    public PluginVersion Version => PluginVersion.From(Value[(Value.IndexOf('@', StringComparison.Ordinal) + 1)..]);

    public static RulePluginId For(RuleSystemId systemId, PluginVersion version) => From($"{systemId.Value}@{version.Value}");

    private static Validation Validate(string value) =>
        value is not null && IdPattern().IsMatch(value)
            ? Validation.Ok
            : Validation.Invalid("A rule plugin id is <rule system id>@<version>.");

    [GeneratedRegex(@"^[a-z0-9]+(-[a-z0-9]+)*@\S+$")]
    private static partial Regex IdPattern();
}
