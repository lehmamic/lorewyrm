using DmTool.Domain.RulePlugins;
using DmTool.Infrastructure.Persistence.RulePlugins;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoPublishedStudioRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task KeepsOnlyTheNewestStudio()
    {
        var repository = new MongoPublishedStudioRepository(mongo.NewDatabase());
        Assert.Null(await repository.FindAsync(Token));

        await repository.SaveAsync(new PublishedStudio("0.11.0", [ApiVersion.From("1.48")]), Token);
        await repository.SaveAsync(new PublishedStudio("0.12.0", [ApiVersion.From("1.60"), ApiVersion.From("2.3")]), Token);

        var newest = await repository.FindAsync(Token);
        Assert.Equal("0.12.0", newest!.Version);
        Assert.Equal([ApiVersion.From("1.60"), ApiVersion.From("2.3")], newest.PluginApis);
    }
}
