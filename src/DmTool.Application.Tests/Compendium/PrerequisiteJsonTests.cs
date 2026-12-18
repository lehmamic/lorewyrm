using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Compendium.Prerequisites;

namespace DmTool.Application.Tests.Compendium;

public sealed class PrerequisiteJsonTests
{
    [Fact]
    public void ParsesEveryKindOfCondition()
    {
        const string json =
            """{"all":[{"value":"str","min":13},{"any":[{"has":"dnd-2024:feature:spellcasting"},{"not":{"has":"dnd-2024:feat:alert"}}]}]}""";

        var prerequisite = Assert.IsType<AndPrerequisite>(PrerequisiteJson.Parse(json));

        Assert.IsType<MinPrerequisite>(prerequisite.Parts[0]);
        var any = Assert.IsType<OrPrerequisite>(prerequisite.Parts[1]);
        Assert.IsType<HasPrerequisite>(any.Options[0]);
        Assert.IsType<NotPrerequisite>(any.Options[1]);
        Assert.Equal(json, PrerequisiteJson.Serialize(prerequisite));
    }

    [Theory]
    [InlineData("""{"level":3}""")]
    [InlineData("""{"has":"not an id"}""")]
    [InlineData("[]")]
    public void RejectsUnknownShapes(string json) =>
        Assert.Throws<InvalidInputException>(() => PrerequisiteJson.Parse(json));

    [Fact]
    public void KeepsTheRuleOfTheDomainForAnEmptyCondition() =>
        Assert.Throws<DomainException>(() => PrerequisiteJson.Parse("""{"all":[]}"""));
}
