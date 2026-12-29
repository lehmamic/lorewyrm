using System.Text.RegularExpressions;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Characters.Secrets;
using DmTool.Infrastructure;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed partial class CharacterSecretTests
{
    private const string Repository = "DmTool.Infrastructure.Persistence.Characters.MongoCharacterSecretRepository";

    private static readonly string[] Allowed =
        [typeof(CharacterSecrets).FullName!, Repository, typeof(InfrastructureServiceCollectionExtensions).FullName!];

    [Fact]
    public void OnlyOneServiceReachesTheStoredSecrets()
    {
        var users = Instance.Types
            .Where(type => type.Dependencies.Any(dependency =>
                dependency.Target.FullName == typeof(ICharacterSecretRepository).FullName))
            .Select(type => type.FullName)
            .Where(user => user.StartsWith("DmTool.", StringComparison.Ordinal))
            .ToArray();

        Assert.Contains(typeof(CharacterSecrets).FullName, users);
        var violations = users
            .Where(user => !Allowed.Any(type => user == type || user.StartsWith($"{type}+", StringComparison.Ordinal)))
            .ToArray();
        Assert.True(
            violations.Length == 0,
            "Not even the game master may learn of a private secret, so one place decides who reads one. "
            + $"Use {nameof(CharacterSecrets)} instead of {nameof(ICharacterSecretRepository)}: {string.Join(", ", violations)}");
    }

    [Fact]
    public void AgentsAndRulePluginsNeverSeeASecret()
    {
        var kept = Instance.Types.Where(type => KeptAway().IsMatch(type.FullName)).ToArray();

        Assert.Contains(kept, type => type.FullName.StartsWith("DmTool.Server.Mcp.", StringComparison.Ordinal));
        Assert.Contains(kept, type => type.FullName.StartsWith("DmTool.Infrastructure.RuleEngine.", StringComparison.Ordinal));
        var violations = kept
            .Where(type => type.Dependencies.Any(dependency => Secret().IsMatch(dependency.Target.FullName)))
            .Select(type => type.FullName)
            .ToArray();
        Assert.True(
            violations.Length == 0,
            "A secret of a character reaches its author and the game masters it is released to only through the field secrets "
            + $"of GraphQL. Take it out of these tools and rule engine types: {string.Join(", ", violations)}");
    }

    [GeneratedRegex(@"^DmTool\.(Server\.Mcp\.|(\w+\.)*\w*RuleEngine|Application\.Characters\.(CharacterCalculator|CharacterResponse|Play\.))")]
    private static partial Regex KeptAway();

    [GeneratedRegex(@"^DmTool\..*CharacterSecret")]
    private static partial Regex Secret();
}
