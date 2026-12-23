using System.Globalization;
using System.Text.RegularExpressions;
using Vogen;

namespace DmTool.Domain.RulePlugins;

[ValueObject<string>(comparison: ComparisonGeneration.Omit)]
public readonly partial struct PluginVersion : IComparable<PluginVersion>
{
    private const string DevelopmentPrerelease = "dev";

    public int Major => Parts().Major;

    public int Minor => Parts().Minor;

    public int Patch => Parts().Patch;

    public string? Prerelease => Parts().Prerelease;

    public int MajorLine => Math.Max(Major, 1);

    public bool IsPrerelease => Prerelease is not null;

    public bool IsDevelopment => Prerelease?.Split('.')[0] == DevelopmentPrerelease;

    public int CompareTo(PluginVersion other)
    {
        var (major, minor, patch, prerelease) = Parts();
        var (otherMajor, otherMinor, otherPatch, otherPrerelease) = other.Parts();

        var core = (major, minor, patch).CompareTo((otherMajor, otherMinor, otherPatch));
        if (core != 0)
        {
            return core;
        }

        return (prerelease, otherPrerelease) switch
        {
            (null, null) => 0,
            (null, _) => 1,
            (_, null) => -1,
            _ => ComparePrerelease(prerelease, otherPrerelease),
        };
    }

    public static bool operator <(PluginVersion left, PluginVersion right) => left.CompareTo(right) < 0;

    public static bool operator >(PluginVersion left, PluginVersion right) => left.CompareTo(right) > 0;

    public static bool operator <=(PluginVersion left, PluginVersion right) => left.CompareTo(right) <= 0;

    public static bool operator >=(PluginVersion left, PluginVersion right) => left.CompareTo(right) >= 0;

    private (int Major, int Minor, int Patch, string? Prerelease) Parts()
    {
        var match = SemanticVersionPattern().Match(Value);

        return (
            Number(match.Groups["major"].Value),
            Number(match.Groups["minor"].Value),
            Number(match.Groups["patch"].Value),
            match.Groups["prerelease"].Success ? match.Groups["prerelease"].Value : null);
    }

    private static int ComparePrerelease(string left, string right)
    {
        var leftParts = left.Split('.');
        var rightParts = right.Split('.');

        for (var index = 0; index < Math.Min(leftParts.Length, rightParts.Length); index++)
        {
            var leftNumeric = int.TryParse(leftParts[index], NumberStyles.None, CultureInfo.InvariantCulture, out var leftNumber);
            var rightNumeric = int.TryParse(rightParts[index], NumberStyles.None, CultureInfo.InvariantCulture, out var rightNumber);

            var comparison = (leftNumeric, rightNumeric) switch
            {
                (true, true) => leftNumber.CompareTo(rightNumber),
                (true, false) => -1,
                (false, true) => 1,
                _ => string.CompareOrdinal(leftParts[index], rightParts[index]),
            };

            if (comparison != 0)
            {
                return comparison;
            }
        }

        return leftParts.Length.CompareTo(rightParts.Length);
    }

    private static int Number(string value) => int.Parse(value, NumberStyles.None, CultureInfo.InvariantCulture);

    private static Validation Validate(string value) =>
        value is not null && SemanticVersionPattern().Match(value) is { Success: true } match
                          && int.TryParse(match.Groups["major"].Value, NumberStyles.None, CultureInfo.InvariantCulture, out _)
                          && int.TryParse(match.Groups["minor"].Value, NumberStyles.None, CultureInfo.InvariantCulture, out _)
                          && int.TryParse(match.Groups["patch"].Value, NumberStyles.None, CultureInfo.InvariantCulture, out _)
            ? Validation.Ok
            : Validation.Invalid($"'{value}' is not a semantic version (major.minor.patch with an optional pre-release).");

    [GeneratedRegex(
        @"^(?<major>0|[1-9]\d*)\.(?<minor>0|[1-9]\d*)\.(?<patch>0|[1-9]\d*)(?:-(?<prerelease>[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$")]
    private static partial Regex SemanticVersionPattern();
}
