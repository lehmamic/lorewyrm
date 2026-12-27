using System.Text.Json.Nodes;
using DmTool.Application.Characters;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;

namespace DmTool.Application.Tests.Characters;

public sealed partial class CharacterPlayTests
{
    [Fact]
    public async Task APatchChangesOneNoteGroupAndNullRemovesIt()
    {
        var character = Finished();
        await PatchAsync(character, """{"notes":"Loose","noteGroups":{"debtors":"Ada","routes":"North"}}""");

        var changed = await PatchAsync(character, """{"noteGroups":{"routes":"South"}}""");
        AssertJson("""{"notes":"Loose","noteGroups":{"debtors":"Ada","routes":"South"}}""", changed.Play!);

        var removed = await PatchAsync(character, """{"noteGroups":{"debtors":null}}""");
        AssertJson("""{"notes":"Loose","noteGroups":{"routes":"South"}}""", removed.Play!);
    }

    [Fact]
    public async Task OverlappingSavesOfTwoNoteGroupsKeepBoth()
    {
        var character = Finished();
        _context.Characters.CompetingSaves.Enqueue(SavedMeanwhile(character, """{"noteGroups":{"debtors":"Ada"}}"""));

        var changed = await PatchAsync(character, """{"noteGroups":{"routes":"North"}}""");

        AssertJson("""{"noteGroups":{"debtors":"Ada","routes":"North"}}""", changed.Play!);
    }

    [Theory]
    [InlineData("routes", 20_001)]
    [InlineData("Salt Routes", 1)]
    [InlineData("-routes", 1)]
    public async Task ANoteGroupThatIsTooLongOrHasNoSlugIsRefused(string group, int length)
    {
        var character = Finished();

        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, GroupPatch(group, 'x', length)));

        Assert.Null(character.Play);
    }

    [Fact]
    public async Task AFullBudgetOfNotesLeavesRoomForTheOtherPlayValues()
    {
        var character = Finished();
        // 11 666 umlauts take 69 996 stored characters and the braces and the id of the group 14 more
        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, GroupPatch("a", 'ü', 11_666)));
        await PatchAsync(character, GroupPatch("a", 'ü', 11_665));

        var changed = await PatchAsync(
            character,
            """{"used":{"hitPoints":4},"inventory":{"robe":{"entry":"dnd-2024:item:robe","quantity":1,"equipped":false}}}""");

        Assert.Equal(4, JsonNode.Parse(changed.Play!)!["used"]!["hitPoints"]!.GetValue<int>());
        var refused = await Assert.ThrowsAsync<InvalidInputException>(() =>
            PatchAsync(character, """{"notes":"one more"}"""));
        Assert.Contains("Shorten a group", refused.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task NotesAboveTheBudgetCanOnlyShrinkAndEverythingElseStillSaves()
    {
        var character = Finished();
        // Stored before the budget existed
        character.ChangePlay($$$"""{"notes":"{{{new string('ü', 13_000)}}}","noteGroups":{"a":"yy"}}""", _context.Clock.Now);

        await PatchAsync(character, """{"used":{"hitPoints":4}}""");
        await PatchAsync(character, """{"noteGroups":{"a":"zz"}}""");
        var shorter = await PatchAsync(character, """{"noteGroups":{"a":"z"}}""");

        Assert.Equal("z", JsonNode.Parse(shorter.Play!)!["noteGroups"]!["a"]!.GetValue<string>());
        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, """{"noteGroups":{"a":"zz"}}"""));
    }

    private static string GroupPatch(string group, char letter, int length) =>
        new JsonObject
        {
            [CharacterPlay.NoteGroups] = new JsonObject { [group] = new string(letter, length) },
        }.ToJsonString();
}
