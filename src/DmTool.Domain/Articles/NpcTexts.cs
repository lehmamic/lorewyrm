using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;

namespace DmTool.Domain.Articles;

public sealed record NpcTexts
{
    public const int TextMaxLength = 20_000;

    public NpcTexts(
        string? appearance,
        string? background,
        string? motivation,
        string? relationships,
        string? rumours,
        string? secret)
    {
        Appearance = Text.Optional(appearance, TextMaxLength, "appearance of an NPC");
        Background = Text.Optional(background, TextMaxLength, "background of an NPC");
        Motivation = OptionalSecret(motivation, "motivation of an NPC");
        Relationships = OptionalSecret(relationships, "relationships of an NPC");
        Rumours = OptionalSecret(rumours, "rumours about an NPC");
        Secret = OptionalSecret(secret, "secret of an NPC");
    }

    public static NpcTexts Empty { get; } = new(null, null, null, null, null, null);

    public string? Appearance { get; }

    public string? Background { get; }

    public GameMasterSecret<string>? Motivation { get; }

    public GameMasterSecret<string>? Relationships { get; }

    public GameMasterSecret<string>? Rumours { get; }

    public GameMasterSecret<string>? Secret { get; }

    internal NpcTexts WithEntryReferences(EntryReferenceMap map, string pathSuffix)
    {
        var appearance = Mapped("npc.appearance", Appearance);
        var background = Mapped("npc.background", Background);
        var motivation = Mapped("npc.motivation", Motivation?.Value);
        var relationships = Mapped("npc.relationships", Relationships?.Value);
        var rumours = Mapped("npc.rumours", Rumours?.Value);
        var secret = Mapped("npc.secret", Secret?.Value);

        return (appearance, background, motivation, relationships, rumours, secret)
               == (Appearance, Background, Motivation?.Value, Relationships?.Value, Rumours?.Value, Secret?.Value)
            ? this
            : new NpcTexts(appearance, background, motivation, relationships, rumours, secret);

        string? Mapped(string path, string? value) => map.Markdown(path + pathSuffix, value, TextMaxLength);
    }

    private static GameMasterSecret<string>? OptionalSecret(string? value, string name) =>
        Text.Optional(value, TextMaxLength, name) is { } text ? new GameMasterSecret<string>(text) : null;
}
