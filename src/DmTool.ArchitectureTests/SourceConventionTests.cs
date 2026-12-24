using System.Text.RegularExpressions;

namespace DmTool.ArchitectureTests;

public sealed partial class SourceConventionTests
{
    [Fact]
    public void NoXmlDocumentation() =>
        AssertNone(BackendSources.In(BackendSources.AllProjects()), XmlDocumentation(), "names and types say what the code does");

    [Fact]
    public void EveryTypeHasItsOwnFile()
    {
        var violations = BackendSources.In(BackendSources.AllProjects())
            .Where(file => TopLevelType().Matches(File.ReadAllText(file)).Select(match => match.Groups["name"].Value).Distinct().Count() > 1)
            .Select(Relative)
            .ToArray();

        Assert.True(violations.Length == 0, "Place every type in its own file: " + string.Join(", ", violations));
    }

    [Fact]
    public void DatesAndTimesAreNodaTime() =>
        AssertNone(
            BackendSources.In(BackendSources.ProductionProjects),
            SystemDate(),
            "use NodaTime and convert at the edge of a library");

    [Fact]
    public void TheCurrentTimeComesFromTheInjectedClock() =>
        AssertNone(
            BackendSources.In(BackendSources.ProductionProjects)
                .Where(file => !file.EndsWith("ServiceCollectionExtensions.cs", StringComparison.Ordinal)),
            SystemClock(),
            "inject IClock");

    [Fact]
    public void QueriesAgainstMongoAreTyped() =>
        AssertNone(
            BackendSources.In("DmTool.Infrastructure"),
            RawBsonFilter(),
            "use LINQ or the typed builders of the MongoDB driver");

    [Fact]
    public void OnlyTheApplicationGeneratesTheMediator()
    {
        var projects = Directory.EnumerateFiles(BackendSources.Root, "*.csproj", SearchOption.AllDirectories)
            .Where(file => File.ReadAllText(file).Contains("Mediator.SourceGenerator", StringComparison.Ordinal))
            .Select(file => Path.GetFileNameWithoutExtension(file));

        Assert.Equal(["DmTool.Application"], projects);
    }

    private static void AssertNone(IEnumerable<string> files, Regex forbidden, string advice)
    {
        var violations = files
            .SelectMany(file => File.ReadLines(file)
                .Select((line, index) => (Line: line, Number: index + 1))
                .Where(entry => forbidden.IsMatch(entry.Line))
                .Select(entry => $"{Relative(file)}:{entry.Number}"))
            .ToArray();

        Assert.True(violations.Length == 0, $"Found in {string.Join(", ", violations)}. Instead: {advice}.");
    }

    private static string Relative(string file) => Path.GetRelativePath(BackendSources.Root, file);

    [GeneratedRegex(@"^\s*///")]
    private static partial Regex XmlDocumentation();

    [GeneratedRegex(
        @"^(?:(?:public|internal|file|static|sealed|abstract|readonly|partial|ref) )*(?:class|record struct|record|struct|interface|enum) (?<name>\w+)",
        RegexOptions.Multiline)]
    private static partial Regex TopLevelType();

    [GeneratedRegex(@"\b(?:DateTime|DateTimeOffset|DateOnly|TimeOnly|TimeProvider)\b(?!Zone)")]
    private static partial Regex SystemDate();

    [GeneratedRegex(@"BsonDocument\.Parse|JsonFilterDefinition|""\{\s*(?:\\""|'|\$)")]
    private static partial Regex RawBsonFilter();

    [GeneratedRegex(@"\bSystemClock\b")]
    private static partial Regex SystemClock();
}
