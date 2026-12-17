using DmTool.Domain.Compendium;
using DmTool.Domain.Compendium.Prerequisites;

namespace DmTool.Domain.Tests.Compendium;

public sealed class PrerequisiteTests
{
    private static readonly MinPrerequisite Strength = new("str", 13);

    private static readonly HasPrerequisite Spellcasting = new(CompendiumEntryId.From("dnd-2024:feature:spellcasting"));

    private static CharacterFacts Facts(int strength, params string[] entries) =>
        new(new Dictionary<string, int> { ["str"] = strength }, new HashSet<string>(entries));

    [Fact]
    public void MinIsMetFromTheMinimum()
    {
        Assert.True(Strength.IsSatisfiedBy(Facts(13)));
        Assert.Equal([Strength], Strength.Unmet(Facts(12)));
    }

    [Fact]
    public void MinIsUnmetWhenTheValueIsMissing() =>
        Assert.False(new MinPrerequisite("dex", 1).IsSatisfiedBy(Facts(10)));

    [Fact]
    public void HasLooksForTheEntry()
    {
        Assert.True(Spellcasting.IsSatisfiedBy(Facts(10, "dnd-2024:feature:spellcasting")));
        Assert.False(Spellcasting.IsSatisfiedBy(Facts(10)));
    }

    [Fact]
    public void AndReportsEveryUnmetCondition() =>
        Assert.Equal([Strength, Spellcasting], new AndPrerequisite([Strength, Spellcasting]).Unmet(Facts(8)));

    [Fact]
    public void AndReportsOnlyTheMissingPart() =>
        Assert.Equal([Spellcasting], new AndPrerequisite([Strength, Spellcasting]).Unmet(Facts(15)));

    [Fact]
    public void OrIsMetByOneOption()
    {
        var any = new OrPrerequisite([Strength, Spellcasting]);

        Assert.True(any.IsSatisfiedBy(Facts(8, "dnd-2024:feature:spellcasting")));
        Assert.Equal([any], any.Unmet(Facts(8)));
    }

    [Fact]
    public void NotInvertsItsCondition()
    {
        var not = new NotPrerequisite(Spellcasting);

        Assert.True(not.IsSatisfiedBy(Facts(8)));
        Assert.Equal([not], not.Unmet(Facts(8, "dnd-2024:feature:spellcasting")));
    }

    [Fact]
    public void NestedConditionsReportTheInnermostUnmetLeaves()
    {
        var dexterity = new MinPrerequisite("dex", 13);
        var tree = new AndPrerequisite([new AndPrerequisite([Strength, dexterity]), new OrPrerequisite([Spellcasting])]);

        var unmet = tree.Unmet(Facts(14));

        Assert.Equal(2, unmet.Count);
        Assert.Same(dexterity, unmet[0]);
        Assert.Equal("any of (has dnd-2024:feature:spellcasting)", unmet[1].Describe());
    }

    [Fact]
    public void EmptyCombinationsAreRejected()
    {
        Assert.Throws<DomainException>(() => new AndPrerequisite([]));
        Assert.Throws<DomainException>(() => new OrPrerequisite([]));
    }
}
