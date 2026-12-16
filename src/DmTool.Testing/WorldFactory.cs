using DmTool.Domain.Appearances;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Testing;

public static class WorldFactory
{
    public static readonly Instant CreatedAt = Instant.FromUtc(2026, 12, 1, 9, 0);

    public static World Own(UserId owner, string name = "Aerthos") =>
        World.CreateOwn(owner, name, "A world of floating isles.", Appearance.Default, CreatedAt);

    public static World Eberron(UserId owner) =>
        World.CreateOfficialSetting(owner, RuleSystemCatalog.DnD2024, "Eberron", null, Appearance.Default, CreatedAt);
}
