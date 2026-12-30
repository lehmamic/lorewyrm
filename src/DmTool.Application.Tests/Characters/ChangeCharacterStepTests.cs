using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using DmTool.Testing;
using static DmTool.Application.Tests.Characters.CharacterWorkflowFixture;

namespace DmTool.Application.Tests.Characters;

public sealed class ChangeCharacterStepTests
{
    private const string Scores = "create#scores";
    private const string Luck = "create#luck";
    private const string Lot = "create#lot";
    private const string Points = "create#points";

    private readonly CharacterWorkflowFixture _fixture = new();

    [Fact]
    public async Task SelectsAnEntryAndNamesTheCharacterInTheSameCall()
    {
        var character = _fixture.Start(name: null);

        var changed = await _fixture.ChangeAsync(
            character, "kind", new CharacterStepChanges(Name: " Pip ", Entries: [new(Tree)]));

        Assert.Equal(["Name: Pip", "Chose Tree"], changed.Changed);
        Assert.Equal("Pip", character.Name);
        Assert.Equal(Tree, DraftOf(character)["entries"]![0]!["id"]!.GetValue<string>());
        Assert.DoesNotContain("app.name", changed.OpenSteps);
    }

    [Fact]
    public async Task EmptyListsBesideTheNameChangeNothingElse()
    {
        var character = _fixture.Start(name: null);

        var changed = await _fixture.ChangeAsync(character, "app.name", new CharacterStepChanges(
            Name: "Pip", Entries: [], Choices: [], Values: Numbers(""), Texts: new Dictionary<string, string>(), Purchases: []));

        Assert.Equal(["Name: Pip"], changed.Changed);
    }

    [Fact]
    public async Task AReplacedEntryTakesItsChoicesWithItAndNamesThem()
    {
        var character = _fixture.Start(Planted($$$$"""{"{{{{Herb}}}}":{"options":["sage"]},"{{{{Way}}}}":{"options":["wanderer"]}}"""));

        var changed = await _fixture.ChangeAsync(character, "kind", new CharacterStepChanges(Entries: [new(Bush)]));

        Assert.Equal(
            [$"{Herb}|Herb|Sage", $"{Way}|Path|Wanderer"],
            changed.Fallen.Select(fallen => $"{fallen.Key}|{fallen.Label}|{string.Join(',', fallen.Names)}"));
        Assert.Empty(DraftOf(character)["choices"]!.AsObject());
        Assert.Equal(Bush, DraftOf(character)["entries"]![0]!["id"]!.GetValue<string>());
    }

    [Fact]
    public async Task TheChoicesOfAnAdditionStayAndTheAdditionIsNotSavedInTheDraft()
    {
        var state = State(choices: $$$$"""{"{{{{Herb}}}}":{"options":["sage"]}}""");
        var character = _fixture.Start(state, stepId: "story");
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        character.AddAddition(CompendiumEntryId.From(Tree), null, null, true, WorldFactory.CreatedAt);
        character.StartWorkflow("grow", "traits", state, WorldFactory.CreatedAt);
        _fixture.OptionsByStep["traits"] =
            """{"choices":[{"key":"grow#extra","choice":{"id":"extra","type":"pick","count":1,"options":[{"id":"a"}]}}]}""";

        var changed = await _fixture.ChooseAsync(character, "traits", new StepChoiceChange("grow#extra", Options: ["a"]));

        Assert.Empty(changed.Fallen);
        Assert.Equal("""["sage"]""", DraftOf(character)["choices"]![Herb]!["options"]!.ToJsonString());
        Assert.Null(DraftOf(character)["additions"]);
    }

    [Fact]
    public async Task AnAdditionCanRiseInTheChoiceOfTheLevelAndNowhereElse()
    {
        var state = State();
        var character = _fixture.Start(state, stepId: "story");
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        character.AddAddition(CompendiumEntryId.From(Tree), null, null, true, WorldFactory.CreatedAt);
        character.StartWorkflow("grow", "traits", state, WorldFactory.CreatedAt);
        _fixture.OptionsByStep["traits"] =
            """
            {"choices":[
              {"key":"grow#rise","choice":{"id":"rise","type":"pick","count":1,"from":{"types":["kind"]}}},
              {"key":"grow#other","choice":{"id":"other","type":"pick","count":1,"from":{"types":["kind"]}}}]}
            """;

        await _fixture.ChooseAsync(character, "traits", new StepChoiceChange("grow#rise", Entries: [Tree]));

        Assert.Equal($"""["{Tree}"]""", DraftOf(character)["choices"]!["grow#rise"]!["entries"]!.ToJsonString());
        var refused = await Assert.ThrowsAnyAsync<Exception>(() =>
            _fixture.ChooseAsync(character, "traits", new StepChoiceChange("grow#other", Entries: [Tree])));
        Assert.Contains("already have this", refused.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task APickOpensANestedChoiceThatTheSameCallFills()
    {
        var character = _fixture.Start(Planted());

        var changed = await _fixture.ChooseAsync(
            character, "traits", new(Way, Options: ["scholar"]), new(Study, Options: ["runes"]));

        Assert.Equal(["Path: Scholar", "Study: Runes"], changed.Changed);
        Assert.Equal("""["runes"]""", DraftOf(character)["choices"]![Study]!["options"]!.ToJsonString());

        var dropped = await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Way, Options: ["wanderer"]));

        Assert.Equal(Study, Assert.Single(dropped.Fallen).Key);
        Assert.Null(DraftOf(character)["choices"]![Study]);
    }

    [Fact]
    public async Task ALockedOptionIsRefusedWithTheReasonOfThePlugin()
    {
        var character = _fixture.Start(Planted());
        _fixture.OptionsByStep["traits"] =
            $$$$"""{"states":{"{{{{Herb}}}}":{"limits":[{"options":["rue"],"max":0,"reason":"Rue needs a garden."}]}}}""";

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Herb, Options: ["sage", "rue"])));

        Assert.Equal("'Rue' cannot be taken: Rue needs a garden.", refused.Message);
        AssertNothingStored(character, Planted());
    }

    [Fact]
    public async Task AnEntryOfAClosedBookIsRefusedUntilTheBookIsOpen()
    {
        var character = _fixture.Start(Planted());

        var refused = await Assert.ThrowsAsync<CharacterOptionLockedException>(
            () => _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Tool, Entries: [Lantern])));

        Assert.Equal(["Lantern"], refused.Options);
        AssertNothingStored(character, Planted());
        _fixture.Context.SourceAccess.OwnsBooks = true;
        _fixture.Context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);
        await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Tool, Entries: [Lantern]));
        Assert.Equal(Lantern, DraftOf(character)["choices"]![Tool]!["entries"]![0]!.GetValue<string>());
    }

    [Theory]
    [InlineData(Herb, "sage,mint,rue", "takes at most 2")]
    [InlineData(Herb, "sage,sage", "cannot take the same option twice")]
    [InlineData(Herb, "thyme", "does not offer the option 'thyme'")]
    [InlineData(Tree + "#other", "sage", "does not offer the choice")]
    public async Task APickIsRefused(string key, string options, string reason)
    {
        var character = _fixture.Start(Planted());

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => _fixture.ChooseAsync(character, "traits", new StepChoiceChange(key, Options: options.Split(','))));

        Assert.Contains(reason, refused.Message, StringComparison.Ordinal);
        AssertNothingStored(character, Planted());
    }

    [Fact]
    public async Task APickRefusesTheFieldsOfOtherTypesAndAnEmptyOneClearsIt()
    {
        var state = Planted($$$$"""{"{{{{Herb}}}}":{"options":["sage"]}}""");
        var character = _fixture.Start(state);

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Herb, Entries: [Rake])));

        Assert.Contains("takes options, not entries", refused.Message, StringComparison.Ordinal);
        await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Herb));
        Assert.Null(DraftOf(character)["choices"]![Herb]);
    }

    [Theory]
    [InlineData("might=2,wit=2", "must fit one pattern")]
    [InlineData("charm=1", "has no target 'charm'")]
    public async Task AnAssignmentIsRefused(string assign, string reason) =>
        await AssertRefusedAsync(new StepChoiceChange(Scores, Assign: Numbers(assign)), reason);

    [Fact]
    public async Task AssignsNumbersWithoutWritingValues()
    {
        var character = _fixture.Start(stepId: "gifts");

        await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Scores, Assign: Numbers("might=2,wit=1")));

        Assert.Equal("""{"might":2,"wit":1}""", DraftOf(character)["choices"]![Scores]!["assign"]!.ToJsonString());
        Assert.Equal(8, DraftOf(character)["values"]!["might"]!.GetValue<int>());
    }

    [Theory]
    [InlineData("12", "might=12", "needs 2 rolls")]
    [InlineData("12,19", "", "A roll of 19 is not possible")]
    [InlineData("12,9", "might=13", "Only the rolled numbers")]
    [InlineData("", "might=12", "has no rolls yet")]
    public async Task ARollIsRefused(string rolls, string assign, string reason) =>
        await AssertRefusedAsync(new StepChoiceChange(Luck, Rolls: Rolls(rolls), Assign: Numbers(assign)), reason);

    [Fact]
    public async Task ARollWritesItsValuesAndClearingItTakesThemBack()
    {
        var character = _fixture.Start(stepId: "gifts");

        await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Luck, Rolls: [12, 9]));
        await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Luck, Assign: Numbers("might=9,wit=12")));

        Assert.Equal("""{"might":9,"wit":12}""", DraftOf(character)["values"]!.ToJsonString());
        await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Luck));
        Assert.Equal("""{"might":8,"wit":8}""", DraftOf(character)["values"]!.ToJsonString());
    }

    [Theory]
    [InlineData("5", "", "A roll of 5 is not possible")]
    [InlineData("", "key", "is rolled, give its rolls")]
    [InlineData("1", "key", "not both")]
    public async Task ATableIsRefused(string rolls, string option, string reason) =>
        await AssertRefusedAsync(
            new StepChoiceChange(Lot, option.Length > 0 ? [option] : null, Rolls: Rolls(rolls)), reason);

    [Theory]
    [InlineData(3, """["coin"]""", "Lot: Coin")]
    [InlineData(4, "[]", "Lot: nothing (no row for these rolls, nothing chosen)")]
    public async Task ATableKeepsTheRollAndTakesItsRow(int roll, string options, string line)
    {
        var character = _fixture.Start(stepId: "gifts");

        var changed = await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Lot, Rolls: [roll]));

        Assert.Equal([line], changed.Changed);
        Assert.Equal(options, DraftOf(character)["choices"]![Lot]!["options"]!.ToJsonString());
    }

    [Fact]
    public async Task ALaterLevelOfACreationChangesAlthoughABookOfALowerLevelIsLockedNow()
    {
        var chosen = Planted($$"""{"{{Tool}}":{"entries":["{{Lantern}}"] } }""");
        var character = _fixture.Start(chosen);
        character.ContinueCreation("grow", "traits", chosen, WorldFactory.CreatedAt);

        await _fixture.ChooseAsync(character, "traits", new StepChoiceChange(Herb, Options: ["sage"]));

        Assert.Equal("sage", DraftOf(character)["choices"]![Herb]!["options"]![0]!.GetValue<string>());
    }

    [Fact]
    public async Task ALockedResultOfATableIsNotChosenAndSaysWhy()
    {
        var character = _fixture.Start(stepId: "gifts");
        _fixture.OptionsByStep["gifts"] =
            $$$$"""{"states":{"{{{{Lot}}}}":{"limits":[{"options":["key"],"max":0,"reason":"The key is lost."}]}}}""";

        var changed = await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Lot, Rolls: [1]));

        Assert.Equal(["Lot: nothing (Key is not available, nothing chosen: The key is lost.)"], changed.Changed);
    }

    [Theory]
    [InlineData("might=5", "has 4 points")]
    [InlineData("might=3", "reach no value")]
    [InlineData("charm=1", "has no target 'charm'")]
    public async Task ABudgetIsRefused(string spend, string reason) =>
        await AssertRefusedAsync(new StepChoiceChange(Points, Spend: Numbers(spend)), reason);

    [Fact]
    public async Task ABudgetWritesTheValuesThatThePointsReach()
    {
        var character = _fixture.Start(stepId: "gifts");

        await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Points, Spend: Numbers("might=4")));
        await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Points, Spend: Numbers("might=2,wit=2")));

        Assert.Equal("""{"might":10,"wit":10}""", DraftOf(character)["values"]!.ToJsonString());
    }

    [Fact]
    public async Task ABudgetKeepsTheValuesOfTargetsThatItDoesNotTouch()
    {
        var character = _fixture.Start(State(values: """{"might":8,"wit":17}"""), stepId: "gifts");

        await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Points, Spend: Numbers("might=1")));

        Assert.Equal("""{"might":9,"wit":17}""", DraftOf(character)["values"]!.ToJsonString());
        await _fixture.ChooseAsync(character, "gifts", new StepChoiceChange(Points));
        Assert.Equal("""{"might":8,"wit":17}""", DraftOf(character)["values"]!.ToJsonString());
    }

    [Fact]
    public async Task SetsTheValuesAndTextsOfTheirStepsOnly()
    {
        var character = _fixture.Start();

        await _fixture.ChangeAsync(character, "abilities", new CharacterStepChanges(Values: Numbers("might=15")));
        await _fixture.ChangeAsync(character, "story", new CharacterStepChanges(Texts: Text("motto", "Grow")));

        Assert.Equal(15, DraftOf(character)["values"]!["might"]!.GetValue<int>());
        Assert.Equal("Grow", DraftOf(character)["data"]!["details"]!["motto"]!.GetValue<string>());
        foreach (var (step, changes, reason) in new (string, CharacterStepChanges, string)[]
                 {
                     ("abilities", new(Values: Numbers("wit=9")), "has no value 'wit'"),
                     ("abilities", new(Values: Numbers("might=19")), "is from 1 to 18"),
                     ("story", new(Texts: Text("motto", "Far too long")), "at most 10 characters"),
                     ("story", new(Texts: Text("creed", "x")), "has no text 'creed'"),
                     ("story", new(Entries: [new(Tree)]), "has no list of entries"),
                     ("app.name", new(Values: Numbers("might=9")), "only takes the name"),
                     ("kind", new(Entries: []), "exactly one entry"),
                     ("kind", new(Entries: [new(Rake)]), "does not offer the entry"),
                 })
        {
            var refused = await Assert.ThrowsAsync<InvalidInputException>(
                () => _fixture.ChangeAsync(character, step, changes));
            Assert.Contains(reason, refused.Message, StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task BuysEquipsAndReturnsWhereThereIsAShop()
    {
        var character = _fixture.Start(stepId: "gear");
        _fixture.OptionsByStep["gear"] =
            """
            {"shop":{"entries":{"types":["gear"]},"price":"cost","currencies":[{"key":"mk","label":{"en":"MK"},"value":1}],
              "budget":[{"currency":"mk","amount":5}]}}
            """;

        var bought = await Assert.ThrowsAsync<InvalidInputException>(() => _fixture.ChangeAsync(
            character, "gear", new CharacterStepChanges(Purchases: [new(Basket, 1)])));
        var equipped = await _fixture.ChangeAsync(
            character, "gear", new CharacterStepChanges(Entries: [new(Basket, IsEquipped: true)]));

        Assert.Equal("The shop does not sell 'orchard-game:gear:basket' without a bundle.", bought.Message);
        Assert.Equal(["Chose Basket", "Equipped Basket"], equipped.Changed);
        Assert.Equal("equipped", DraftOf(character)["entries"]![0]!["as"]!.GetValue<string>());
        var removed = await _fixture.ChangeAsync(character, "gear", new CharacterStepChanges(Entries: []));
        Assert.Equal(["Removed Basket"], removed.Changed);
    }

    [Fact]
    public async Task SaysWhatIsLeftInTheStepAndWhichStepsAreOpen()
    {
        var character = _fixture.Start();
        _fixture.Answer(PluginOperation.ValidateStep, request =>
            request.GetProperty("step").GetString() == "story" ? """[{"code":"x","message":"Tell a story.","choice":"create#motto"}]""" : "[]");

        var changed = await _fixture.ChangeAsync(character, "story", new CharacterStepChanges(Texts: Text("motto", "Grow")));

        Assert.Equal([new StepIssue("Tell a story.", "create#motto")], changed.Problems);
        Assert.Equal(["story"], changed.OpenSteps);
    }

    [Fact]
    public async Task AFailureWhileAnsweringSavesNothing()
    {
        var character = _fixture.Start();
        _fixture.Answer(PluginOperation.ValidateStep, request =>
            request.GetProperty("step").GetString() == "gear" ? throw new TimeoutException() : "[]");

        await Assert.ThrowsAsync<TimeoutException>(
            () => _fixture.ChangeAsync(character, "story", new CharacterStepChanges(Texts: Text("motto", "Grow"))));

        AssertNothingStored(character, State());
    }

    [Fact]
    public async Task AStrangerCannotChangeOrSeeIt()
    {
        var character = _fixture.Start();
        _fixture.Context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(
            () => _fixture.ChangeAsync(character, "kind", new CharacterStepChanges(Entries: [new(Tree)])));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => _fixture.GetAsync(character));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => _fixture.ListAsync(character));
        AssertNothingStored(character, State());
    }

    [Fact]
    public async Task AConcurrentChangeIsTakenOver()
    {
        var character = _fixture.Start(stepId: "story");
        var meanwhile = new Character(
            character.Id, character.OwnerId, character.RuleSystemId, character.Name, character.Status, character.State,
            character.Draft, StateVersions.Current, character.Assignments, character.Origin,
            character.CreatedForCampaignId, character.CreatedAt, character.UpdatedAt, character.DeletedAt);
        meanwhile.SaveDraft("abilities", State(values: """{"might":14,"wit":8}"""), "Pip", WorldFactory.CreatedAt);
        _fixture.Context.Characters.CompetingSaves.Enqueue(meanwhile);

        await _fixture.ChangeAsync(character, "story", new CharacterStepChanges(Texts: Text("motto", "Grow")));

        var stored = await _fixture.Context.Characters.FindByIdAsync(character.Id, Token);
        Assert.Equal(14, DraftOf(stored!)["values"]!["might"]!.GetValue<int>());
        Assert.Equal("Grow", DraftOf(stored!)["data"]!["details"]!["motto"]!.GetValue<string>());
    }

    private async Task AssertRefusedAsync(StepChoiceChange change, string reason)
    {
        var character = _fixture.Start(stepId: "gifts");

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => _fixture.ChooseAsync(character, "gifts", change));

        Assert.Contains(reason, refused.Message, StringComparison.Ordinal);
        AssertNothingStored(character, State());
    }

    private static void AssertNothingStored(Character character, string state) =>
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(state), DraftOf(character)), character.Draft!.State);

    private static Dictionary<string, int> Numbers(string parts) =>
        parts.Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(part => part.Split('='))
            .ToDictionary(part => part[0], part => int.Parse(part[1], System.Globalization.CultureInfo.InvariantCulture));

    private static int[] Rolls(string rolls) =>
    [
        .. rolls.Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(roll => int.Parse(roll, System.Globalization.CultureInfo.InvariantCulture)),
    ];

    private static Dictionary<string, string> Text(string field, string text) => new() { [field] = text };
}
