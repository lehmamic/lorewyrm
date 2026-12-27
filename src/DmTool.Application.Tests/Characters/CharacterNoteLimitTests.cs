using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Characters;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

// The TypeScript test note-limits.test.ts reads the same file
public sealed class CharacterNoteLimitTests
{
    private static readonly JsonElement Fixture = JsonDocument.Parse(File.ReadAllText(
        Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/note-length-cases.json"))).RootElement;

    private static readonly JsonElement[] Cases = [.. Fixture.GetProperty("cases").EnumerateArray()];

    public static TheoryData<string> Names => [.. Cases.Select(lengthCase => lengthCase.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void CountsTheStoredNotesLikeTheClient(string name)
    {
        var lengthCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        var play = lengthCase.GetProperty("play").GetRawText();

        var stored = CharacterPlay.StoredNotesLength(JsonNode.Parse(play)!.AsObject());

        Assert.Equal(lengthCase.GetProperty("storedLength").GetInt32(), stored);
    }

    [Fact]
    public void HasTheBudgetOfTheClient() =>
        Assert.Equal(
            CharacterPlay.NotesMaxStoredLength, Fixture.GetProperty("limits").GetProperty("storedTotal").GetInt32());
}
