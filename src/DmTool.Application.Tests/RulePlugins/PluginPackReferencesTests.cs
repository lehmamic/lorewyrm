using System.Text.Json;
using DmTool.Application.RulePlugins;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class PluginPackReferencesTests
{
    [Theory]
    [InlineData("""{"identity":"who","progress":"growth","hitPoints":"health","atZero":"dying","core":["more"]}""")]
    [InlineData("""{"core":["more"]}""")]
    [InlineData("""{"core":["edited"]}""")]
    public void AcceptsAHeader(string header) => Assert.Empty(Errors(header));

    [Fact]
    public void NamesAnUnknownSectionInTheHeader() =>
        Assert.Equal(["sheet header places the unknown section 'gone'"], Errors("""{"progress":"gone"}"""));

    [Fact]
    public void NamesASectionInTheHeaderThatIsOnATab() =>
        Assert.Equal(["sheet section 'away' is in the sheet header and cannot be on a tab"], Errors("""{"core":["away"]}"""));

    [Theory]
    [InlineData("""{"progress":"more","core":["more"]}""")]
    [InlineData("""{"core":["more","more"]}""")]
    public void NamesASectionThatIsPlacedTwice(string header) =>
        Assert.Equal(["sheet section 'more' is placed twice in the sheet header"], Errors(header));

    [Theory]
    [InlineData("who")]
    [InlineData("twin")]
    public void NamesAHitPointSectionWithoutExactlyOneHitPointField(string section) =>
        Assert.Equal(
            [$"sheet section '{section}' is in the sheet header at hitPoints and needs exactly one field of the widget hit-points"],
            Errors($$$"""{"hitPoints":"{{{section}}}"}"""));

    [Fact]
    public void NamesASectionAtZeroWithoutHitPoints() =>
        Assert.Equal(["sheet section 'dying' is in the sheet header at atZero, which needs hitPoints"], Errors("""{"atZero":"dying"}"""));

    [Fact]
    public void NamesAnIdentityFieldOfAnUnsuitableWidget() =>
        Assert.Equal(
            ["field 'grit' of sheet section 'more' is in the sheet header at identity, which takes only text, entries and number"],
            Errors("""{"identity":"more"}"""));

    [Fact]
    public void NamesIdentityFieldsThatCanBeEditedWithOneErrorForEachFieldInTheirOrder() =>
        Assert.Equal(
            [
                "field 'renown' of sheet section 'edited' is in the sheet header at identity, which cannot be edited",
                "field 'grit' of sheet section 'edited' is in the sheet header at identity, which takes only text, entries and number",
                "field 'fame' of sheet section 'edited' is in the sheet header at identity, which cannot be edited",
            ],
            Errors("""{"identity":"edited"}"""));

    private static IReadOnlyList<string> Errors(string header)
    {
        const string hitPoints = """{"id":"hp","widget":"hit-points","bind":"resources.hitPoints"}""";
        var pack =
            $$$$"""
            {"values":{"hitPoints":{"label":{"en":"HP"}}},"sheet":{"header":{{{{header}}}},"tabs":[{"id":"extra"}],"sections":[
            {"id":"who","fields":[{"id":"folk","widget":"entries"},{"id":"motto","widget":"text"},{"id":"rank","widget":"number"}]},
            {"id":"growth","fields":[{"id":"xp","widget":"number"}]},
            {"id":"health","fields":[{{{{hitPoints}}}},{"id":"dice","widget":"resource"}]},
            {"id":"twin","fields":[{{{{hitPoints}}}},{"id":"spare","widget":"hit-points","bind":"resources.hitPoints"}]},
            {"id":"dying","fields":[{"id":"marks","widget":"resource-list"}]},
            {"id":"more","fields":[{"id":"grit","widget":"stat"}]},
            {"id":"edited","fields":[{"id":"renown","widget":"number","edit":"play"},{"id":"grit","widget":"stat","edit":"override"},{"id":"rank","widget":"number"},{"id":"fame","widget":"number","edit":"override"}]},
            {"id":"away","tab":"extra","fields":[{"id":"note","widget":"markdown"}]}]}}
            """;
        using var document = JsonDocument.Parse(pack);
        return PluginPackReferences.Errors(document.RootElement);
    }
}
