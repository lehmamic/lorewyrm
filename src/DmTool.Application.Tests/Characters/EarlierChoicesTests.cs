using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Testing;
using static DmTool.Application.Tests.Characters.CharacterWorkflowFixture;

namespace DmTool.Application.Tests.Characters;

public sealed class EarlierChoicesTests
{
    private const string Swap = "create#swap";
    private const string Locked = "create#locked";
    private const string Elsewhere = "create#elsewhere";
    private const string FollowUp = "create#follow-up";
    private const string Unlocked = "create#unlocked";
    private const string Repeated = "create#repeated";
    private const string Rise = "grow#rise";
    private const string Again = "grow#again";
    private const string Knack = "create#knack";
    private const string Study = "create#study";
    private const string Grade = "create#grade";
    private const string Hobby = "create#hobby";
    private const string Gift = "create#gift";
    private const string Aim = "create#aim";
    private const string SecondAim = Aim + "@2";
    private const string ThirdAim = Aim + "@3";

    private readonly CharacterWorkflowFixture _fixture = new();
    private bool _offersSwap = true;
    private int _optionCalls;

    public EarlierChoicesTests()
    {
        _fixture.Answer(PluginOperation.Options, Options);
        _fixture.Answer(PluginOperation.DeriveStats, _ => """{"values":{}}""");
        _fixture.Answer(PluginOperation.DescribeRolls, _ => "[]");
    }

    [Fact]
    public async Task AnOfferedSwapIsSavedAndCompleted()
    {
        var character = LevelingUp();

        await SaveAsync(character, (Swap, "b"));
        await _fixture.CompleteAsync(character);

        Assert.Equal("b", JsonNode.Parse(character.State!)!["choices"]![Swap]!["options"]![0]!.GetValue<string>());
    }

    [Theory]
    [InlineData(Locked)]
    [InlineData(Elsewhere)]
    [InlineData(FollowUp)]
    public async Task AChoiceThatTheStepDoesNotOfferStays(string key)
    {
        var character = LevelingUp();

        await RefusedAsync(key, () => SaveAsync(character, (key, "b")));
    }

    [Fact]
    public async Task ALockedChangeBesideAnOfferedSwapIsRefused()
    {
        var character = LevelingUp();

        await RefusedAsync(Locked, () => SaveAsync(character, (Swap, "b"), (Locked, "b")));
    }

    [Fact]
    public async Task AFollowUpChangesOnlyTogetherWithItsSwap()
    {
        var character = LevelingUp();

        await SaveAsync(character, (Swap, "b"), (FollowUp, "b"));

        await RefusedAsync(FollowUp, () => SaveAsync(character, (FollowUp, "b")));
    }

    [Fact]
    public async Task AChoiceWhoseOfferTheSwapChangesIsAFollowUp()
    {
        var character = LevelingUp();

        await SaveAsync(character, (Swap, "b"), (Repeated, "b"));

        await RefusedAsync(Repeated, () => SaveAsync(character, (Repeated, "b")));
    }

    [Fact]
    public async Task ARemovedLockedChoiceStaysRemovedAndUnlocksNothing()
    {
        var character = LevelingUp();

        await SaveAsync(character, (Locked, null));

        await RefusedAsync(Unlocked, () => SaveAsync(character, (Locked, null), (Unlocked, "b")));
    }

    [Fact]
    public async Task ALevelUpWithoutASwapAsksThePluginNothingOnSave()
    {
        var character = LevelingUp();

        await SaveAsync(character);

        Assert.Equal(0, _optionCalls);
    }

    [Fact]
    public async Task CompletingRefusesASwapThatIsNoLongerOffered()
    {
        var character = LevelingUp();
        await SaveAsync(character, (Swap, "b"));
        _offersSwap = false;

        await RefusedAsync(Swap, () => _fixture.CompleteAsync(character));
    }

    [Fact]
    public async Task AnAgentThatTakesASwapBackGetsItsFollowUpPutBack()
    {
        var character = LevelingUp();
        await SaveAsync(character, (Swap, "b"), (FollowUp, "b"));

        var changed = await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Swap, Options: ["a"]));

        Assert.Contains(changed.Changed, line => line.Contains(FollowUp, StringComparison.Ordinal));
        Assert.Equal("a", Made(character, FollowUp));
    }

    [Fact]
    public async Task AnAgentThatChoosesAnotherKindGetsItsSwapPutBack()
    {
        var character = LevelingUp();
        await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Swap, Options: ["b"]));

        var changed = await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Rise, Entries: [Bush]));

        Assert.Contains(changed.Changed, line => line.Contains(Swap, StringComparison.Ordinal));
        Assert.Equal("a", Made(character, Swap));
    }

    [Fact]
    public async Task AnAgentGetsARemovedChoiceBackThatIsStillOpen()
    {
        var character = LevelingUp($$$"""{"{{{Herb}}}":{"options":["sage"]},"{{{Swap}}}":{"options":["a"]}}""");
        var draft = DraftOf(character);
        draft["choices"]!.AsObject().Remove(Herb);
        await _fixture.SaveAsync(character, "traits", draft.ToJsonString());

        await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Swap, Options: ["b"]));

        Assert.Equal("sage", Made(character, Herb));
    }

    [Fact]
    public async Task AnAgentCannotChangeALockedChoice()
    {
        var character = LevelingUp();

        await RefusedAsync(
            Locked, () => _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Locked, Options: ["b"])));
    }

    [Theory]
    [InlineData("b", null, "b", null)]
    [InlineData("a", "b", "b", null)]
    public async Task RemovingAPickMovesTheAnswersOfTheLaterOne(
        string first, string? second, string movedFirst, string? movedSecond)
    {
        var character = LevelingUp(Gifts(2, first, second));

        await SaveGiftsAsync(character, 1, movedFirst, movedSecond);

        Assert.Equal(movedFirst, Made(character, Aim));
    }

    [Fact]
    public async Task ARemovedPickAlsoMovesAnswersWhoseNumberStays()
    {
        var character = LevelingUp(Gifts(3, "a", "b", "c"));

        await SaveGiftsAsync(character, 2, "b", "c");

        Assert.Equal(("b", "c"), (Made(character, Aim), Made(character, SecondAim)));
    }

    [Theory]
    [InlineData("b", "a", Aim)]
    [InlineData("a", "c", SecondAim)]
    public async Task AnswersOfLockedPicksDoNotChangeWhileNoPickGoes(string first, string second, string refused)
    {
        var character = LevelingUp(Gifts(2, "a", "b"));

        await RefusedAsync(refused, () => SaveGiftsAsync(character, 2, first, second));
    }

    [Fact]
    public async Task ARemovedPickOpensNoOtherAnswer()
    {
        var character = LevelingUp(Gifts(2, "a", "b"));

        await RefusedAsync(Aim, () => SaveGiftsAsync(character, 1, "c", null));
    }

    [Fact]
    public async Task AnInventedPickOpensNoEarlierAnswer()
    {
        var character = LevelingUp(Gifts(1, "a"));

        await RefusedAsync(Aim, () => SaveGiftsAsync(character, 1, "c", "a"));
    }

    [Theory]
    [InlineData("a")]
    [InlineData("a", "b")]
    public async Task TakingAnEntryAgainAddsPicksToItsSharedChoice(params string[] earlier)
    {
        var character = LevelingUp(Picks((Knack, earlier)));

        await SavePicksAsync(character, (Again, ["knack"]), (Knack, [.. earlier, "c"]));
        await _fixture.CompleteAsync(character);

        Assert.Equal([.. earlier, "c"], AllMade(character.State!, Knack));
    }

    [Theory]
    [InlineData("b", "c")]
    [InlineData("a", "c")]
    [InlineData("a")]
    public async Task TheEarlierPicksOfAnEntryTakenAgainStay(params string[] picks)
    {
        var character = LevelingUp(Picks((Knack, ["a", "b"])));

        await RefusedAsync(Knack, () => SavePicksAsync(character, (Again, ["knack"]), (Knack, picks)));
    }

    [Theory]
    [InlineData(Knack)]
    [InlineData(Hobby)]
    public async Task AChoiceThatTheLevelDoesNotEnlargeGetsNoFurtherPick(string key)
    {
        var character = LevelingUp(Picks((key, ["a"])));

        await RefusedAsync(key, () => SavePicksAsync(character, (key, ["a", "b"])));
    }

    [Fact]
    public async Task AChoiceThatGrowsWithTheLevelGetsAFurtherPick()
    {
        var character = LevelingUp(Picks((Grade, ["a"])));

        await SavePicksAsync(character, (Grade, ["a", "b"]));

        Assert.Equal(["a", "b"], AllMade(character.Draft!.State, Grade));
    }

    [Fact]
    public async Task APickThatASwapTakesAwayIsReplacedInAnEntryTakenAgain()
    {
        var character = LevelingUp(Picks((Swap, ["a"]), (Knack, ["a", "b"])));

        await SavePicksAsync(character, (Swap, ["b"]), (Again, ["knack"]), (Knack, ["b", "c"]));
        await RefusedAsync(
            Knack, () => SavePicksAsync(character, (Swap, ["b"]), (Again, ["knack"]), (Knack, ["a", "c"])));
        await RefusedAsync(
            Knack, () => SavePicksAsync(character, (Swap, ["a"]), (Again, ["knack"]), (Knack, ["b", "c"])));
    }

    [Fact]
    public async Task AFurtherPickOpensNoOtherEarlierChoice()
    {
        var character = LevelingUp(Picks((Knack, ["a"]), (Study, ["a"])));

        await RefusedAsync(
            Study, () => SavePicksAsync(character, (Again, ["knack"]), (Knack, ["a", "b"]), (Study, ["b"])));
    }

    [Fact]
    public async Task AnAgentThatTakesAnEntryAgainAndGivesItUpLosesOnlyTheNewPicks()
    {
        var character = LevelingUp(Picks((Knack, ["a"])));
        await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Again, Options: ["knack"]));
        await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Knack, Options: ["a", "b"]));
        Assert.Equal(["a", "b"], AllMade(character.Draft!.State, Knack));

        await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Again, Options: ["other"]));

        Assert.Equal(["a"], AllMade(character.Draft!.State, Knack));
    }

    private static string Picks(params (string Key, string[] Options)[] choices) =>
        new JsonObject(choices.Select(choice => KeyValuePair.Create(choice.Key, (JsonNode?)Selection(choice.Options))))
            .ToJsonString();

    private static string[] AllMade(string state, string key) =>
        [.. JsonNode.Parse(state)!["choices"]![key]!["options"]!.AsArray().Select(id => id!.GetValue<string>())];

    private Task SavePicksAsync(Character character, params (string Key, string[] Options)[] changes)
    {
        var state = DraftOf(character);
        foreach (var (key, options) in changes)
        {
            state["choices"]![key] = Selection(options);
        }

        return _fixture.SaveAsync(character, "traits", state.ToJsonString());
    }

    private static string Gifts(int picks, params string?[] answers) =>
        new JsonObject(
        [
            KeyValuePair.Create(Gift, (JsonNode?)Selection([.. Enumerable.Repeat("a", picks)])),
            .. answers.Index().Where(answer => answer.Item is not null).Select(answer => KeyValuePair.Create(
                new[] { Aim, SecondAim, ThirdAim }[answer.Index], (JsonNode?)Selection(answer.Item!))),
        ]).ToJsonString();

    private static JsonObject Selection(params string[] options) =>
        new() { ["options"] = new JsonArray([.. options.Select(option => (JsonNode)option)]) };

    private Task SaveGiftsAsync(Character character, int picks, params string?[] answers)
    {
        var state = JsonNode.Parse(character.WorkflowBase!)!;
        state["level"] = DraftOf(character)["level"]!.DeepClone();
        state["choices"] = JsonNode.Parse(Gifts(picks, answers));
        return _fixture.SaveAsync(character, "traits", state.ToJsonString());
    }

    private static string Made(Character character, string key) =>
        DraftOf(character)["choices"]![key]!["options"]![0]!.GetValue<string>();

    private static async Task RefusedAsync(string key, Func<Task> change)
    {
        var refused = await Assert.ThrowsAsync<InvalidInputException>(change);
        Assert.Equal(
            "Earlier choices of a character do not change in this workflow. "
            + $"No step offers the choice '{key}' for a swap, and no swap opens it.",
            refused.Message);
    }

    private Character LevelingUp(string? choices = null)
    {
        choices ??= "{" + string.Join(',', new[] { Swap, Locked, Elsewhere, FollowUp, Unlocked, Repeated }
            .Select(key => $$$"""
                "{{{key}}}":{"options":["a"]}
                """)) + "}";
        var state = Planted(choices);
        var character = _fixture.Start(state, stepId: "story");
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        character.StartWorkflow(
            "grow", "traits", CharacterState.ForWorkflow(state, Grow()), WorldFactory.CreatedAt);
        return character;
    }

    private static PluginWorkflow Grow() => new("grow", PluginWorkflow.Advance, [], null, null, "rise");

    private Task SaveAsync(Character character, params (string Key, string? Option)[] changes)
    {
        var state = JsonNode.Parse(character.WorkflowBase!)!;
        state["level"] = DraftOf(character)["level"]!.DeepClone();
        foreach (var (key, option) in changes)
        {
            if (option is null)
            {
                state["choices"]!.AsObject().Remove(key);
            }
            else
            {
                state["choices"]![key] = JsonNode.Parse($$"""{"options":["{{option}}"]}""");
            }
        }

        return _fixture.SaveAsync(character, "traits", state.ToJsonString());
    }

    // Offers follow-ups only after what opens them, like a plugin that reads the character
    private string Options(JsonElement request)
    {
        _optionCalls++;
        var made = request.GetProperty("character").GetProperty("choices");
        bool Has(string key, string property, string value) =>
            made.TryGetProperty(key, out var selection)
            && selection.GetProperty(property)[0].GetString() == value;

        var offered = new List<string> { Choice(Locked), Choice(Elsewhere, "breather"), Rising() };
        // A bush knows no swap
        if (_offersSwap && !Has(Rise, "entries", Bush))
        {
            offered.Add(Choice(Swap, "grow"));
        }

        offered.Add(Choice(Repeated, count: Has(Swap, "options", "b") ? 1 : 2));
        if (Has(Swap, "options", "b"))
        {
            offered.Add(Choice(FollowUp));
        }

        offered.Add("""{"key":"grow#again","choice":{"id":"again","type":"pick","count":1,"options":[{"id":"knack"},{"id":"other"}]}}""");
        if (Has(Again, "options", "knack"))
        {
            offered.Add(Choice(Knack, count: 3));
        }

        if (made.TryGetProperty(Grade, out _))
        {
            offered.Add(Choice(Grade, count: request.GetProperty("character").GetProperty("level").GetInt32()));
        }

        if (made.TryGetProperty(Hobby, out _))
        {
            offered.Add(Choice(Hobby, count: 2));
        }

        if (made.TryGetProperty(Study, out _))
        {
            var known = made.TryGetProperty(Knack, out var knack) ? knack.GetProperty("options").GetArrayLength() : 0;
            offered.Add(Choice(Study, count: known));
        }

        if (made.TryGetProperty(Gift, out var gifts))
        {
            offered.Add(Choice(Gift, "grow", count: 3));
            offered.AddRange(new[] { Aim, SecondAim, ThirdAim }.Take(gifts.GetProperty("options").GetArrayLength()).Select(
                key => Choice(key)));
        }

        if (!made.TryGetProperty(Locked, out _))
        {
            offered.Add(Choice(Unlocked));
        }

        // What the swap gave away can no longer be picked, like a plugin that locks what the character lacks
        var states = Has(Swap, "options", "b")
            ? """{"create#knack":{"limits":[{"options":["a"],"max":0,"sparesKept":false,"reason":"You gave it away."}]}}"""
            : "{}";

        return $$"""{"choices":[{{string.Join(',', offered)}}],"states":{{states}}}""";
    }

    private static string Rising() =>
        """{"key":"grow#rise","choice":{"id":"rise","type":"pick","count":1,"from":{"types":["kind"]}}}""";

    private static string Choice(string key, string? changesAt = null, int count = 1)
    {
        var changes = changesAt is null ? "" : $$""","changes":[{"at":"{{changesAt}}"}]""";
        var id = key.Split('#')[1].Split('@')[0];
        return $$$"""{"key":"{{{key}}}","choice":{"id":"{{{id}}}","type":"pick","count":{{{count}}}{{{changes}}},"options":[{"id":"a"},{"id":"b"},{"id":"c"}]} }""";
    }
}
