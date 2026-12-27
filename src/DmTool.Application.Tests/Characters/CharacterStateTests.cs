using System.Text.Json.Nodes;
using DmTool.Application.Characters;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterStateTests
{
    private static readonly JsonObject Cases = JsonNode.Parse(File.ReadAllText(
        Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/character-state-cases.json")))!.AsObject();

    public static TheoryData<string> NewNames => NamesOf("new");

    public static TheoryData<string> WorkflowNames => NamesOf("workflow");

    [Theory]
    [MemberData(nameof(NewNames))]
    public void StartsACharacterLikeThePreview(string name)
    {
        var shared = CaseOf("new", name);

        var state = CharacterState.New(
            RuleSystemId.From((string)shared["systemId"]!), (int)shared["level"]!, shared["pack"]!.ToJsonString());

        AssertSame(shared["expected"]!, state);
    }

    [Theory]
    [MemberData(nameof(WorkflowNames))]
    public void StartsAWorkflowLikeThePreview(string name)
    {
        var shared = CaseOf("workflow", name);
        var pack = new JsonObject { ["workflows"] = new JsonArray(shared["workflow"]!.DeepClone()) }.ToJsonString();
        var workflow = PluginWorkflow.Find(pack, (string)shared["workflow"]!["id"]!);
        var finished = shared["finished"]!.ToJsonString();

        AssertSame(shared["started"]!, CharacterState.ForWorkflow(finished, workflow));
        AssertSame(shared["kept"]!, CharacterState.KeptOf(finished, workflow));
    }

    private static TheoryData<string> NamesOf(string group) =>
        [.. Cases[group]!.AsArray().Select(shared => (string)shared!["name"]!)];

    private static JsonNode CaseOf(string group, string name) =>
        Cases[group]!.AsArray().Single(shared => (string)shared!["name"]! == name)!;

    private static void AssertSame(JsonNode expected, string actual) =>
        Assert.True(JsonNode.DeepEquals(expected, JsonNode.Parse(actual)), actual);
}
