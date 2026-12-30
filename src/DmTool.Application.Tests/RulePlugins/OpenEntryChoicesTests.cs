using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Testing;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class OpenEntryChoicesTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/open-choice-cases.json"))).RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(openCase => openCase.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void ReadsTheSharedCasesLikeTheClient(string name)
    {
        var openCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);

        var character = openCase.GetProperty("character");
        var level = character.TryGetProperty("level", out var sent) ? sent.GetInt32() : 1;

        var open = PluginPackReferences.OpenEntryChoices(openCase.GetProperty("entry"), character, level);

        Assert.Equal(
            openCase.GetProperty("expected").EnumerateArray().Select(key => key.GetString()!),
            open.Select(choice => choice.Key));
    }
}
