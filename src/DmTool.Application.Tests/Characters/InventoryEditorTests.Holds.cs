using System.Text.Json.Nodes;
using DmTool.Application.Characters.Play;

namespace DmTool.Application.Tests.Characters;

public sealed partial class InventoryEditorTests
{
    [Fact]
    public void AnAddedItemDoesNotJoinOneThatHoldsAnEntry()
    {
        var editor = new InventoryEditor(
            Inventory("""{"sheet-1":{"entry":"demo:gear:sheet","quantity":1,"holds":"demo:tune:ebb"}}"""), null, null);

        editor.AddEntry("demo:gear:sheet", 1, note: null);

        AssertInventory(
            """{"sheet-1":{"entry":"demo:gear:sheet","quantity":1,"holds":"demo:tune:ebb"},"gear-sheet-1":{"entry":"demo:gear:sheet","quantity":1}}""",
            editor);
    }

    [Fact]
    public void ItemsThatHoldOtherEntriesAreNoCopiesOfEachOther()
    {
        var editor = new InventoryEditor(
            Inventory(
                """{"sheet-1":{"entry":"demo:gear:sheet","quantity":2,"holds":"demo:tune:ebb"},"sheet-2":{"entry":"demo:gear:sheet","quantity":1,"holds":"demo:tune:reel","states":{"wet":true}}}"""),
            Inventory("""{"sheet-1":{"entry":"demo:gear:sheet","quantity":2,"states":{"wet":false}}}"""),
            null);

        editor.SetState("sheet-2", "wet", isOn: false);

        AssertInventory(
            """{"sheet-1":{"entry":"demo:gear:sheet","quantity":2,"holds":"demo:tune:ebb"},"sheet-2":{"entry":"demo:gear:sheet","quantity":1,"holds":"demo:tune:reel","states":{"wet":false}}}""",
            editor);
    }

    private static JsonObject Inventory(string json) => JsonNode.Parse(json)!.AsObject();

    private static void AssertInventory(string expected, InventoryEditor editor) =>
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(expected), editor.Inventory), editor.Inventory.ToJsonString());
}
