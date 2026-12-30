using System.Text.Json.Nodes;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Play;

namespace DmTool.Application.Tests.Characters;

public sealed partial class InventoryEditorTests
{
    private const string Rope = """{"entry":"demo:gear:rope","quantity":2}""";

    [Theory]
    [InlineData("a new purchase comes last",
        "{}",
        $$$"""{"rope":{{{Rope}}}}""",
        """{"own-1":{"name":"Old map","quantity":1}}""",
        """{"own-1":{"name":"Old map","quantity":1},"gear-rope-1":{"entry":"demo:gear:rope","quantity":2}}""")]
    [InlineData("more of a used item adds only the difference",
        $$$"""{"rope":{{{Rope}}}}""",
        """{"rope":{"entry":"demo:gear:rope","quantity":5}}""",
        """{"rope":{"entry":"demo:gear:rope","quantity":1}}""",
        """{"rope":{"entry":"demo:gear:rope","quantity":4}}""")]
    [InlineData("a returned purchase is gone",
        $$$"""{"rope":{{{Rope}}}}""",
        "{}",
        $$$"""{"rope":{{{Rope}}},"own-1":{"name":"Old map","quantity":1}}""",
        """{"own-1":{"name":"Old map","quantity":1}}""")]
    [InlineData("a return takes no more than is left",
        """{"rope":{"entry":"demo:gear:rope","quantity":5}}""",
        """{"rope":{"entry":"demo:gear:rope","quantity":1}}""",
        """{"rope":{"entry":"demo:gear:rope","quantity":3}}""",
        "{}")]
    [InlineData("a return leaves what the player found besides",
        $$$"""{"rope":{{{Rope}}}}""",
        "{}",
        """{"rope":{"entry":"demo:gear:rope","quantity":5}}""",
        """{"rope":{"entry":"demo:gear:rope","quantity":3}}""")]
    [InlineData("a former purchase that never arrived stays away",
        $$$"""{"rope":{{{Rope}}}}""",
        $$$"""{"rope":{{{Rope}}},"lamp":{"entry":"demo:gear:lamp","quantity":1}}""",
        "{}",
        """{"gear-lamp-1":{"entry":"demo:gear:lamp","quantity":1}}""")]
    [InlineData("a return takes plain copies before worn, charged and noted ones",
        """{"rope":{"entry":"demo:gear:rope","quantity":4}}""",
        """{"rope":{"entry":"demo:gear:rope","quantity":3}}""",
        """
        {"plain":{"entry":"demo:gear:rope","quantity":1},
         "worn":{"entry":"demo:gear:rope","quantity":1,"equipped":true},
         "charged":{"entry":"demo:gear:rope","quantity":1,"states":{"charged":true}},
         "noted":{"entry":"demo:gear:rope","quantity":1,"note":"from the lighthouse"}}
        """,
        """
        {"worn":{"entry":"demo:gear:rope","quantity":1,"equipped":true},
         "charged":{"entry":"demo:gear:rope","quantity":1,"states":{"charged":true}},
         "noted":{"entry":"demo:gear:rope","quantity":1,"note":"from the lighthouse"}}
        """)]
    [InlineData("a purchase does not join a noted item",
        "{}",
        $$$"""{"rope":{{{Rope}}}}""",
        """{"rope":{"entry":"demo:gear:rope","quantity":1,"note":"frayed"}}""",
        """
        {"rope":{"entry":"demo:gear:rope","quantity":1,"note":"frayed"},
         "gear-rope-1":{"entry":"demo:gear:rope","quantity":2}}
        """)]
    [InlineData("another package brings and takes items without an entry too",
        """{"letter":{"name":"Letter","quantity":1}}""",
        """{"whistle":{"name":"Bone whistle","quantity":1}}""",
        """{"letter":{"name":"Letter","quantity":1},"own-1":{"name":"Old map","quantity":1}}""",
        """{"own-1":{"name":"Old map","quantity":1},"own-2":{"name":"Bone whistle","quantity":1}}""")]
    public void TakesOverOnlyWhatChangedAboutTheStart(string name, string before, string after, string stored, string expected)
    {
        var editor = new InventoryEditor(JsonNode.Parse(stored)!.AsObject(), calculated: null, order: null);

        editor.ApplyStartingChange(JsonNode.Parse(before)!.AsObject(), JsonNode.Parse(after)!.AsObject());

        var play = CharacterPlay.Patch($$"""{"inventory":{{stored}}}""", editor.Patch().ToJsonString());
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(expected), play["inventory"]), $"{name}: {play.ToJsonString()}");
    }
}
