namespace DmTool.Domain.Compendium.Prerequisites;

public abstract class Prerequisite
{
    public bool IsSatisfiedBy(CharacterFacts facts) => Unmet(facts).Count == 0;

    public abstract IReadOnlyList<Prerequisite> Unmet(CharacterFacts facts);

    public abstract string Describe();

    public override string ToString() => Describe();
}
