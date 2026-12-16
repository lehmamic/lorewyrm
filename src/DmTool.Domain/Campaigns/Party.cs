namespace DmTool.Domain.Campaigns;

public sealed class Party
{
    public const int NameMaxLength = 120;
    public const int MaxPlannedPlayers = 12;
    public const int PlayerNameMaxLength = 100;

    private Party(string? name, IReadOnlyList<string> plannedPlayers)
    {
        Name = name;
        PlannedPlayers = plannedPlayers;
    }

    public static Party Empty { get; } = new(null, []);

    public string? Name { get; }

    public IReadOnlyList<string> PlannedPlayers { get; }

    public static Party Create(string? name, IEnumerable<string> plannedPlayers)
    {
        var players = plannedPlayers
            .Select(player => Text.Optional(player, PlayerNameMaxLength, "name of a planned player"))
            .OfType<string>()
            .ToList();

        if (players.Count > MaxPlannedPlayers)
        {
            throw new DomainException($"A party has at most {MaxPlannedPlayers} planned players.");
        }

        return new Party(Text.Optional(name, NameMaxLength, "name of a party"), players);
    }
}
