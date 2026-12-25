using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Testing;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class IconPathTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/icon-path-cases.json"))).RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(pathCase => pathCase.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void ReadsTheSharedCasesLikeTheClient(string name)
    {
        var pathCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);

        Assert.Equal(
            pathCase.GetProperty("valid").GetBoolean(),
            IconPath.IsValid(pathCase.GetProperty("path").GetString()!));
    }
}
