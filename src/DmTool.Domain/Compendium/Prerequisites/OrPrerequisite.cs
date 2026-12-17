namespace DmTool.Domain.Compendium.Prerequisites;

public sealed class OrPrerequisite : Prerequisite
{
    public OrPrerequisite(IReadOnlyList<Prerequisite> options)
    {
        if (options.Count == 0)
        {
            throw new DomainException("An 'any' prerequisite needs at least one condition.");
        }

        Options = options;
    }

    public IReadOnlyList<Prerequisite> Options { get; }

    public override IReadOnlyList<Prerequisite> Unmet(CharacterFacts facts) =>
        Options.Any(option => option.IsSatisfiedBy(facts)) ? [] : [this];

    public override string Describe() => $"any of ({string.Join(", ", Options.Select(option => option.Describe()))})";
}
