using System.Text.Json;
using DmTool.Application;
using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Server.GraphQL;
using DmTool.Testing;
using HotChocolate;
using HotChocolate.Execution;
using HotChocolate.Types.Relay;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using NSubstitute;

namespace DmTool.Server.Tests.GraphQL.Compendium;

public sealed class CompendiumLinkTargetsTests
{
    private const string ClosedBook = "lantern-atlas";

    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _viewer = UserId.New();
    private readonly ICurrentUser _currentUser = Substitute.For<ICurrentUser>();
    private readonly ICampaignRepository _campaigns = Substitute.For<ICampaignRepository>();
    private readonly IBookLicenseRepository _licenses = Substitute.For<IBookLicenseRepository>();
    private readonly Campaign _campaign;

    public CompendiumLinkTargetsTests()
    {
        _currentUser.IsAuthenticated.Returns(true);
        _currentUser.Id.Returns(_viewer);
        _campaign = CampaignFactory.Start(WorldFactory.Own(_gameMaster), _gameMaster);
        _campaigns.FindByIdAsync(_campaign.Id, Arg.Any<CancellationToken>()).Returns(_campaign);
        _licenses.ListByUsersAsync(Arg.Any<IReadOnlyCollection<UserId>>(), Arg.Any<CancellationToken>())
            .Returns([]);
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(false, "Rope Knot")]
    [InlineData(true, "Lantern Oath, Rope Knot")]
    public async Task ANameOfABookNeedsItsLicense(bool hasLicense, string names)
    {
        var result = await ExecuteAsync(
            _ => """{ compendiumLinkTargets(systemId: "dnd-2024", includeOwnBooks: true) { name } }""", hasLicense);

        var targets = result.GetProperty("data").GetProperty("compendiumLinkTargets").EnumerateArray();
        Assert.Equal(names, string.Join(", ", targets.Select(target => target.GetProperty("name").GetString())));
    }

    [Fact]
    public async Task ServesTheFormsInTheAskedLanguageAndNoneOfAClosedBook()
    {
        var result = await ExecuteAsync(
            _ => """{ compendiumLinkTargets(systemId: "dnd-2024", locale: "de-CH") { name wordForms listForms } }""");

        var target = Assert.Single(result.GetProperty("data").GetProperty("compendiumLinkTargets").EnumerateArray());
        Assert.Equal(
            """{"name":"Seilknoten","wordForms":["Seilknotens"],"listForms":["Knoten"]}""",
            JsonSerializer.Serialize(target));
        Assert.DoesNotContain("Laternen", result.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task ServesTheNamesAndFormsOfEveryLanguageAndNoneOfAClosedBook()
    {
        var result = await ExecuteAsync(
            _ => """{ compendiumLinkTargets(systemId: "dnd-2024") { texts { language name wordForms listForms } } }""");

        var target = Assert.Single(result.GetProperty("data").GetProperty("compendiumLinkTargets").EnumerateArray());
        Assert.Equal(
            """[{"language":"de","name":"Seilknoten","wordForms":["Seilknotens"],"listForms":["Knoten"]},"""
            + """{"language":"en","name":"Rope Knot","wordForms":[],"listForms":[]}]""",
            JsonSerializer.Serialize(target.GetProperty("texts")));
        Assert.DoesNotContain("Laternen", result.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task ServesAFormOfALanguageWithoutAName()
    {
        var result = await ExecuteAsync(
            _ => """{ compendiumLinkTargets(systemId: "dnd-2024", includeOwnBooks: true) { texts { language name } } }""",
            hasLicense: true);

        var texts = result.GetProperty("data").GetProperty("compendiumLinkTargets").EnumerateArray()
            .Select(target => JsonSerializer.Serialize(target.GetProperty("texts")));
        Assert.Contains("""[{"language":"de","name":null},{"language":"en","name":"Lantern Oath"}]""", texts);
    }

    [Fact]
    public async Task ACampaignThatIsNotVisibleIsNotFoundAsForTheEntries()
    {
        var links = await ExecuteAsync(
            campaignId => $$"""{ compendiumLinkTargets(systemId: "dnd-2024", campaignId: "{{campaignId}}") { name } }""");
        var entries = await ExecuteAsync(
            campaignId => $$"""{ compendiumEntries(systemId: "dnd-2024", campaignId: "{{campaignId}}") { totalCount } }""");

        var error = ErrorOf(links);
        Assert.Contains("not found", error.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(ErrorOf(entries), error);
    }

    private static (string Message, string Code) ErrorOf(JsonElement result)
    {
        var error = Assert.Single(result.GetProperty("errors").EnumerateArray());
        return (
            error.GetProperty("message").GetString()!,
            error.GetProperty("extensions").GetProperty("code").GetString()!);
    }

    private async Task<JsonElement> ExecuteAsync(Func<string, string> query, bool hasLicense = false)
    {
        if (hasLicense)
        {
            var license = BookLicense.Assign(
                _viewer, BookId.From($"dnd-2024:{ClosedBook}"), UserId.New(), WorldFactory.CreatedAt);
            _licenses.ListByUsersAsync(Arg.Any<IReadOnlyCollection<UserId>>(), Arg.Any<CancellationToken>())
                .Returns([license]);
        }

        var compendium = Substitute.For<ICompendiumRepository>();
        compendium.ListNamesAsync(RuleSystemCatalog.DnD2024, SourceAccess.OnlyOpen, Token)
            .ReturnsForAnyArgs(call => NamesOpenTo(call.Arg<SourceAccess>()));
        compendium.ListReplacementsAsync(RuleSystemCatalog.DnD2024, [], Token)
            .ReturnsForAnyArgs(new CompendiumReplacements([], new HashSet<CompendiumEntryId>()));

        var builder = Host.CreateApplicationBuilder();
        builder.AddApiGraphQL();
        builder.Services
            .AddApplication()
            .AddSingleton(new PluginUpdatePolicy(PreferPrereleases: false))
            .AddSingleton(_currentUser)
            .AddSingleton(_campaigns)
            .AddSingleton(_licenses)
            .AddSingleton(compendium)
            .AddSingleton<ICompendiumEntryReader>(compendium)
            .AddSingleton(Substitute.For<IBookUnlockRepository>())
            .AddSingleton(Substitute.For<IContentPackRepository>())
            .AddSingleton(Substitute.For<IRulePluginRepository>());
        await using var services = builder.Services.BuildServiceProvider();
        await using var scope = services.CreateAsyncScope();

        var executor = await services.GetRequiredService<IRequestExecutorProvider>()
            .GetExecutorAsync(cancellationToken: Token);
        var campaignId = executor.Schema.Services.GetRequiredService<INodeIdSerializer>()
            .Format("Campaign", _campaign.Id);

        var result = await executor.ExecuteAsync(
            OperationRequestBuilder.New()
                .SetDocument(query(campaignId))
                .SetServices(scope.ServiceProvider)
                .Build(),
            Token);

        return JsonDocument.Parse(result.ToJson()).RootElement;
    }

    private static CompendiumEntryName[] NamesOpenTo(SourceAccess access)
    {
        CompendiumEntry[] entries =
        [
            CompendiumEntryFactory.Layered(
                "dnd-2024:feat:lantern-oath",
                CompendiumEntryFactory.Layer(
                    sources: [new EntrySource(ClosedBook, SourceKind.Book, 1)],
                    name: CompendiumEntryFactory.Text("Lantern Oath"),
                    forms: CompendiumEntryFactory.Forms(["Laternenschwurs"], ["Laternen"], "de"))),
            CompendiumEntryFactory.Layered(
                "dnd-2024:item:rope-knot",
                CompendiumEntryFactory.SrdLayer(
                    name: CompendiumEntryFactory.Text("Rope Knot", "Seilknoten"),
                    forms: CompendiumEntryFactory.Forms(["Seilknotens"], ["Knoten"], "de"))),
        ];

        return
        [
            .. entries
                .Select(entry => entry.Read(access))
                .Where(entry => !entry.Restricted)
                .Select(entry => new CompendiumEntryName(entry.Id, entry.Name, entry.OriginalLanguage) { Forms = entry.Forms }),
        ];
    }
}
