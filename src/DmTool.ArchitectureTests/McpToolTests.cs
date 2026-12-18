using System.Reflection;
using Mediator;
using ModelContextProtocol.Server;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class McpToolTests
{
    private static readonly Type[] ToolTypes =
        [.. ServerAssembly.GetTypes().Where(type => type.GetCustomAttribute<McpServerToolTypeAttribute>() is not null)];

    [Fact]
    public void ToolsOnlySendMessages()
    {
        Assert.NotEmpty(ToolTypes);
        Assert.All(ToolTypes, type =>
        {
            Assert.Equal("DmTool.Server.Mcp", type.Namespace);
            Assert.Equal([typeof(IMediator)], Assert.Single(type.GetConstructors()).GetParameters().Select(parameter => parameter.ParameterType));
        });
    }
}
