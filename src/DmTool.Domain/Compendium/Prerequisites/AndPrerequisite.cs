namespace DmTool.Domain.Compendium.Prerequisites;

public sealed class AndPrerequisite : Prerequisite
{
    public AndPrerequisite(IReadOnlyList<Prerequisite> parts)
    {
        if (parts.Count == 0)
        {
            throw new DomainException("An 'all' prerequisite needs at least one condition.");
        }

        Parts = parts;
    }

    public IReadOnlyList<Prerequisite> Parts { get; }

    public override IReadOnlyList<Prerequisite> Unmet(CharacterFacts facts) => [.. Parts.SelectMany(part => part.Unmet(facts))];

    public override string Describe() => $"all of ({string.Join(", ", Parts.Select(part => part.Describe()))})";
}
