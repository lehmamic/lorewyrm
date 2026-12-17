namespace DmTool.Domain.Compendium.Prerequisites;

public sealed class MinPrerequisite(string value, int min) : Prerequisite
{
    public string Value { get; } = value;

    public int Min { get; } = min;

    public override IReadOnlyList<Prerequisite> Unmet(CharacterFacts facts) => facts.Value(Value) >= Min ? [] : [this];

    public override string Describe() => $"{Value} at least {Min}";
}
