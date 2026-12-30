using System.Text.Json.Nodes;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using static DmTool.Application.Tests.Characters.CharacterWorkflowFixture;

namespace DmTool.Application.Tests.Characters;

public sealed class RepeatedPickTests
{
    private const string Yard = "orchard-game:yard:drill";
    private const string Spark = "orchard-game:boon:spark";
    private const string Drills = Yard + "#drills";
    private const string Boons = Yard + "#boons";
    private const string Focus = Yard + "#focus";
    private const string SecondFocus = Yard + "#focus@2";
    private const string Aim = Spark + "#aim";
    private const string SecondAim = Spark + "#aim@2";

    private const string Repeatable =
        """
        {"states":{
          "orchard-game:yard:drill#drills":{"options":{"bold":{"repeatable":true}},
            "limits":[{"options":["bold"],"max":2,"reason":"Twice at most."}]},
          "orchard-game:yard:drill#boons":{"options":{"orchard-game:boon:spark":{"repeatable":true}}}}}
        """;

    private readonly CharacterWorkflowFixture _fixture = new();

    [Fact]
    public async Task AnOptionThatIsNotRepeatableIsTakenOnce()
    {
        var character = Start();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChooseAsync(character, new StepChoiceChange(Drills, Options: ["bold", "bold"])));

        Assert.Equal($"'Bold' cannot be taken again in the choice '{Drills}', it is taken only once.", refused.Message);
    }

    [Fact]
    public async Task ARepeatableOptionIsTakenAsOftenAsItsLimitAllows()
    {
        _fixture.OptionsByStep["traits"] = Repeatable;
        var character = Start();

        var changed = await ChooseAsync(character, new StepChoiceChange(Drills, Options: ["bold", "bold"]));
        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => ChooseAsync(character, new StepChoiceChange(Drills, Options: ["bold", "bold", "bold"])));

        Assert.Equal([$"{Drills}: Bold, Bold"], changed.Changed);
        Assert.Equal("'Bold' cannot be taken: Twice at most.", refused.Message);
    }

    [Fact]
    public async Task TheAnswerSaysWhenAnOptionCanBeTakenAgain()
    {
        _fixture.OptionsByStep["traits"] = Repeatable;
        var character = Start();
        await ChooseAsync(character, new StepChoiceChange(Drills, Options: ["bold", "bold"]));

        var read = await _fixture.GetAsync(character, "traits", Drills);

        var options = Assert.Single(read.Step!.Choices).Options!.Items;
        var bold = options.Single(option => option.Id == "bold");
        var calm = options.Single(option => option.Id == "calm");
        Assert.Equal((true, true, "Twice at most."), (bold.IsRepeatable, bold.IsAvailable, bold.RepeatReason));
        Assert.Equal((false, null), (calm.IsRepeatable, calm.RepeatReason));
    }

    [Fact]
    public async Task APickLessRemovesTheChoicesOfTheLastPick()
    {
        _fixture.OptionsByStep["traits"] = Repeatable;
        var character = Start();
        await ChooseAsync(
            character,
            new(Drills, Options: ["bold", "bold"]),
            new(Focus, Options: ["left"]),
            new(SecondFocus, Options: ["right"]));

        await ChooseAsync(character, new StepChoiceChange(Drills, Options: ["bold"]));

        AssertChoices(character, $$$"""{"{{{Drills}}}":{"options":["bold"]},"{{{Focus}}}":{"options":["left"]}}""");
    }

    [Fact]
    public async Task APickLessOfAnEntryRemovesItsChoicesOfThatPick()
    {
        _fixture.OptionsByStep["traits"] = Repeatable;
        var character = Start(
            $$$"""
            {"{{{Boons}}}":{"entries":["{{{Spark}}}","{{{Spark}}}"]},
             "{{{Aim}}}":{"options":["high"]},"{{{SecondAim}}}":{"options":["low"]}}
            """);

        await ChooseAsync(character, new StepChoiceChange(Boons, Entries: [Spark]));

        AssertChoices(character, $$$"""{"{{{Boons}}}":{"entries":["{{{Spark}}}"]},"{{{Aim}}}":{"options":["high"]}}""");
    }

    [Fact]
    public async Task APickLessRemovesTheAnswerToAChoiceThatThePluginMadeForIt()
    {
        _fixture.OptionsByStep["traits"] = $$$"""
            {"states":{"{{{Boons}}}":{"options":{
              "{{{Spark}}}":{"repeatable":true,"choices":["{{{Spark}}}#glow-boons"] }
            } } } }
            """;
        var character = Start(
            $$$"""
            {"{{{Boons}}}":{"entries":["{{{Spark}}}","{{{Spark}}}"]},
             "{{{Spark}}}#glow-boons":{"options":["gold"]},"{{{Spark}}}#glow-boons@2":{"options":["white"]}}
            """);

        await ChooseAsync(character, new StepChoiceChange(Boons, Entries: [Spark]));

        AssertChoices(
            character,
            $$$"""{"{{{Boons}}}":{"entries":["{{{Spark}}}"]},"{{{Spark}}}#glow-boons":{"options":["gold"]}}""");
    }

    [Fact]
    public async Task ARepeatThatStandsAlreadyStays()
    {
        var character = Start($$$"""{"{{{Drills}}}":{"options":["bold","bold"]}}""");

        await ChooseAsync(character, new StepChoiceChange(Drills, Options: ["bold", "bold", "calm"]));

        AssertChoices(character, $$$"""{"{{{Drills}}}":{"options":["bold","bold","calm"]}}""");
    }

    private Character Start(string choices = "{}") =>
        _fixture.Start(State($$"""[{"id":"{{Yard}}"}]""", choices), stepId: "traits");

    private Task<CharacterStepChangeResponse> ChooseAsync(Character character, params StepChoiceChange[] changes) =>
        _fixture.ChooseAsync(character, "traits", changes);

    private static void AssertChoices(Character character, string expected)
    {
        var choices = DraftOf(character)["choices"]!;
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(expected), choices), choices.ToJsonString());
    }
}
