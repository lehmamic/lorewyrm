using DmTool.Domain.RulePlugins;
using Vogen;

namespace DmTool.Domain.Tests.RulePlugins;

public sealed class ApiVersionTests
{
    [Fact]
    public void ReadsMajorAndMinor()
    {
        var api = ApiVersion.From("1.12");

        Assert.Equal(1, api.Major);
        Assert.Equal(12, api.Minor);
    }

    [Theory]
    [InlineData("1")]
    [InlineData("0.1")]
    [InlineData("1.0.0")]
    [InlineData("1.01")]
    [InlineData("beta")]
    public void RejectsAnInvalidApiVersion(string value) =>
        Assert.Throws<ValueObjectValidationException>(() => ApiVersion.From(value));
}
