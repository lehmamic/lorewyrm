using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Testing;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class PackRollTablesTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/roll-table-cases.json"))).RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(tables => tables.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void ReadsTheSharedCasesLikeTheClient(string name)
    {
        var tables = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);

        Assert.Equal(
            tables.GetProperty("errors").EnumerateArray().Select(error => error.GetString()!),
            PluginPackReferences.Errors(tables));
    }
}
