using DmTool.Application.Characters.Workflows;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Characters;
using DmTool.Testing;
using static DmTool.Application.Tests.Characters.CharacterWorkflowFixture;

namespace DmTool.Application.Tests.Characters;

public sealed class GetCharacterWorkflowTests
{
    private readonly CharacterWorkflowFixture _fixture = new();

    [Fact]
    public async Task ShowsTheStepsAndTheListOfTheStepTheDraftStandsOn()
    {
        var character = _fixture.Start();

        var workflow = await _fixture.GetAsync(character);

        Assert.Equal("create", workflow.Workflow.Id);
        Assert.Equal(["app.name", "kind", "gifts", "abilities", "story", "gear"], workflow.Steps.Select(step => step.Id));
        Assert.True(workflow.Steps.Single(step => step.Id == "kind").IsCurrent);
        Assert.Equal(["Bush", "Tree"], workflow.Step.Entries!.Items.Select(option => option.Name));
        Assert.Equal("Tall.", workflow.Step.Entries.Items[1].Text);
    }

    [Fact]
    public async Task SearchesBothLanguagesAndPagesTheList()
    {
        var character = _fixture.Start();

        var first = await _fixture.GetAsync(character, limit: 1);
        var second = await _fixture.GetAsync(character, offset: 1, limit: 1);
        var german = await _fixture.GetAsync(character, search: "baum");

        Assert.Equal((2, true, "Bush"), (first.Step.Entries!.Total, first.Step.Entries.HasMore, first.Step.Entries.Items[0].Name));
        Assert.Equal((false, "Tree"), (second.Step.Entries!.HasMore, second.Step.Entries.Items[0].Name));
        Assert.Equal(Tree, Assert.Single(german.Step.Entries!.Items).Id);
    }

    [Fact]
    public async Task ShowsTheChoicesWithWhatIsChosenMissingAndRefused()
    {
        var character = _fixture.Start(Planted($$$$"""{"{{{{Way}}}}":{"options":["scholar"]}}"""), "traits");
        _fixture.OptionsByStep["traits"] =
            $$$$"""{"states":{"{{{{Herb}}}}":{"limits":[{"options":["rue"],"max":0,"reason":"Rue needs a garden."}],"owned":[{"id":"mint","label":"Mint","origin":"Tree"}]}}}""";

        var step = (await _fixture.GetAsync(character, "traits")).Step;

        Assert.Equal([Herb, Tool, Way, Study], step.Choices.Select(choice => choice.Key));
        var herb = step.Choices[0];
        Assert.Equal((1, 1, 2), (herb.Missing, herb.Min, herb.Max));
        Assert.Equal(
            [null, "You already have this from Tree.", "Rue needs a garden."],
            herb.Options!.Items.Select(option => option.Reason));
        Assert.Equal(["Rake"], step.Choices[1].Options!.Items.Select(option => option.Name));
        Assert.Equal("Scholar", Assert.Single(step.Choices[2].Chosen).Name);
        Assert.Equal(["options", "entries", "options", "options"], step.Choices.SelectMany(choice => choice.Takes));
        var only = (await _fixture.GetAsync(character, "traits", Study)).Step;
        Assert.Equal(Study, Assert.Single(only.Choices).Key);
        await Assert.ThrowsAsync<InvalidInputException>(() => _fixture.GetAsync(character, "traits", "nonsense"));
    }

    [Fact]
    public async Task ShowsTargetsValuesFieldsAndShop()
    {
        var character = _fixture.Start(stepId: "gifts");
        _fixture.OptionsByStep["gear"] =
            """
            {"shop":{"entries":{"types":["gear"]},"price":"cost","currencies":[{"key":"mk","label":{"en":"MK"},"value":1}],
              "budget":[{"currency":"mk","amount":5}]}}
            """;

        var gifts = (await _fixture.GetAsync(character)).Step;
        var abilities = (await _fixture.GetAsync(character, "abilities")).Step;
        var story = (await _fixture.GetAsync(character, "story")).Step;
        var gear = (await _fixture.GetAsync(character, "gear")).Step;

        Assert.Equal(["assign", "roll", "table", "budget"], gifts.Choices.Select(choice => choice.Type));
        Assert.Equal([2, 2, 1, 0], gifts.Choices.Select(choice => choice.Missing));
        Assert.Equal(["assign", "rolls,assign", "rolls", "spend"], gifts.Choices.Select(choice => string.Join(',', choice.Takes)));
        Assert.Equal(["Might", "Wit"], gifts.Choices[0].Targets!.Select(target => target.Label));
        Assert.Equal("2-3", gifts.Choices[2].Options!.Items[1].Roll);
        Assert.Equal(new WorkflowValueResponse("might", "Might", 1, 18, 8), Assert.Single(abilities.Values));
        Assert.Equal(("motto", 10, ""), (story.Fields[0].Id, story.Fields[0].MaxLength, story.Fields[0].Text));
        Assert.Equal((5L, 0L), (gear.Shop!.Budget, gear.Shop.Spent));
        Assert.Equal("Holds apples.", Assert.Single(gear.Entries!.Items).Text);
    }

    [Fact]
    public async Task OffersTheWorkflowsOfAFinishedCharacter()
    {
        var character = _fixture.Start();

        var open = await _fixture.ListAsync(character);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        var finished = await _fixture.ListAsync(character);

        Assert.Empty(open.Workflows);
        Assert.Equal(new OpenWorkflowResponse("create", "Create", "kind"), open.Open);
        Assert.Equal(
            [("grow", true), ("bloom", false)], finished.Workflows.Select(workflow => (workflow.Id, workflow.IsAvailable)));
        Assert.Null(finished.Open);
    }

    [Fact]
    public async Task AFinishedCharacterHasNoOpenWorkflow()
    {
        var character = _fixture.Start();
        character.CompleteWorkflow(WorldFactory.CreatedAt);

        await Assert.ThrowsAsync<DomainException>(() => _fixture.GetAsync(character));
    }
}
