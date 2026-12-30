using System.Diagnostics;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Mail;
using DmTool.Application.Migrations;
using DmTool.Application.RulePlugins;
using DmTool.Application.RuleSystems;
using DmTool.Domain.RulePlugins;
using DmTool.Infrastructure.Compendium;
using DmTool.Infrastructure.Images;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.Migrations;
using DmTool.Infrastructure.Persistence.RulePlugins;
using DmTool.IntegrationTests.Persistence;
using Microsoft.Extensions.Logging.Abstractions;
using NodaTime;

namespace DmTool.IntegrationTests.Compendium;

public sealed class RealContentPackImportTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    public const string PackPathVariable = "DMTOOL_CONTENT_PACK_PATH";

    [Fact(Explicit = true)]
    public async Task ImportsTheContentPacksOfAFolderTwice()
    {
        var token = TestContext.Current.CancellationToken;
        var path = Environment.GetEnvironmentVariable(PackPathVariable)
                   ?? throw new InvalidOperationException($"Set {PackPathVariable} to a folder of content packs.");
        var database = mongo.NewDatabase();
        await new CompendiumEntryIndexes().CreateAsync(database, token);
        var handler = new ImportContentPackCommandHandler(new ContentPackImporter(
            new MongoCompendiumRepository(database, new CompendiumEntryCache()), new MongoBookContentRepository(database), new MongoContentPackRepository(database, new ContentPackCache()),
            new GridFsImageStore(database),
            new RuleSystemDirectory(
                new MongoRulePluginRepository(database, new RulePluginCache()), new PluginUpdatePolicy(PreferPrereleases: false)),
            new RulePluginSelection(
                new MongoRulePluginRepository(database, new RulePluginCache()), new PluginUpdatePolicy(PreferPrereleases: false)),
            new PublicAddress("https://lorewyrm.example"),
            SystemClock.Instance),
            new ContentPackWriteLock(),
            new MigrationRuns(
                new MongoMigrationRunRepository(database, SystemClock.Instance),
                new RulePluginSelection(
                    new MongoRulePluginRepository(database, new RulePluginCache()), new PluginUpdatePolicy(PreferPrereleases: false)),
                new EntryReplacementCatalog(
                    new MongoCompendiumRepository(database, new CompendiumEntryCache()), new MongoRulePluginRepository(database, new RulePluginCache())),
                SystemClock.Instance));
        var reader = new ContentPackFolderReader(
            new CompendiumOptions { PackPath = path }, NullLogger<ContentPackFolderReader>.Instance);
        var packs = await reader.ListAsync(token);

        Assert.NotEmpty(packs);
        foreach (var pack in packs)
        {
            foreach (var expected in new[] { ImportStatus.Imported, ImportStatus.Unchanged })
            {
                var watch = Stopwatch.StartNew();
                var result = await handler.Handle(new ImportContentPackCommand(pack.Pack, pack.Images), token);

                TestContext.Current.TestOutputHelper?.WriteLine(
                    $"{result.PackId} {result.Version}: {result.Status}, {result.Added} added, {result.Unchanged} unchanged, "
                    + $"{pack.Images.Count} images, {watch.ElapsedMilliseconds} ms");
                Assert.Equal(expected, result.Status);
            }
        }
    }
}
