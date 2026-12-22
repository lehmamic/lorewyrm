using System.Text.Json;
using DmTool.Application.Compendium;
using DmTool.Testing;

namespace DmTool.Application.Tests.Compendium;

public sealed class RarityDefinitionTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Repository.Root, "src/packages/system-api/fixtures/rarity-cases.json"))).RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(rarityCase => rarityCase.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void ReadsTheSharedCasesLikeTheClient(string name)
    {
        var rarityCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        var data = rarityCase.GetProperty("data");
        var expected = rarityCase.GetProperty("expected");

        var rarity = RarityDefinition.Parse(rarityCase.GetProperty("pack").GetRawText())
            ?.Find(data.ValueKind == JsonValueKind.Null ? null : data.GetRawText());

        Assert.Equal(
            expected.ValueKind == JsonValueKind.Null
                ? null
                : (expected.GetProperty("level").GetInt32(), expected.GetProperty("name").GetString()!),
            rarity is null ? ((int, string)?)null : (rarity.Level, rarity.Name.Resolve("en", "en").Text));
    }
}
