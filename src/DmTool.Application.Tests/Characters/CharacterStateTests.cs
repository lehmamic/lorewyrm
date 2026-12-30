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

    [Fact]
    public void ARebasedLevelKeepsItsOwnRaisesAndTakesTheRestFromTheNewBase()
    {
        const string before =
            """{"level":2,"values":{"might":8,"wit":10},"choices":{"create#lot":{"options":["key"]}},"entries":[{"id":"a"},{"id":"b"}]}""";
        const string chosen =
            """{"level":2,"values":{"might":9,"wit":10},"data":{"details":{"motto":"Onward"}},"choices":{"create#lot":{"options":["key"]},"rise#skill":{"options":["climb"]}},"entries":[{"id":"a"},{"id":"rope","as":"purchased","quantity":1}]}""";
        const string changed =
            """{"level":2,"values":{"might":12,"wit":6},"choices":{"create#lot":{"options":["coin"]}},"entries":[{"id":"c"},{"id":"b"}]}""";

        var rebased = CharacterState.Rebase(chosen, before, changed, Rise);

        AssertSame(
            JsonNode.Parse(
                """{"level":2,"values":{"might":13,"wit":6},"data":{"details":{"motto":"Onward"}},"choices":{"create#lot":{"options":["coin"]},"rise#skill":{"options":["climb"]}},"entries":[{"id":"c"},{"id":"rope","as":"purchased","quantity":1}]}""")!,
            rebased);
    }

    [Fact]
    public void ARebasedLevelKeepsTheTextsOfBothLevels() =>
        AssertRebased(
            """{"values":{},"data":{"details":{"motto":"A"}},"choices":{},"entries":[]}""",
            """{"values":{},"data":{"details":{"motto":"A","oath":"Never late"}},"choices":{},"entries":[]}""",
            """{"values":{},"data":{"details":{"motto":"B"}},"choices":{},"entries":[]}""",
            """{"values":{},"data":{"details":{"motto":"B","oath":"Never late"}},"choices":{},"entries":[]}""");

    [Fact]
    public void ARebasedLevelOpensAPickThatALowerLevelTook() =>
        AssertRebased(
            """{"values":{},"choices":{},"entries":[{"id":"fog"}]}""",
            """{"values":{},"choices":{"rise#skill":{"entries":["knots","stride"]},"rise#other":{"entries":["knots"]},"knots#sign":{"options":["high"]}},"entries":[{"id":"fog"}]}""",
            """{"values":{},"choices":{"knots#sign":{"options":["low"]}},"entries":[{"id":"knots"}]}""",
            """{"values":{},"choices":{"knots#sign":{"options":["low"]},"rise#skill":{"entries":["stride"]}},"entries":[{"id":"knots"}]}""");

    [Theory]
    [InlineData("""{"rolls":[4],"assign":{"might":4}}""")]
    [InlineData("""{"spend":{"might":2}}""")]
    public void ARebasedLevelOpensAChoiceThatWroteAValueWithAnotherStart(string selection) =>
        AssertRebased(
            """{"values":{"might":2,"wit":3},"choices":{},"entries":[]}""",
            $$"""{"values":{"might":4,"wit":4},"choices":{"rise#luck":{{selection}}},"entries":[]}""",
            """{"values":{"might":5,"wit":3},"choices":{},"entries":[]}""",
            """{"values":{"might":5,"wit":4},"choices":{},"entries":[]}""");

    private static readonly PluginWorkflow Rise = PluginWorkflow.Find(
        """{"workflows":[{"id":"rise","kind":"advance","label":{"en":"Rise"},"steps":[]}]}""", "rise");

    private static void AssertRebased(string before, string chosen, string changed, string expected) =>
        AssertSame(JsonNode.Parse(expected)!, CharacterState.Rebase(chosen, before, changed, Rise));

    private static TheoryData<string> NamesOf(string group) =>
        [.. Cases[group]!.AsArray().Select(shared => (string)shared!["name"]!)];

    private static JsonNode CaseOf(string group, string name) =>
        Cases[group]!.AsArray().Single(shared => (string)shared!["name"]! == name)!;

    private static void AssertSame(JsonNode expected, string actual) =>
        Assert.True(JsonNode.DeepEquals(expected, JsonNode.Parse(actual)), actual);
}
