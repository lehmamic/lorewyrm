using DmTool.Application.Characters.Commands.ChangeCharacterItems;
using static DmTool.Application.Tests.Characters.CharacterPlayToolsFixture;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class PackValueNameTests
{
    private readonly CharacterPlayToolsFixture _fixture = new() { HasPackNumbers = true };

    [Theory]
    [InlineData("en", "Sparks", "Guard")]
    [InlineData("de", "Funken", "Schutz")]
    public async Task AValueThatOnlyAPackNamesShowsItsNameAndTheNameOfThePluginWins(string locale, string sparks, string guard)
    {
        await _fixture.NameValuesAsync("lamps", ("sparks", "Sparks", "Funken"), ("guard", "Watch", "Wacht"));

        var play = await _fixture.GetAsync(_fixture.Finished(), locale);

        Assert.Equal(sparks, Assert.Single(play.Resources, resource => resource.Key == "sparks").Label);
        Assert.Equal(guard, Assert.Single(play.Calculated, value => value.Key == "guard").Label);
    }

    [Theory]
    [InlineData("en", "Sparks", "Warmth")]
    [InlineData("de", "Funken", "Wärme")]
    public async Task CalculatedChangesNameTheValuesOfAPack(string locale, string sparks, string warmth)
    {
        await _fixture.NameValuesAsync("lamps", ("sparks", "Sparks", "Funken"), ("warmth", "Warmth", "Wärme"));

        var change = await _fixture.ItemsAsync(
            _fixture.Finished(), add: new CharacterItemAddition(Coat, IsEquipped: true), locale: locale);

        Assert.Equal(sparks, Assert.Single(change.Calculated, value => value.Key == "sparks.max").Label);
        Assert.Equal(warmth, Assert.Single(change.Calculated, value => value.Key == "warmth").Label);
    }

    [Fact]
    public async Task TheFirstPackByIdNamesAKeyThatTwoPacksName()
    {
        await _fixture.NameValuesAsync("wicks", ("sparks", "Embers", "Glut"));
        await _fixture.NameValuesAsync("lamps", ("sparks", "Sparks", "Funken"));

        var play = await _fixture.GetAsync(_fixture.Finished());

        Assert.Equal("Sparks", Assert.Single(play.Resources, resource => resource.Key == "sparks").Label);
    }

    [Theory]
    [InlineData("en", "Renown")]
    [InlineData("de", "Ruhm")]
    public async Task AWorkflowNamesAValueThatOnlyAPackNames(string locale, string renown)
    {
        var workflows = new CharacterWorkflowFixture();
        workflows.Context.Has(PluginOf(CharacterWorkflowFixture.System, "1.0.1", pack:
            """
            {"entries":[],"values":{"might":{"label":{"en":"Might","de":"Kraft"}}},"workflows":[
              {"id":"create","kind":"create","label":{"en":"Create"},"steps":[
                {"id":"abilities","label":{"en":"Abilities"},"kind":"values","values":["might","renown"]}]}]}
            """));
        await workflows.Context.ContentPacks.SaveAsync(
            NamingPack("lamps", ("renown", "Renown", "Ruhm"), ("might", "Force", "Wucht")), Token);

        var step = (await workflows.GetAsync(workflows.Start(stepId: "abilities"), locale: locale)).Step;

        Assert.Equal([locale == "de" ? "Kraft" : "Might", renown], step.Values.Select(value => value.Label));
    }

    [Fact]
    public async Task AKeyThatNobodyNamesStaysAsItIs()
    {
        var play = await _fixture.GetAsync(_fixture.Finished());

        Assert.Equal("sparks", Assert.Single(play.Resources, resource => resource.Key == "sparks").Label);
    }
}
