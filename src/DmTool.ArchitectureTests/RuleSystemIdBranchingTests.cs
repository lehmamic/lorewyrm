using System.Reflection;
using System.Text.RegularExpressions;
using DmTool.Domain.RuleSystems;

namespace DmTool.ArchitectureTests;

public sealed partial class RuleSystemIdBranchingTests
{
    private const string CatalogFile = "RuleSystemCatalog.cs";

    private static readonly string[] ScannedProjects =
        ["DmTool.Domain", "DmTool.Application", "DmTool.Infrastructure", "DmTool.Server"];

    private static readonly string[] SystemIds =
        [.. RuleSystemCatalog.All.Select(system => system.Id.Value), "shadowrun-6", "v2-demo"];

    private static readonly string[] CatalogConstants =
    [
        .. typeof(RuleSystemCatalog).GetFields(BindingFlags.Public | BindingFlags.Static)
            .Where(field => field.FieldType == typeof(RuleSystemId))
            .Select(field => field.Name),
    ];

    [Fact]
    public void FindsTheSourcesAndTheCatalogIds()
    {
        Assert.NotEmpty(Sources());
        Assert.Contains("dnd-2024", SystemIds);
        Assert.NotEmpty(CatalogConstants);
    }

    [Fact]
    public void NoCodeBranchesOnARuleSystemId()
    {
        var violations = Sources()
            .Where(file => !string.Equals(Path.GetFileName(file), CatalogFile, StringComparison.Ordinal))
            .SelectMany(file => Violations(file, File.ReadAllText(file)))
            .ToArray();

        Assert.True(
            violations.Length == 0,
            "Rule system specifics belong in the plugin, not in the backend. Found system ids in: "
            + string.Join(", ", violations));
    }

    private static IEnumerable<string> Violations(string file, string source)
    {
        var name = Path.GetRelativePath(SourceRoot(), file);

        foreach (Match literal in StringLiteral().Matches(source))
        {
            if (SystemIds.Contains(literal.Groups["text"].Value, StringComparer.Ordinal))
            {
                yield return $"{name} (\"{literal.Groups["text"].Value}\")";
            }
        }

        foreach (Match reference in CatalogReference().Matches(source))
        {
            if (CatalogConstants.Contains(reference.Groups["member"].Value, StringComparer.Ordinal))
            {
                yield return $"{name} (RuleSystemCatalog.{reference.Groups["member"].Value})";
            }
        }
    }

    private static string[] Sources() =>
    [
        .. ScannedProjects
            .Select(project => Path.Combine(SourceRoot(), project))
            .SelectMany(directory => Directory.EnumerateFiles(directory, "*.cs", SearchOption.AllDirectories))
            .Where(file => !file.Split(Path.DirectorySeparatorChar).Any(part => part is "bin" or "obj")),
    ];

    private static string SourceRoot()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "DmTool.slnx")))
            {
                return directory.FullName;
            }
        }

        throw new InvalidOperationException("DmTool.slnx not found above the test output directory.");
    }

    [GeneratedRegex("\"(?<text>(?:[^\"\\\\\\r\\n]|\\\\.)*)\"")]
    private static partial Regex StringLiteral();

    [GeneratedRegex(@"\bRuleSystemCatalog\s*\.\s*(?<member>[A-Za-z_][A-Za-z0-9_]*)")]
    private static partial Regex CatalogReference();
}
