using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using Vogen;

namespace DmTool.Domain.Tests.Compendium;

public sealed class CompendiumEntryIdTests
{
    [Fact]
    public void SplitsIntoSystemTypeAndSlug()
    {
        var id = CompendiumEntryId.From("dnd-2024:magic-item:bag-of-holding");

        Assert.Equal(RuleSystemId.From("dnd-2024"), id.SystemId);
        Assert.Equal("magic-item", id.Type);
        Assert.Equal("bag-of-holding", id.Slug);
    }

    [Theory]
    [InlineData("dnd-2024:spell")]
    [InlineData("dnd-2024:spell:Fire-Bolt")]
    [InlineData("dnd-2024::fire-bolt")]
    [InlineData("dnd-2024:spell:fire-bolt:extra")]
    public void RejectsMalformedIds(string value) =>
        Assert.Throws<ValueObjectValidationException>(() => CompendiumEntryId.From(value));
}
