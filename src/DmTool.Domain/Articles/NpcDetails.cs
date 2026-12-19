using DmTool.Domain.Authorization;

namespace DmTool.Domain.Articles;

public sealed record NpcDetails
{
    public const int TextMaxLength = 20_000;
    public const int LootMaxCount = 100;

    public NpcDetails(
        string? appearance,
        string? background,
        string? motivation,
        string? relationships,
        string? rumours,
        string? secret,
        NpcStatblock? statblock,
        IReadOnlyList<LootItem> loot)
    {
        if (loot.Count > LootMaxCount)
        {
            throw new DomainException($"An NPC must not have more than {LootMaxCount} loot items.");
        }

        Appearance = Text.Optional(appearance, TextMaxLength, "appearance of an NPC");
        Background = Text.Optional(background, TextMaxLength, "background of an NPC");
        Motivation = Text.Optional(motivation, TextMaxLength, "motivation of an NPC");
        Relationships = Text.Optional(relationships, TextMaxLength, "relationships of an NPC");
        Rumours = Text.Optional(rumours, TextMaxLength, "rumours about an NPC");
        Secret = Text.Optional(secret, TextMaxLength, "secret of an NPC") is { } text
            ? new GameMasterSecret<string>(text)
            : null;
        Statblock = statblock is null ? null : new GameMasterSecret<NpcStatblock>(statblock);
        Loot = new GameMasterSecret<IReadOnlyList<LootItem>>(loot);
    }

    public static NpcDetails Empty { get; } = new(null, null, null, null, null, null, null, []);

    public NpcDetails WithStatblock(NpcStatblock? statblock) =>
        new(Appearance, Background, Motivation, Relationships, Rumours, Secret?.Value, statblock, Loot.Value);

    public string? Appearance { get; }

    public string? Background { get; }

    public string? Motivation { get; }

    public string? Relationships { get; }

    public string? Rumours { get; }

    public GameMasterSecret<string>? Secret { get; }

    public GameMasterSecret<NpcStatblock>? Statblock { get; }

    public GameMasterSecret<IReadOnlyList<LootItem>> Loot { get; }
}
