using DmTool.Application.Characters.Commands.ChangeCharacterPlayValues;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Testing;
using static DmTool.Application.Tests.Characters.CharacterPlayToolsFixture;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterPlayValuesTests
{
    private readonly CharacterPlayToolsFixture _fixture = new();

    [Fact]
    public async Task ResourcesAreStoredAsUsedAndAFullOneIsRemoved()
    {
        var character = _fixture.Finished();

        var hurt = await _fixture.ValuesAsync(character, command => command with { Resources = Of(("hits", 9)) });
        Assert.Equal("""{"used":{"hits":3}}""", character.Play);
        var healed = await _fixture.ValuesAsync(character, command => command with { Resources = Of(("hits", 12)) });

        Assert.Equal(("12", "9"), (Assert.Single(hurt.Changed).Before, hurt.Changed[0].After));
        Assert.Equal(("9", "12"), (Assert.Single(healed.Changed).Before, healed.Changed[0].After));
        Assert.Equal("""{"used":{}}""", character.Play);
    }

    [Theory]
    [InlineData("hits", 13)]
    [InlineData("hits", -1)]
    [InlineData("rage", 1)]
    public async Task AResourceOutsideItsRangeIsRefused(string key, int remaining)
    {
        var character = _fixture.Finished();

        await Assert.ThrowsAsync<InvalidInputException>(
            () => _fixture.ValuesAsync(character, command => command with { Resources = Of((key, remaining)) }));

        Assert.Null(character.Play);
    }

    [Theory]
    [InlineData("guard", 15, "is not a value a player tracks")]
    [InlineData("hits.max", 20, "is not a value a player tracks")]
    [InlineData("spark", 2, "is from 0 to 1")]
    [InlineData("xp", -1, "is not negative")]
    public async Task OnlyWhatAPlayerTracksIsSet(string key, int value, string reason)
    {
        var character = _fixture.Finished();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(() => _fixture.ValuesAsync(
            character, command => command with { Values = new Dictionary<string, int?> { [key] = value } }));

        Assert.Contains(reason, refused.Message, StringComparison.Ordinal);
        Assert.Null(character.Play);
    }

    [Fact]
    public async Task AnItemOfABookTheReaderMayNotReadKeepsItsName()
    {
        var character = _fixture.Finished();
        character.ChangePlay($$"""{"inventory": {"ledger": {"entry": "{{Ledger}}", "quantity": 1} } }""", WorldFactory.CreatedAt);

        var item = Assert.Single((await _fixture.GetAsync(character)).Items);

        Assert.Equal((Ledger, "Ledger"), (item.EntryId, item.Name));
    }

    [Fact]
    public async Task ValuesConditionsAndNotesChangeTogether()
    {
        var character = _fixture.Finished();

        var changed = await _fixture.ValuesAsync(character, command => command with
        {
            Values = new Dictionary<string, int?> { ["coins"] = 0, ["spark"] = 1, ["hits.temp"] = 4 },
            Conditions = Of((Dazed, 2)),
            Notes = "Owes a favour",
            NoteGroups = new Dictionary<string, string> { ["diary"] = "Rain." },
        });

        var play = await _fixture.GetAsync(character);
        Assert.Equal(("Dazed", 2), (Assert.Single(play.Conditions).Name, play.Conditions[0].Level));
        Assert.Equal("Owes a favour", play.Notes);
        Assert.Equal("Rain.", Assert.Single(play.NoteGroups).Text);
        Assert.Equal(1, play.Values.Single(value => value.Key == "spark").Value);
        Assert.Equal(0, play.Values.Single(value => value.Key == "coins").Value);
        Assert.Equal(6, changed.Changed.Count);
        Assert.Equal(
            [("notes", null, "changed, 13 characters"), ("notes.diary", null, "changed, 5 characters")],
            changed.Changed.Where(change => change.Key.StartsWith("notes", StringComparison.Ordinal))
                .Select(change => (change.Key, change.Before, change.After)));

        await _fixture.ValuesAsync(character, command => command with
        {
            Values = new Dictionary<string, int?> { ["spark"] = 0 },
            Conditions = Of((Dazed, 0)),
            Notes = "",
        });

        var cleared = await _fixture.GetAsync(character);
        Assert.Empty(cleared.Conditions);
        Assert.Empty(cleared.Notes);
        Assert.Null(cleared.Values.Single(value => value.Key == "spark").Value);
    }

    [Theory]
    [InlineData(Dazed, 4)]
    [InlineData(Coat, 1)]
    public async Task AConditionIsOneThatTheSheetOffersUpToItsHighestLevel(string id, int level)
    {
        var character = _fixture.Finished();

        await Assert.ThrowsAsync<InvalidInputException>(
            () => _fixture.ValuesAsync(character, command => command with { Conditions = Of((id, level)) }));
    }

    [Fact]
    public async Task AChangeSavedMeanwhileIsKept()
    {
        var character = _fixture.Finished();
        var meanwhile = new Character(
            character.Id, character.OwnerId, character.RuleSystemId, character.Name, character.Status, character.State,
            character.Draft, StateVersions.Current, character.Assignments, character.Origin,
            character.CreatedForCampaignId, character.CreatedAt, character.UpdatedAt, character.DeletedAt);
        meanwhile.ChangePlay("""{"notes":"Meanwhile"}""", WorldFactory.CreatedAt);
        meanwhile.RecordCalculation(character.Calculation!);
        _fixture.Context.Characters.CompetingSaves.Enqueue(meanwhile);

        await _fixture.ValuesAsync(character, command => command with { Resources = Of(("hits", 9)) });

        var play = await _fixture.GetAsync(character);
        Assert.Equal("Meanwhile", play.Notes);
        Assert.Equal(9, Assert.Single(play.Resources).Remaining);
    }

    private static Dictionary<string, int> Of(params (string Key, int Value)[] values) =>
        values.ToDictionary(value => value.Key, value => value.Value);
}
