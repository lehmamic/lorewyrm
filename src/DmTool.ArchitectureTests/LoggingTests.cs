using System.Reflection;
using DmTool.Application.Logging;
using Microsoft.Extensions.Logging;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class LoggingTests
{
    [Fact]
    public void NamesInLogsAreMarkedAsPrivateContent()
    {
        var names = new[] { ApplicationAssembly, InfrastructureAssembly, ServerAssembly }
            .SelectMany(assembly => assembly.GetTypes())
            .SelectMany(type => type.GetMethods(
                BindingFlags.Static | BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly))
            .Where(method => method.GetCustomAttribute<LoggerMessageAttribute>() is not null)
            .SelectMany(method => method.GetParameters())
            .Where(IsName)
            .ToArray();
        var violations = names
            .Where(parameter => parameter.GetCustomAttribute<PrivateContentAttribute>() is null)
            .Select(parameter => $"{parameter.Member.DeclaringType!.FullName}.{parameter.Member.Name}({parameter.Name})")
            .ToArray();

        Assert.NotEmpty(names);
        Assert.True(
            violations.Length == 0,
            "Logs leave the server. Log an id, or mark the name with [PrivateContent]: " + string.Join(", ", violations));
    }

    private static bool IsName(ParameterInfo parameter) =>
        parameter.ParameterType == typeof(string)
        && (parameter.Name!.EndsWith("name", StringComparison.OrdinalIgnoreCase)
            || parameter.Name.EndsWith("title", StringComparison.OrdinalIgnoreCase));
}
