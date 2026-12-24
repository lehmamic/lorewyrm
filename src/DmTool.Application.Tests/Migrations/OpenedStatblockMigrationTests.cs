using DmTool.Application.Statblocks;
using DmTool.Application.Statblocks.Commands.RestoreStatblock;
using DmTool.Application.Statblocks.Queries.DescribeStatblocks;
using DmTool.Application.Statblocks.Queries.ListCampaignStatblocks;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Tests.Migrations;

public sealed class OpenedStatblockMigrationTests
{
    private const string Migrated = """{"ac":14,"from":"1.0.0"}""";

    private readonly MigrationScenario _scenario = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private HandlerContext Context => _scenario.Context;

    private StatblockAccess Access => new(Context.Campaigns);

    [Fact]
    public async Task ListingMigratesOnlyWhatIsOutdated()
    {
        _scenario.Statblock();

        var first = Assert.Single(await ListAsync());
        _scenario.Engine.Calls.Clear();
        var second = Assert.Single(await ListAsync());

        Assert.Equal((Migrated, "1.1.0"), (first.Data, first.StateVersion));
        Assert.Equal(first.Data, second.Data);
        Assert.Empty(_scenario.Engine.Calls);
        Assert.Single(_scenario.Items);
    }

    [Fact]
    public async Task DescribingMigratesTheStatblockAndItsBase()
    {
        var @base = _scenario.Statblock("Captain");
        var guard = _scenario.Statblock();
        guard.BaseOn(@base, isUsedAsBase: false);

        var view = await DescribeAsync(guard);

        Assert.Equal((Migrated, Migrated), (view.Statblock.Data, view.BaseData));
        Assert.Equal((MigrationScenario.Current, MigrationScenario.Current), (guard.StateVersion, @base.StateVersion));
    }

    [Fact]
    public async Task AnOpponentIsMigratedBeforeTheRulesSeeIt()
    {
        var guard = _scenario.Statblock();

        var opponents = await Context.OpponentLoader(_scenario.Engine)
            .LoadStatblocksAsync(_scenario.Campaign, [guard.Id], "en", Token);

        Assert.Equal(Migrated, opponents.Data[guard.Id]);
    }

    [Fact]
    public async Task ARestoredStatblockIsMigrated()
    {
        var guard = _scenario.Statblock();
        guard.Delete(Context.Clock.GetCurrentInstant());

        var restored = await new RestoreStatblockCommandHandler(
                Context.Statblocks, Context.StatblockMigrator(_scenario.Engine), Access, Context.Policy, Context.Clock)
            .Handle(new RestoreStatblockCommand(guard.Id), Token);

        Assert.Equal((Migrated, "1.1.0"), (restored.Data, restored.StateVersion));
    }

    private async Task<IReadOnlyList<StatblockResponse>> ListAsync() =>
        await new ListCampaignStatblocksQueryHandler(
                Context.Campaigns, Context.Statblocks, Context.StatblockMigrator(_scenario.Engine), Context.Policy)
            .Handle(new ListCampaignStatblocksQuery(_scenario.Campaign.Id), Token);

    private async Task<StatblockViewResponse> DescribeAsync(Statblock statblock) =>
        Assert.Single(await new DescribeStatblocksQueryHandler(
                Context.Statblocks,
                Access,
                new StatblockRules(Context.RulePluginSelection, Context.CharacterRuleEngine(_scenario.Engine)),
                Context.StatblockResolver(_scenario.Engine),
                Context.Policy)
            .Handle(new DescribeStatblocksQuery([statblock.Id]), Token));
}
