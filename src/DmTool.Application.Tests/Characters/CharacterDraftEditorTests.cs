using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Characters.Workflows;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterDraftEditorTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
            Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/draft-cases.json"))).RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(draftCase => draftCase.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public async Task ChangesTheSharedCasesLikeTheClient(string name)
    {
        var draftCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        var entries = draftCase.GetProperty("entries").EnumerateArray()
            .ToDictionary(entry => entry.GetProperty("id").GetString()!);
        var editor = new CharacterDraftEditor(
            JsonObject.Create(draftCase.GetProperty("character"))!,
            draftCase.GetProperty("startValues").EnumerateObject()
                .ToDictionary(value => value.Name, value => value.Value.GetInt32()),
            id => Task.FromResult<JsonElement?>(entries.TryGetValue(id, out var entry) ? entry : null),
            EntryLevels.Of(draftCase));

        foreach (var action in draftCase.GetProperty("actions").EnumerateArray())
        {
            await ApplyAsync(editor, action);
        }

        var expected = draftCase.GetProperty("expected");
        Assert.True(
            JsonNode.DeepEquals(JsonNode.Parse(expected.GetProperty("character").GetRawText()), editor.Character),
            editor.Character.ToJsonString());
        Assert.Equal(
            expected.GetProperty("fallen").EnumerateArray().Select(key => key.GetString()!),
            editor.Fallen.Keys.Order(StringComparer.Ordinal));
    }

    private static async Task ApplyAsync(CharacterDraftEditor editor, JsonElement action)
    {
        string Text(string property) => action.GetProperty(property).GetString()!;
        string[]? Strings(string property) => action.TryGetProperty(property, out var list)
            ? [.. list.EnumerateArray().Select(item => item.GetString()!)]
            : null;
        Dictionary<string, int?>? Numbers() => action.TryGetProperty("values", out var values)
            ? values.EnumerateObject().ToDictionary(
                value => value.Name, value => value.Value.ValueKind == JsonValueKind.Null ? (int?)null : value.Value.GetInt32())
            : null;

        switch (Text("type"))
        {
            case "selectEntry":
                await editor.SelectEntryAsync(Text("entryId"), Strings("replaces")!);
                break;
            case "toggleEntry":
                await editor.ToggleEntryAsync(Text("entryId"));
                break;
            case "toggleEquipped":
                await editor.ToggleEquippedAsync(Text("entryId"));
                break;
            case "setPurchase":
                await editor.SetPurchaseAsync(
                    Text("entryId"),
                    action.TryGetProperty("bundle", out var bundle) ? bundle.GetInt64() : null,
                    action.GetProperty("quantity").GetInt64());
                break;
            case "setValues":
                editor.SetValues(Numbers()!);
                break;
            case "setDetail":
                editor.SetDetail(Text("field"), Text("text"));
                break;
            case "choose":
                await editor.ChooseAsync(
                    Text("key"),
                    action.GetProperty("selection") is { ValueKind: JsonValueKind.Object } selection
                        ? JsonObject.Create(selection)
                        : null,
                    Numbers(),
                    Strings("drops"),
                    Strings("resets"));
                break;
            default:
                Assert.Fail($"The fixture has the unknown action '{Text("type")}'.");
                break;
        }
    }
}
