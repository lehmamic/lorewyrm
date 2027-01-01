using DmTool.Application.RulePlugins;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class RulePluginSchemasTests
{
    [Fact]
    public void UsesTheSharedSchemaOfTheSystemApi() =>
        Assert.Equal("https://schemas.lorewyrm.app/system-api/v1/system-api.schema.json", RulePluginSchemas.Id.ToString());

    [Fact]
    public void AcceptsAValidManifest() =>
        Assert.Empty(RulePluginSchemas.Errors(RulePluginSchemas.PluginManifest, ParseJson(Manifest())));

    [Fact]
    public void NamesTheLocationOfAnError()
    {
        var errors = RulePluginSchemas.Errors(RulePluginSchemas.PluginManifest, ParseJson(Manifest(version: "one")));

        Assert.Contains(errors, error => error.StartsWith("/version", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("""{"values":{"ac":12}}""", true)]
    [InlineData("""{"values":{"ac":12.5}}""", false)]
    [InlineData("""{"values":{"ac":12},"extra":1}""", false)]
    [InlineData("""{"resources":{}}""", false)]
    [InlineData("""{"values":{},"resources":{"sparks":{"max":1,"note":{"en":"Chosen."}}}}""", true)]
    [InlineData("""{"values":{},"resources":{"sparks":{"max":1,"notes":{"en":"Chosen."}}}}""", false)]
    [InlineData("""{"values":{},"entries":[{"id":"demo:feature:a","note":{"en":"Chosen."}}]}""", true)]
    [InlineData("""{"values":{},"entries":[{"id":"demo:feature:a","notes":{"en":"Chosen."}}]}""", false)]
    public void ValidatesDerivedStats(string json, bool valid) =>
        Assert.Equal(valid, RulePluginSchemas.Errors(RulePluginSchemas.DerivedStats, ParseJson(json)).Count == 0);

    [Theory]
    [InlineData("""{"label":{"en":"Balanced"},"entry":"demo:feature:balanced"}""", true)]
    [InlineData("""{"label":{"en":"Balanced"},"description":{"en":"It flies true."}}""", true)]
    [InlineData("""{"label":{"en":"Balanced"},"entry":"demo:feature:balanced","description":{"en":"It flies true."}}""", false)]
    [InlineData("""{"label":{"en":"Balanced"}}""", false)]
    public void ExplainsAMarkOfAnActionWithAnEntryOrAText(string mark, bool valid)
    {
        var stats = ParseJson($$"""{"values":{},"actions":[{"id":"oar","label":{"en":"Oar"},"marks":[{{mark}}]}]}""");

        Assert.Equal(valid, RulePluginSchemas.Errors(RulePluginSchemas.DerivedStats, stats).Count == 0);
    }

    [Theory]
    [InlineData(20, true)]
    [InlineData(21, false)]
    public void LimitsTheMarksOfAnAction(int count, bool valid)
    {
        var mark = """{"label":{"en":"Balanced"},"entry":"demo:feature:balanced"}""";
        var marks = string.Join(',', Enumerable.Repeat(mark, count));
        var stats = ParseJson($$"""{"values":{},"actions":[{"id":"oar","label":{"en":"Oar"},"marks":[{{marks}}]}]}""");

        Assert.Equal(valid, RulePluginSchemas.Errors(RulePluginSchemas.DerivedStats, stats).Count == 0);
    }

    [Theory]
    [InlineData("""{"roll":{"id":"athletics","type":"check","stat":"str"}}""", true)]
    [InlineData("""{"roll":{"id":"athletics","type":"check","stat":"str","unknown":1}}""", false)]
    public void ValidatesRollRequestsWithUnevaluatedProperties(string json, bool valid) =>
        Assert.Equal(valid, RulePluginSchemas.Errors(RulePluginSchemas.RollRequest, ParseJson(json)).Count == 0);

    [Theory]
    [InlineData("""{"tone":"favorable","label":"Advantage","short":"A","reason":"Ember Focus"}""", true)]
    [InlineData("""{"tone":"unfavorable","label":"Disadvantage","short":"D","reason":"No training with Ember Mail"}""", true)]
    [InlineData("""{"tone":"impossible","label":"Not possible","short":"X","reason":"No training with Ember Mail"}""", true)]
    [InlineData("""{"tone":"disadvantage","label":"Disadvantage","short":"D","reason":"Ember Mail"}""", false)]
    [InlineData("""{"tone":"unfavorable","label":"","short":"D","reason":"Ember Mail"}""", false)]
    [InlineData("""{"tone":"unfavorable","label":"Disadvantage","short":"Disadvantage","reason":"Ember Mail"}""", false)]
    [InlineData("""{"tone":"unfavorable","label":"Disadvantage","short":"D"}""", false)]
    public void ValidatesTheCircumstanceOfARoll(string circumstance, bool valid) =>
        Assert.Equal(valid, DescriptionWith(circumstance).Count == 0);

    [Theory]
    [InlineData(1000, true)]
    [InlineData(1001, false)]
    public void LeavesRoomForSeveralLongEntryNamesInAReason(int length, bool valid) =>
        Assert.Equal(
            valid,
            DescriptionWith($$"""{"tone":"unfavorable","label":"Disadvantage","short":"D","reason":"{{new string('x', length)}}"}""").Count == 0);

    [Fact]
    public void AllowsAnImpossibleRollToBeResolvedWithoutATotal() =>
        Assert.Empty(RulePluginSchemas.Errors(
            RulePluginSchemas.RollResult, ParseJson("""{"type":"attack","total":null,"dice":[],"outcome":null}""")));

    [Theory]
    [InlineData("initiative", true)]
    [InlineData("Not a slug", false)]
    public void LetsAPackNameTheInitiativeRollOfACharacter(string roll, bool valid) =>
        Assert.Equal(
            valid,
            RulePluginSchemas.Errors(
                RulePluginSchemas.PluginPack,
                ParseJson($$$"""{"entries":[],"initiative":{"dice":"1d20","value":"initiative","roll":"{{{roll}}}"}}""")).Count == 0);

    [Theory]
    [InlineData("\"demo:rule:dusk-sight\"", true)]
    [InlineData("\"dusk-sight\"", false)]
    [InlineData("7", false)]
    public void LetsAValueNameOnlyAnEntryId(string entry, bool valid) =>
        Assert.Equal(
            valid,
            RulePluginSchemas.Errors(
                RulePluginSchemas.PluginPack,
                ParseJson($$$$"""{"entries":[],"values":{"ward":{"label":{"en":"Ward"},"entry":{{{{entry}}}}}}}""")).Count == 0);

    [Theory]
    [InlineData("\"spend\":$", true)]
    [InlineData("\"spends\":[$,$]", true)]
    [InlineData("\"spends\":[]", false)]
    [InlineData("\"spend\":$,\"spends\":[$]", false)]
    public void LetsARestSpendOneKindOfDiceOrAList(string spending, bool valid)
    {
        var spent = spending.Replace(
            "$", """{"resource":"dice","restores":"hp","sides":"die","bonus":"con"}""", StringComparison.Ordinal);

        Assert.Equal(
            valid,
            RulePluginSchemas.Errors(
                RulePluginSchemas.PluginPack,
                ParseJson(
                    $$$$"""{"entries":[],"sheet":{"sections":[{"id":"main","label":{"en":"Main"},"fields":[{"id":"con","widget":"stat","bind":"values.con"}]}],"rests":[{"id":"short","label":{"en":"Short"},"recharge":["short"],{{{{spent}}}}}]}}""")).Count == 0);
    }

    [Theory]
    [InlineData("""{"choice":"class","entries":{"types":["class"]}}""", true)]
    [InlineData(
        """{"choice":"class","entries":{"types":["class"]},"later":{"withoutRoles":["trained"],"withoutChoices":["kit"],"data":"start.later"}}""",
        true)]
    [InlineData("""{"choice":"class"}""", false)]
    [InlineData("""{"choice":"class","entries":{"types":["class"]},"later":{"withoutRoles":[]}}""", false)]
    public void LetsAWorkflowNameTheEntriesWithALevelOfTheirOwn(string levels, bool valid) =>
        Assert.Equal(
            valid,
            RulePluginSchemas.Errors(
                RulePluginSchemas.PluginPack,
                ParseJson(
                    $$$$"""{"entries":[],"workflows":[{"id":"grow","label":{"en":"Grow"},"kind":"advance","steps":[{"id":"gear","label":{"en":"Gear"},"kind":"choices"}],"entryLevels":{{{{levels}}}}}]}""")).Count == 0);

    private static IReadOnlyList<string> DescriptionWith(string circumstance) =>
        RulePluginSchemas.Errors(
            RulePluginSchemas.RollDescriptions,
            ParseJson($$"""[{"id":"strike","type":"attack","text":"2d20kl1+3","circumstance":{{circumstance}}}]"""));
}
