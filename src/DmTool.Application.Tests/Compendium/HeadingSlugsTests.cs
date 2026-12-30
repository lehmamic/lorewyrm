using System.Text.Json;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Testing;

namespace DmTool.Application.Tests.Compendium;

public sealed class HeadingSlugsTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/heading-slug-cases.json"))).RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(headings => headings.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void ReadsTheSharedCasesLikeTheClient(string name)
    {
        var headings = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);

        Assert.Equal(
            headings.GetProperty("slugs").EnumerateArray().Select(slug => slug.GetString()!),
            HeadingSlugs.Of(headings.GetProperty("markdown").GetString()!));
    }
}
