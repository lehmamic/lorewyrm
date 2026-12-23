using DmTool.Domain.Appearances;
using DmTool.Domain.Authorization;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Worlds;

public sealed class WorldTests
{
    private static readonly UserId Owner = UserId.New();
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));

    [Fact]
    public void CreatesAnOwnWorldOwnedByTheCreator()
    {
        var world = World.CreateOwn(Owner, "  Aerthos  ", " ", Appearance.Default, WorldFactory.CreatedAt);

        Assert.Equal("Aerthos", world.Name);
        Assert.Equal(WorldKind.Own, world.Kind);
        Assert.Null(world.Setting);
        Assert.Null(world.Description);
        Assert.Equal(WorldRole.Owner, world.Members.RoleOf(Owner));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void RejectsAnEmptyName(string name) =>
        Assert.Throws<DomainException>(() => World.CreateOwn(Owner, name, null, Appearance.Default, WorldFactory.CreatedAt));

    [Fact]
    public void RejectsATooLongName() =>
        Assert.Throws<DomainException>(() =>
            World.CreateOwn(Owner, new string('a', World.NameMaxLength + 1), null, Appearance.Default, WorldFactory.CreatedAt));

    [Fact]
    public void CreatesAnOfficialSettingOfARuleSystem()
    {
        var world = WorldFactory.Eberron(Owner);

        Assert.Equal(WorldKind.OfficialSetting, world.Kind);
        Assert.Equal(new OfficialSetting(RuleSystemCatalog.DnD2024, "Eberron"), world.Setting);
        Assert.True(world.IsSetting(RuleSystemCatalog.DnD2024, " eberron "));
    }

    [Fact]
    public void RejectsAnOfficialSettingOfAPlannedRuleSystem() =>
        Assert.Throws<DomainException>(() =>
            World.CreateOfficialSetting(
                Owner,
                RuleSystemCatalog.Get(RuleSystemId.From("mausritter")),
                "The Mouse Kingdoms",
                null,
                Appearance.Default,
                WorldFactory.CreatedAt));

    [Fact]
    public void AcceptsAnOfficialSettingOfAnActiveSystemOutsideTheCatalog()
    {
        var chess = new RuleSystem(RuleSystemId.From("chess"), "Chess", RuleSystemStatus.Active, []);

        var world = World.CreateOfficialSetting(Owner, chess, "The Board", null, Appearance.Default, WorldFactory.CreatedAt);

        Assert.Equal(new OfficialSetting(chess.Id, "The Board"), world.Setting);
    }

    [Fact]
    public void OnlyOfficialSettingsHaveSettingNotes()
    {
        var own = WorldFactory.Own(Owner);
        var setting = WorldFactory.Eberron(Owner);

        Assert.Throws<DomainException>(() => own.Update("Aerthos", null, "Notes", Later));
        setting.Update("Eberron", "Pulp", "Dragonmarks matter", Later);

        Assert.Equal("Dragonmarks matter", setting.SettingNotes);
        Assert.Equal(Later, setting.UpdatedAt);
    }

    [Fact]
    public void ChangesTheAppearance()
    {
        var world = WorldFactory.Own(Owner);
        var appearance = new Appearance(AppearanceColor.Teal, ImageId.New());

        world.ChangeAppearance(appearance, Later);

        Assert.Equal(appearance, world.Appearance);
    }

    [Fact]
    public void DeletesAndRestores()
    {
        var world = WorldFactory.Own(Owner);

        world.Delete(0, Later);
        Assert.True(world.IsDeleted);
        Assert.Throws<DomainException>(() => world.Update("Other", null, null, Later));

        world.Restore(Later);
        Assert.False(world.IsDeleted);
    }

    [Fact]
    public void AWorldWithCampaignsCannotBeDeleted()
    {
        var world = WorldFactory.Own(Owner);

        Assert.Throws<DomainException>(() => world.Delete(1, Later));
        Assert.False(world.IsDeleted);
    }
}
