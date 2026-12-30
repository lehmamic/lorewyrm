using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Play;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

public sealed partial class InventoryEditorTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/inventory-cases.json"))).RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(one => one.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void ChangesTheSharedCasesLikeTheClient(string name)
    {
        var inventoryCase = JsonNode.Parse(
            Cases.Single(one => one.GetProperty("name").GetString() == name).GetRawText())!;
        var play = new JsonObject();
        if (inventoryCase["inventory"] is { } stored)
        {
            play["inventory"] = stored.DeepClone();
        }

        foreach (var action in inventoryCase["actions"]!.AsArray())
        {
            var editor = new InventoryEditor(
                play["inventory"] as JsonObject, inventoryCase["derived"] as JsonObject, order: null);
            Apply(editor, action!);
            play = CharacterPlay.Patch(play.ToJsonString(), editor.Patch().ToJsonString());
        }

        Assert.True(JsonNode.DeepEquals(inventoryCase["expected"], play["inventory"]), play.ToJsonString());
    }

    private static void Apply(InventoryEditor editor, JsonNode action)
    {
        string Text(string property) => action[property]!.GetValue<string>();

        switch (Text("type"))
        {
            case "add":
                editor.AddEntry(Text("entryId"), action["quantity"]!.GetValue<int>(), note: null);
                break;
            case "addOwn":
                editor.AddOwn(Text("name"), action["quantity"]!.GetValue<int>(), note: null);
                break;
            case "equip":
                editor.EquipReplacingSameSlot(Text("id"), action["isEquipped"]!.GetValue<bool>());
                break;
            case "state":
                editor.SetState(Text("id"), Text("state"), action["isOn"]!.GetValue<bool>());
                break;
            default:
                Assert.Fail($"Unknown action {Text("type")}");
                break;
        }
    }
}
