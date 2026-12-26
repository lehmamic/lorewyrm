using System.Text.RegularExpressions;

namespace DmTool.ArchitectureTests;

public sealed partial class SharedApiTests
{
    [Fact]
    public void TestsOnTheSharedServerLeaveTheOthersAlone()
    {
        var files = BackendSources.In("DmTool.IntegrationTests")
            .Where(file => SharedApiParameter().IsMatch(File.ReadAllText(file)))
            .ToArray();
        var violations = files
            .SelectMany(file => Violations(File.ReadLines(file))
                .Select(number => $"{Path.GetRelativePath(BackendSources.Root, file)}:{number}"))
            .ToArray();

        Assert.NotEmpty(files);
        Assert.True(
            violations.Length == 0,
            $"Found in {string.Join(", ", violations)}. These lines change or read what all tests on SharedApi share. "
            + "Instead: filter by an id of the test, install a fixture plugin with InstallFixturePluginAsync, "
            + "or take a server of your own with IClassFixture<ApiFactory>.");
    }

    [Theory]
    [InlineData("await administrator.UploadPackageAsync(archive);")]
    [InlineData("""await administrator.PostAsync("/admin/content-packs", content, Token);""")]
    [InlineData("factory.UseKestrel(0);")]
    [InlineData("using var scope = factory.Services.CreateScope();")]
    [InlineData("await mails.CountDocumentsAsync(_ => true);")]
    public void FindsAViolation(string line) => Assert.Equal([2], Violations(["var harmless = 1;", line]));

    private static IEnumerable<int> Violations(IEnumerable<string> lines) =>
        lines.Select((line, index) => (Line: line, Number: index + 1))
            .Where(entry => Forbidden().IsMatch(entry.Line))
            .Select(entry => entry.Number);

    [GeneratedRegex(@"Tests\(SharedApi \w+\)")]
    private static partial Regex SharedApiParameter();

    [GeneratedRegex(@"\bUploadPackageAsync\(|""/admin/|\bUseKestrel\(|\bfactory\.Services\b|_ => true")]
    private static partial Regex Forbidden();
}
