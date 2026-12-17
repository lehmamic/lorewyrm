using System.Globalization;
using System.Text.RegularExpressions;
using Vogen;

namespace DmTool.Domain.RulePlugins;

[ValueObject<string>(comparison: ComparisonGeneration.Omit)]
public readonly partial struct ApiVersion
{
    public int Major => int.Parse(Value.Split('.')[0], NumberStyles.None, CultureInfo.InvariantCulture);

    public int Minor => int.Parse(Value.Split('.')[1], NumberStyles.None, CultureInfo.InvariantCulture);

    private static Validation Validate(string value) =>
        value is not null && ApiVersionPattern().IsMatch(value)
                          && value.Split('.').All(part => int.TryParse(part, NumberStyles.None, CultureInfo.InvariantCulture, out _))
            ? Validation.Ok
            : Validation.Invalid($"'{value}' is not a host API version (major.minor, major at least 1).");

    [GeneratedRegex(@"^[1-9]\d*\.(0|[1-9]\d*)$")]
    private static partial Regex ApiVersionPattern();
}
