namespace DmTool.Domain.Compendium.Prerequisites;

public sealed class HasPrerequisite(CompendiumEntryId entry) : Prerequisite
{
    public CompendiumEntryId Entry { get; } = entry;

    public override IReadOnlyList<Prerequisite> Unmet(CharacterFacts facts) => facts.Has(Entry) ? [] : [this];

    public override string Describe() => $"has {Entry}";
}
