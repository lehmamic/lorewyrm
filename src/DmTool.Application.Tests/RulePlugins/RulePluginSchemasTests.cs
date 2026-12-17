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
    public void ValidatesDerivedStats(string json, bool valid) =>
        Assert.Equal(valid, RulePluginSchemas.Errors(RulePluginSchemas.DerivedStats, ParseJson(json)).Count == 0);

    [Theory]
    [InlineData("""{"roll":{"id":"athletics","type":"check","stat":"str"}}""", true)]
    [InlineData("""{"roll":{"id":"athletics","type":"check","stat":"str","unknown":1}}""", false)]
    public void ValidatesRollRequestsWithUnevaluatedProperties(string json, bool valid) =>
        Assert.Equal(valid, RulePluginSchemas.Errors(RulePluginSchemas.RollRequest, ParseJson(json)).Count == 0);
}
