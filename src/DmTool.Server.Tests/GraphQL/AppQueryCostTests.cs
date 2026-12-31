using System.Text.Json;
using System.Text.RegularExpressions;
using DmTool.Server.GraphQL;
using HotChocolate.CostAnalysis;
using HotChocolate.Execution;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace DmTool.Server.Tests.GraphQL;

public sealed partial class AppQueryCostTests
{
    [Fact]
    public async Task EveryQueryOfTheAppStaysWithinTheCostLimit()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var builder = Host.CreateApplicationBuilder();
        builder.AddApiGraphQL();
        await using var services = builder.Services.BuildServiceProvider();
        var executor = await services.GetRequiredService<IRequestExecutorProvider>()
            .GetExecutorAsync(cancellationToken: cancellationToken);

        var queries = AppQueries();
        Assert.True(queries.Count > 0, "No queries of the app found. Run 'npm run relay' in the repository root first.");

        var limits = executor.Schema.Services.GetRequiredService<CostOptions>();
        var problems = new List<string>();

        foreach (var (name, text) in queries)
        {
            var result = await executor.ExecuteAsync(
                OperationRequestBuilder.New().SetDocument(text).ValidateCost().Build(), cancellationToken);
            var cost = JsonSerializer.SerializeToElement(result.ExpectOperationResult().Extensions).GetProperty("operationCost");
            var fieldCost = cost.GetProperty("fieldCost").GetDouble();
            var typeCost = cost.GetProperty("typeCost").GetDouble();

            if (fieldCost > limits.MaxFieldCost || typeCost > limits.MaxTypeCost)
            {
                problems.Add($"{name}: field cost {fieldCost} of {limits.MaxFieldCost}, type cost {typeCost} of {limits.MaxTypeCost}");
            }
        }

        Assert.True(
            problems.Count == 0,
            "The server refuses these queries with 400. Select fewer fields, or put [Cost(0)] on a field that is already loaded with its "
            + $"parent.\n{string.Join('\n', problems)}");
    }

    private static List<(string Name, string Text)> AppQueries()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "DmTool.slnx")))
        {
            directory = directory.Parent;
        }

        var source = directory ?? throw new InvalidOperationException("DmTool.slnx not found above the test output directory.");
        string[] roots = ["packages/shared/src", "web/src", "studio/src/renderer/src"];

        return
        [
            .. from root in roots
               from file in Directory.EnumerateFiles(
                   Path.Combine(source.FullName, root), "*.graphql.ts", SearchOption.AllDirectories)
               let match = QueryText().Match(File.ReadAllText(file))
               where match.Success
               select (Path.GetFileName(file), JsonSerializer.Deserialize<string>(match.Groups[1].Value)!),
        ];
    }

    [GeneratedRegex("""^\s*"text": ("(?:[^"\\]|\\.)*")""", RegexOptions.Multiline)]
    private static partial Regex QueryText();
}
