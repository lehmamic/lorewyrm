using DmTool.Application.Characters.Commands.ChangeCharacterItems;
using DmTool.Testing;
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

    [Fact]
    public async Task AnActivePackNamesAKeyBeforeARetiredOne()
    {
        await _fixture.Context.ContentPacks.SaveAsync(
            NamingPack("lamps", ("sparks", "Sparks", "Funken")).Retire(WorldFactory.CreatedAt), Token);
        await _fixture.NameValuesAsync("wicks", ("sparks", "Embers", "Glut"));

        var play = await _fixture.GetAsync(_fixture.Finished());

        Assert.Equal("Embers", Assert.Single(play.Resources, resource => resource.Key == "sparks").Label);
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
                {"id":"abilities","label":{"en":"Abilities"},"kind":"values","values":["might","luck","renown"]}]}],
             "sheet":{"sections":[{"id":"main","label":{"en":"Main"},"fields":[
              {"id":"luck","widget":"number","bind":"values.luck","label":{"en":"Luck","de":"Glück"}}]}]}}
            """));
        await workflows.Context.ContentPacks.SaveAsync(
            NamingPack("lamps", ("renown", "Renown", "Ruhm"), ("might", "Force", "Wucht"), ("luck", "Chance", "Zufall")), Token);

        var step = (await workflows.GetAsync(workflows.Start(stepId: "abilities"), locale: locale)).Step;

        string[] ofPlugin = locale == "de" ? ["Kraft", "Glück"] : ["Might", "Luck"];
        Assert.Equal([.. ofPlugin, renown], step.Values.Select(value => value.Label));
    }

    [Fact]
    public async Task TheLabelOfASheetFieldWinsOverTheNameOfAPack()
    {
        await _fixture.NameValuesAsync("lamps", ("hits", "Hull", "Rumpf"));

        var play = await _fixture.GetAsync(_fixture.Finished());

        Assert.Equal("Hits", Assert.Single(play.Resources, resource => resource.Key == "hits").Label);
    }

    [Fact]
    public async Task AKeyThatNobodyNamesStaysAsItIs()
    {
        var play = await _fixture.GetAsync(_fixture.Finished());

        Assert.Equal("sparks", Assert.Single(play.Resources, resource => resource.Key == "sparks").Label);
    }
}
