namespace DmTool.Domain.Compendium.Prerequisites;

public sealed class NotPrerequisite(Prerequisite inner) : Prerequisite
{
    public Prerequisite Inner { get; } = inner;

    public override IReadOnlyList<Prerequisite> Unmet(CharacterFacts facts) => Inner.IsSatisfiedBy(facts) ? [this] : [];

    public override string Describe() => $"not ({Inner.Describe()})";
}
