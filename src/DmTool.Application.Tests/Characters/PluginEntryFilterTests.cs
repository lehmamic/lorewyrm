using System.Text.Json;
using DmTool.Application.Characters;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

public sealed class PluginEntryFilterTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
                Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/entry-filter-cases.json")))
            .RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(filterCase => filterCase.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void ReadsTheSharedCasesLikeTheClient(string name)
    {
        var filterCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        var entry = filterCase.GetProperty("entry");
        string[] tags = entry.TryGetProperty("tags", out var listed)
            ? [.. listed.EnumerateArray().Select(tag => tag.GetString()!)]
            : [];

        var matches = PluginEntryFilter.Parse(filterCase.GetProperty("filter"))
            .Matches(entry.GetProperty("id").GetString()!, entry.GetProperty("type").GetString()!, tags);

        Assert.Equal(filterCase.GetProperty("matches").GetBoolean(), matches);
    }
}
