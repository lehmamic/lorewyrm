using DmTool.Server.GraphQL;
using HotChocolate.Execution;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace DmTool.Server.Tests.GraphQL;

public sealed class GraphQLSchemaTests
{
    private const string UpdateVariable = "DMTOOL_UPDATE_SCHEMA";

    [Fact]
    public async Task CommittedSchemaMatchesServerSchema()
    {
        var builder = Host.CreateApplicationBuilder();
        builder.AddApiGraphQL();
        await using var services = builder.Services.BuildServiceProvider();

        var executor = await services.GetRequiredService<IRequestExecutorProvider>()
            .GetExecutorAsync(cancellationToken: TestContext.Current.CancellationToken);
        var actual = Normalize(executor.Schema.ToString());

        var path = SchemaPath();

        if (Environment.GetEnvironmentVariable(UpdateVariable) == "1")
        {
            await File.WriteAllTextAsync(path, actual, TestContext.Current.CancellationToken);
        }

        var committed = File.Exists(path)
            ? Normalize(await File.ReadAllTextAsync(path, TestContext.Current.CancellationToken))
            : string.Empty;

        Assert.True(
            committed == actual,
            $"src/schema.graphql is out of date. Run 'npm run schema:export' in the repository root.\n\nExpected:\n{actual}");
    }

    private static string Normalize(string schema) => schema.ReplaceLineEndings("\n").Trim() + "\n";

    private static string SchemaPath()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);

        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "DmTool.slnx")))
        {
            directory = directory.Parent;
        }

        return directory is null
            ? throw new InvalidOperationException("DmTool.slnx not found above the test output directory.")
            : Path.Combine(directory.FullName, "schema.graphql");
    }
}
