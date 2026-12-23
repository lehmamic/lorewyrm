using DmTool.Domain.RuleSystems;

namespace DmTool.Domain.Tests.RuleSystems;

public sealed class RuleSystemCatalogTests
{
    [Fact]
    public void DnD2024IsTheOnlyActiveSystem() =>
        Assert.Equal([RuleSystemCatalog.DnD2024], RuleSystemCatalog.All.Where(system => system.IsActive).Select(system => system.Id));

    [Fact]
    public void PlannedSystemsAreNotAvailableYet() =>
        Assert.Throws<DomainException>(() => RuleSystemCatalog.Get(RuleSystemId.From("mausritter")).EnsureActive());

    [Fact]
    public void UnknownSystemsAreRejected() =>
        Assert.Throws<DomainException>(() => RuleSystemCatalog.Get(RuleSystemId.From("gurps")));

    [Fact]
    public void IdsAreLowerCaseSlugs() => Assert.False(RuleSystemId.TryFrom("D&D", out _));
}
