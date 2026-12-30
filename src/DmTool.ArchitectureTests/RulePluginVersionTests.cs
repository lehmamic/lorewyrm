using System.Text.RegularExpressions;
using DmTool.Application.Abstractions.Persistence;

namespace DmTool.ArchitectureTests;

public sealed partial class RulePluginVersionTests
{
    // They have an answer for a version that was removed
    private static readonly string[] Readers =
        ["RulePluginInstaller.cs", "GetRulePluginQueryHandler.cs", "ListReplacedEntriesQueryHandler.cs"];

    [Fact]
    public void NothingElseLoadsAPluginByItsVersion()
    {
        var readers = BackendSources.In("DmTool.Application", "DmTool.Infrastructure", "DmTool.Server")
            .Where(file => LoadsByVersion(File.ReadAllText(file)))
            .Select(file => Path.GetFileName(file))
            .Order(StringComparer.Ordinal)
            .ToArray();

        Assert.True(
            Readers.Order(StringComparer.Ordinal).SequenceEqual(readers),
            $"Superseded versions are deleted, so nothing may load one by a stored version. Resolve the plugin with "
            + $"RulePluginSelection instead of {nameof(IRulePluginRepository)}.{nameof(IRulePluginRepository.FindByIdAsync)}: "
            + string.Join(", ", readers.Except(Readers)));
    }

    [Theory]
    [InlineData("class A(IRulePluginRepository plugins) { void B() => plugins.FindByIdAsync(id); }", true)]
    [InlineData("class A(IRulePluginRepository plugins, ICharacterRepository all) { void B() => all.FindByIdAsync(id); }", false)]
    [InlineData("class A(ICharacterRepository plugins) { void B() => plugins.FindByIdAsync(id); }", false)]
    public void FindsTheCallOnTheRepositoryOfThePlugins(string source, bool isReader) =>
        Assert.Equal(isReader, LoadsByVersion(source));

    private static bool LoadsByVersion(string source) =>
        Repositories().Matches(source)
            .Select(match => match.Groups[1].Value)
            .Any(name => Regex.IsMatch(source, $@"\b{name}\s*\.\s*FindByIdAsync\("));

    [GeneratedRegex(@"\bIRulePluginRepository\s+(\w+)")]
    private static partial Regex Repositories();
}
