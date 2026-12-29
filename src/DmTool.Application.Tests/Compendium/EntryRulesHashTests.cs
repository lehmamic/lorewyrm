using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Compendium;

public sealed class EntryRulesHashTests
{
    [Theory]
    [InlineData("""{"ac":15}""", """{"ac":16}""", false)]
    [InlineData("""{"ac":15,"hp":3}""", """{ "hp": 3, "ac": 15 }""", true)]
    [InlineData("""{"label":{"en":"Bite","de":"Biss"},"ac":1}""", """{"label":{"en":"Chomp"},"ac":1}""", true)]
    [InlineData("""{"label":{"en":"Bite"},"ac":1}""", """{"ac":1}""", true)]
    [InlineData("""[{"en":"Bite"}]""", """[{"en":"Chomp"}]""", true)]
    [InlineData("""[{"en":"Bite"}]""", """[{"en":"Bite"},{"en":"Chomp"}]""", false)]
    [InlineData("""{"armor":{"ac":"15"}}""", """{"armor":{"ac":"16"}}""", false)]
    [InlineData("""{"en":{"en":1}}""", """{"en":{"en":2}}""", false)]
    [InlineData("""{"name":"B\u00e4r"}""", """{"name":"Bär"}""", true)]
    [InlineData("[1,2]", "[2,1]", false)]
    public void ComparesRuleDataWithoutLabelsKeyOrderAndNotation(string first, string second, bool isSame) =>
        Assert.Equal(
            isSame,
            HashOf(Layer(data: first))
                == HashOf(Layer(data: second, name: Text("Other", "Anders"), description: Text("Other text."))));

    [Fact]
    public void CoversEveryPartOfTheRulesButParamsAndCapacity()
    {
        var layer = Layer(data: "1");
        string HashWith(EntryRules rules) => HashOf(layer with { Rules = rules });
        EntryRules[] changed =
        [
            layer.Rules with { Choices = "1" }, layer.Rules with { Grants = "1" }, layer.Rules with { Rolls = "1" },
            layer.Rules with { Progression = "1" }, layer.Rules with { Prerequisites = "1" },
            layer.Rules with { Contents = "1" },
        ];

        Assert.Equal(HashOf(layer), HashWith(layer.Rules with { Params = "1", Capacity = "2" }));
        Assert.Equal(7, changed.Append(layer.Rules).Select(HashWith).Distinct().Count());
    }

    [Fact]
    public void ComparesTheRulesThatApplyWithThePartsOfTheSrd()
    {
        var srd = SrdLayer(data: """{"ac":15,"hp":3}""", name: Text("Ember Dart", "Glutpfeil"));

        Assert.Equal(
            HashOf(Layer(data: """{"ac":15,"hp":3}"""), srd),
            HashOf(Layer(data: """{"ac":15}"""), srd));
    }

    private static string HashOf(params EntryLayer[] layers) =>
        EntryRulesHash.Of(Layered("dnd-2024:spell:ember-dart", layers).Views[0]);
}
