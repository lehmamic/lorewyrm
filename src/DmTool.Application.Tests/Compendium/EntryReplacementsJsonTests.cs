using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Tests.Compendium;

public sealed class EntryReplacementsJsonTests
{
    private static readonly CompendiumEntryId Former = CompendiumEntryId.From("dnd-2024:feat:a");
    private static readonly CompendiumEntryId Renamed = CompendiumEntryId.From("dnd-2024:feat:b");

    [Theory]
    [InlineData("""{"entries":["dnd-2024:feat:a"]}""", """{"entries":["dnd-2024:feat:b"]}""")]
    [InlineData("""{"picks":{"dnd-2024:feat:a#skill":["x"]}}""", """{"picks":{"dnd-2024:feat:b#skill":["x"]}}""")]
    [InlineData("""{"key":"dnd-2024:feat:a#skill"}""", """{"key":"dnd-2024:feat:b#skill"}""")]
    [InlineData("""{"dnd-2024:feat:a":{"n":1.50}}""", """{"dnd-2024:feat:b":{"n":1.50}}""")]
    [InlineData("""{"dnd-2024:feat:a":1,"dnd-2024:feat:b":2}""", """{"dnd-2024:feat:b":2}""")]
    [InlineData("""["dnd-2024:feat:a","x","dnd-2024:feat:b","x"]""", """["dnd-2024:feat:b","x","x"]""")]
    [InlineData("""{"text":"See [it](entry:dnd-2024:feat:a) é"}""", """{"text":"See [it](entry:dnd-2024:feat:b) é"}""")]
    [InlineData(
        """{"a":"dnd-2024:feat:a-storm","b":"the dnd-2024:feat:a id"}""",
        """{"a":"dnd-2024:feat:a-storm","b":"the dnd-2024:feat:a id"}""")]
    [InlineData(
        """{"inventory":{"sheet-1":{"entry":"dnd-2024:gear:sheet","holds":"dnd-2024:feat:a"}}}""",
        """{"inventory":{"sheet-1":{"entry":"dnd-2024:gear:sheet","holds":"dnd-2024:feat:b"}}}""")]
    [InlineData("""{ "untouched" : true }""", """{ "untouched" : true }""")]
    public void RewritesJson(string json, string expected) =>
        Assert.Equal(
            expected,
            EntryReplacements.Of([new ReplacementClaim(Renamed, Former, true)], new HashSet<CompendiumEntryId> { Renamed })
                .InJson(json));
}
