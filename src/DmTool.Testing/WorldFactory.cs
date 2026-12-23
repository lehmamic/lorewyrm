using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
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
        World.CreateOfficialSetting(owner, RuleSystemCatalog.Get(RuleSystemCatalog.DnD2024), "Eberron", null, Appearance.Default, CreatedAt);

    public static World InheritingFrom(World world, params Campaign[] campaigns) =>
        new(
            world.Id,
            world.Name,
            world.Kind,
            world.Setting,
            world.Description,
            world.SettingNotes,
            world.Appearance,
            WorldMembers.Restore(
                world.Members.Owner,
                world.Members.Contributors,
                world.Members.Readers,
                campaigns.SelectMany(campaign => campaign.Members.Roles.Keys, (campaign, user) => KeyValuePair.Create(user, campaign.Id))),
            world.CreatedAt,
            world.UpdatedAt,
            world.DeletedAt,
            world.Invitations,
            world.RemovedContributors,
            world.Version);
}
