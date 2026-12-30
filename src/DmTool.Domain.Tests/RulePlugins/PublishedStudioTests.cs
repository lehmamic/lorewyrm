using DmTool.Domain.RulePlugins;

namespace DmTool.Domain.Tests.RulePlugins;

public sealed class PublishedStudioTests
{
    [Theory]
    [InlineData("0.10.0")]
    [InlineData("0.11.0")]
    public void AStudioPublishedBeforeTheFileRunsApi148(string version)
    {
        var compatibility = PublishedStudio.WithoutFile(version).Compatibility!;

        Assert.True(compatibility.IsSupported(ApiVersion.From("1.48")));
        Assert.False(compatibility.IsSupported(ApiVersion.From("1.49")));
    }

    [Fact]
    public void AnUnknownStudioWithoutTheFileHasNoKnownApi() =>
        Assert.Null(PublishedStudio.WithoutFile("0.12.0").Compatibility);
}
