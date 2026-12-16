namespace DmTool.Domain.RuleSystems;

public static class RuleSystemCatalog
{
    public static readonly RuleSystemId DnD2024 = RuleSystemId.From("dnd-2024");

    public static IReadOnlyList<RuleSystem> All { get; } =
    [
        new(
            DnD2024,
            "D&D 5.5e (2024)",
            RuleSystemStatus.Active,
            [
                "Forgotten Realms (Faerûn)", "Eberron", "Greyhawk", "Exandria", "Ravenloft", "Planescape",
                "Dragonlance", "Spelljammer", "Theros", "Ravnica", "Strixhaven",
            ]),
        new(RuleSystemId.From("mausritter"), "Mausritter", RuleSystemStatus.Planned, ["The Mouse Kingdoms"]),
        new(RuleSystemId.From("daggerheart"), "Daggerheart", RuleSystemStatus.Planned, []),
        new(RuleSystemId.From("shadowrun"), "Shadowrun", RuleSystemStatus.Planned, ["Sixth World"]),
    ];

    public static RuleSystem? Find(RuleSystemId id) => All.FirstOrDefault(system => system.Id == id);

    public static RuleSystem Get(RuleSystemId id) =>
        Find(id) ?? throw new DomainException($"The rule system '{id}' is unknown.");

    public static RuleSystem RequireActive(RuleSystemId id)
    {
        var system = Get(id);

        return system.IsActive
            ? system
            : throw new DomainException($"The rule system '{system.Name}' is not available yet.");
    }
}
