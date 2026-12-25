using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using DmTool.Domain.Authorization;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.RulePlugins;
using static DmTool.IntegrationTests.Compendium.LicensedBooksFixture;

namespace DmTool.IntegrationTests.Compendium;

public sealed class BookLicenseApiTests(LicensedBooksFixture fixture) : IClassFixture<LicensedBooksFixture>
{
    private static readonly string[] SrdEntries = [SrdRule, SrdAndFirst, SrdVariant];

    private static readonly string[] AllEntries =
        [.. SrdEntries.Concat([InFirst, InSecond, InBoth]).Order(StringComparer.Ordinal)];

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private ApiFactory Api => fixture.Api;

    [Theory]
    [InlineData("{ books { id } }")]
    [InlineData("{ books(includeOpen: true) { version entryCount ownerCount ownerNames } }")]
    [InlineData("{ bookOwners { nodes { email } } }")]
    [InlineData("""{ bookOwners(bookId: "dnd-2024:sample-book") { totalCount nodes { displayName } } }""")]
    [InlineData("""mutation { assignBook(input: { userId: "Qm9va093bmVyOjAxOTNkMGM4ZjRhMDdkM2U4ZjFhMmIzYzRkNWU2Zjcw", bookId: "dnd-2024:sample-book" }) { bookOwner { email } } }""")]
    [InlineData("""mutation { revokeBook(input: { userId: "Qm9va093bmVyOjAxOTNkMGM4ZjRhMDdkM2U4ZjFhMmIzYzRkNWU2Zjcw", bookId: "dnd-2024:sample-book" }) { bookOwner { email } } }""")]
    public async Task OthersThanAdministratorsAreRefused(string operation)
    {
        using var client = NewUser();

        var result = await client.GraphQLAsync(operation, allowErrors: true);

        Assert.Equal("FORBIDDEN", result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
        Assert.DoesNotContain("@example.com", result.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task TheViewerKnowsWhetherTheyAreAnAdministrator()
    {
        using var user = NewUser();
        using var administrator = Api.CreateAdministratorClient();

        Assert.False(await IsAdministrator(user));
        Assert.True(await IsAdministrator(administrator));
    }

    [Fact]
    public async Task AnAdministratorListsTheBooksOfThePacks()
    {
        using var administrator = Api.CreateAdministratorClient();

        var result = await administrator.GraphQLAsync("""{ books(locale: "de") { id systemId name } }""");

        Assert.Equal(
            [(FirstBook, "dnd-2024", "Beispiel-Handbuch"), (SecondBook, "dnd-2024", "Zweites Handbuch")],
            result.GetProperty("data").GetProperty("books").EnumerateArray().Select(book => (
                book.GetProperty("id").GetString()!, book.GetProperty("systemId").GetString()!, book.GetProperty("name").GetString()!)));
    }

    [Fact]
    public async Task AnAdministratorFindsUsersByNameAndEmailAndSwitchesTheirBooks()
    {
        var subject = $"reader-{Guid.NewGuid():N}";
        var name = $"Zoë {Guid.NewGuid():N}";
        using var user = Api.CreateClientFor(subject, name);
        await Api.AssignBookAsync(user, FirstBook);
        await Api.AssignBookAsync(user, SecondBook);
        await Api.RevokeBookAsync(user, FirstBook);
        using var administrator = Api.CreateAdministratorClient();

        foreach (var search in new[] { name.ToUpperInvariant(), $"{subject}@EXAMPLE" })
        {
            var result = await administrator.GraphQLAsync(
                "query($search: String) { bookOwners(search: $search) { totalCount nodes { displayName email bookIds } } }",
                new { search });

            var owners = result.GetProperty("data").GetProperty("bookOwners");
            Assert.Equal(1, owners.GetProperty("totalCount").GetInt32());
            var owner = owners.GetProperty("nodes")[0];
            Assert.Equal((name, $"{subject}@example.com"), (owner.GetProperty("displayName").GetString(), owner.GetProperty("email").GetString()));
            Assert.Equal([SecondBook], owner.GetProperty("bookIds").EnumerateArray().Select(book => book.GetString()));
        }
    }

    [Fact]
    public async Task WithoutACampaignTheCompendiumShowsOnlyTheSrdEvenToOwners()
    {
        using var owner = NewUser();
        await Api.CreateCampaignWithBooksAsync(owner, FirstBook, SecondBook);

        Assert.Equal(SrdEntries, await Search(owner, null));
        AssertOnlyTheName(await ById(owner, null, InFirst), "Cave Toad");
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task AnAdministratorReadsEveryEntryWithoutAnAssignmentAndWithoutACampaign(bool includeOwnBooks)
    {
        using var administrator = Api.CreateAdministratorClient();

        Assert.Equal(AllEntries, await Search(administrator, null, includeOwnBooks: includeOwnBooks));
        foreach (var id in new[] { InFirst, InSecond })
        {
            Assert.False((await ById(administrator, null, id, includeOwnBooks)).GetProperty("restricted").GetBoolean());
        }

        var url = (await ById(administrator, null, InFirst, includeOwnBooks)).GetProperty("imageUrl").GetString()!;
        Assert.Equal(HttpStatusCode.OK, await StatusOf(administrator, url));
        using var other = NewUser();
        Assert.Equal(HttpStatusCode.NotFound, await StatusOf(other, url));
    }

    [Fact]
    public async Task AnAdministratorReadsInTheirCampaignOnlyWhatIsUnlocked()
    {
        using var administrator = Api.CreateAdministratorClient();
        using var player = NewUser();
        var campaignId = await administrator.CreateCampaignAsync();
        await Api.JoinAsync(campaignId, player);

        Assert.Equal(AllEntries, await Search(administrator, null));
        foreach (var includeOwnBooks in new[] { false, true })
        {
            Assert.Equal(
                includeOwnBooks ? AllEntries : SrdEntries,
                await Search(administrator, campaignId, includeOwnBooks: includeOwnBooks));
        }

        Assert.Equal(SrdEntries, await SearchUnlocked(administrator, campaignId));
        Assert.Equal(SrdEntries, await Search(player, campaignId));
        Assert.Equal(SrdEntries, await SearchUnlocked(administrator, null));
        AssertOnlyTheName(await ById(administrator, campaignId, InFirst), "Cave Toad");

        var refused = await administrator.TryCallToolAsync(
            "create_statblock", new { campaignId = BookClient.ToGuid(campaignId), name = "Den mother", baseEntryId = InFirst });
        Assert.True(refused.IsError);

        await administrator.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, FirstBook);

        Assert.Equal(
            SrdEntries.Append(InFirst).Append(InBoth).Order(StringComparer.Ordinal), await Search(administrator, campaignId));
        Assert.False((await ById(administrator, campaignId, InFirst)).GetProperty("restricted").GetBoolean());
        AssertOnlyTheName(await ById(administrator, campaignId, InSecond));
    }

    [Fact]
    public async Task McpGivesAnAdministratorNothingLockedInACampaign()
    {
        using var administrator = Api.CreateAdministratorClient(Guid.NewGuid().ToString("N"));
        var globalId = await administrator.CreateCampaignAsync();
        var campaignId = BookClient.ToGuid(globalId);
        var ids = new[] { InFirst };
        async Task<(int Found, JsonElement Entry, int Rolls)> Read(Guid? campaign) => (
            (await administrator.CallToolAsync("search_compendium", new { systemId = "dnd-2024", campaignId = campaign }))
                .GetProperty("totalCount").GetInt32(),
            (await administrator.CallToolAsync("get_compendium_entries", new { ids, campaignId = campaign }))[0],
            (await administrator.CallToolAsync("describe_entry_rolls", new { entryId = InFirst, campaignId = campaign }))
                .GetArrayLength());

        var everywhere = await Read(null);
        Assert.Equal((AllEntries.Length, 1), (everywhere.Found, everywhere.Rolls));
        Assert.False(everywhere.Entry.GetProperty("restricted").GetBoolean());

        var closed = await Read(campaignId);
        Assert.Equal((SrdEntries.Length, 0), (closed.Found, closed.Rolls));
        AssertOnlyTheName(closed.Entry);

        await administrator.SwitchCampaignBookAsync("unlockCampaignBook", globalId, FirstBook);

        var open = await Read(campaignId);
        Assert.Equal((SrdEntries.Length + 2, 1), (open.Found, open.Rolls));
        Assert.False(open.Entry.GetProperty("restricted").GetBoolean());
    }

    [Fact]
    public async Task ForTheCharacterOfSomeoneElseOwnBooksCountOnlyWithoutACampaign()
    {
        using var administrator = Api.CreateAdministratorClient(Guid.NewGuid().ToString("N"));
        var campaignId = await administrator.CreateCampaignAsync();

        var (found, byId) = await ForOthersCharacter(administrator);
        Assert.Equal(SrdEntries, found);
        Assert.True(byId);

        await Api.AssignBookAsync(administrator, FirstBook);

        (found, byId) = await ForOthersCharacter(administrator);
        Assert.Equal([.. SrdEntries.Append(InFirst).Append(InBoth).Order(StringComparer.Ordinal)], found);
        Assert.False(byId);

        (found, byId) = await ForOthersCharacter(administrator, campaignId);
        Assert.Equal(SrdEntries, found);
        Assert.True(byId);
    }

    [Fact]
    public async Task AnAdministratorUnlocksWithoutAnAssignmentAndThePlayersReadItEvenAfterTheRoleIsGone()
    {
        var subject = Guid.NewGuid().ToString("N");
        using var administrator = Api.CreateAdministratorClient(subject);
        using var player = NewUser();
        var campaignId = await administrator.CreateCampaignAsync();
        await Api.JoinAsync(campaignId, player);

        var books = (await administrator.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, FirstBook)).EnumerateArray().ToArray();

        Assert.Equal(
            [(FirstBook, true, true, true), (SecondBook, false, false, true)],
            books.Select(book => (
                book.GetProperty("bookId").GetString()!, book.GetProperty("isOpen").GetBoolean(),
                book.GetProperty("unlockedByViewer").GetBoolean(), book.GetProperty("viewerCanUnlock").GetBoolean())));
        var open = SrdEntries.Append(InFirst).Append(InBoth).Order(StringComparer.Ordinal).ToArray();
        Assert.Equal(open, await Search(player, campaignId));
        AssertOnlyTheName(await ById(player, campaignId, InSecond));

        using var former = Api.CreateClientFor(subject);
        Assert.Equal(open, await Search(former, campaignId));
        Assert.Equal(open, await Search(player, campaignId));
        Assert.Equal(SrdEntries, await Search(former, null));
        Assert.Equal(open, await Search(former, null, includeOwnBooks: true));

        await Api.RevokeBookAsync(former, FirstBook);
        Assert.Equal(SrdEntries, await Search(player, campaignId));
    }

    [Fact]
    public async Task TheAdministratorRoleOpensNoForeignCampaign()
    {
        using var gameMaster = NewUser();
        using var administrator = Api.CreateAdministratorClient();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, FirstBook);

        var refused = await administrator.GraphQLAsync(
            """query($campaignId: ID) { compendiumEntries(systemId: "dnd-2024", campaignId: $campaignId) { totalCount } }""",
            new { campaignId },
            allowErrors: true);

        Assert.Equal("NOT_FOUND", refused.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
    }

    [Fact]
    public async Task AnAdministratorSeesTheSourcesWithTheirPackAndWhoHasThem()
    {
        var name = $"Aaa {Guid.NewGuid():N}";
        using var owner = Api.CreateClientFor(Guid.NewGuid().ToString("N"), name);
        using var administrator = Api.CreateAdministratorClient();
        await Api.AssignBookAsync(owner, SecondBook);

        var data = (await administrator.GraphQLAsync(
            """
            query($bookId: ID, $search: String) {
              books(includeOpen: true) { id ruleSystemName isLicensed version entryCount ownerCount ownerNames }
              bookOwners(bookId: $bookId, search: $search) { totalCount nodes { displayName bookIds } }
            }
            """,
            new { bookId = SecondBook, search = name })).GetProperty("data");

        var books = data.GetProperty("books").EnumerateArray().ToDictionary(book => book.GetProperty("id").GetString()!);
        Assert.Equal(3, books.Count);
        Assert.False(books["dnd-2024:sample-srd"].GetProperty("isLicensed").GetBoolean());
        var second = books[SecondBook];
        Assert.Equal(("D&D 5.5e (2024)", true, 2), (
            second.GetProperty("ruleSystemName").GetString(), second.GetProperty("isLicensed").GetBoolean(),
            second.GetProperty("entryCount").GetInt32()));
        Assert.NotEqual(string.Empty, second.GetProperty("version").GetString());
        Assert.True(second.GetProperty("ownerCount").GetInt32() >= 1);
        Assert.InRange(second.GetProperty("ownerNames").GetArrayLength(), 1, 3);
        Assert.Equal(name, Assert.Single(data.GetProperty("bookOwners").GetProperty("nodes").EnumerateArray())
            .GetProperty("displayName").GetString());

        await Api.RevokeBookAsync(owner, SecondBook);
        var after = await administrator.GraphQLAsync(
            "query($bookId: ID, $search: String) { bookOwners(bookId: $bookId, search: $search) { totalCount } }",
            new { bookId = SecondBook, search = name });
        Assert.Equal(0, after.GetProperty("data").GetProperty("bookOwners").GetProperty("totalCount").GetInt32());
    }

    [Fact]
    public async Task OnRequestTheOwnBooksAreOpenWithoutACampaignButOnlyForTheirOwner()
    {
        using var owner = NewUser();
        using var stranger = NewUser();
        await Api.AssignBookAsync(owner, FirstBook);

        Assert.Equal(
            SrdEntries.Append(InFirst).Append(InBoth).Order(StringComparer.Ordinal),
            await Search(owner, null, includeOwnBooks: true));
        Assert.False((await ById(owner, null, InFirst, includeOwnBooks: true)).GetProperty("restricted").GetBoolean());

        Assert.Equal(SrdEntries, await Search(stranger, null, includeOwnBooks: true));
        AssertOnlyTheName(await ById(stranger, null, InFirst, includeOwnBooks: true), "Cave Toad");

        await Api.RevokeBookAsync(owner, FirstBook);
        Assert.Equal(SrdEntries, await Search(owner, null, includeOwnBooks: true));
    }

    [Fact]
    public async Task InACampaignTheOwnBooksAreOpenOnlyOnRequest()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, SecondBook);
        await Api.JoinAsync(campaignId, player);
        await Api.AssignBookAsync(player, FirstBook);

        Assert.DoesNotContain(InFirst, await Search(player, campaignId));
        var withOwn = await Search(player, campaignId, includeOwnBooks: true);
        Assert.Contains(InFirst, withOwn);
        Assert.Contains(InSecond, withOwn);
        Assert.DoesNotContain(InFirst, await Search(gameMaster, campaignId, includeOwnBooks: true));
    }

    [Theory]
    [InlineData(FirstBook, InFirst, InSecond)]
    [InlineData(SecondBook, InSecond, InFirst)]
    public async Task ABookOpensOnlyItsOwnEntries(string book, string open, string locked)
    {
        using var gameMaster = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, book);

        Assert.Equal(
            SrdEntries.Append(open).Append(InBoth).Order(StringComparer.Ordinal), await Search(gameMaster, campaignId));
        Assert.Empty(await Search(gameMaster, campaignId, locked.Split(':')[2]));
        Assert.False((await ById(gameMaster, campaignId, open)).GetProperty("restricted").GetBoolean());
        Assert.False((await ById(gameMaster, campaignId, InBoth)).GetProperty("restricted").GetBoolean());
        AssertOnlyTheName(await ById(gameMaster, campaignId, locked));
    }

    [Fact]
    public async Task AnUnlockAppliesToThePlayersOfTheCampaignAndNowhereElse()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        using var stranger = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, FirstBook);
        var otherCampaign = await gameMaster.CreateCampaignAsync();
        await Api.JoinAsync(campaignId, player);

        Assert.Equal(5, (await Search(player, campaignId)).Length);
        Assert.False((await ById(player, campaignId, InFirst)).GetProperty("restricted").GetBoolean());
        Assert.Equal(SrdEntries, await Search(gameMaster, otherCampaign));
        AssertOnlyTheName(await ById(gameMaster, otherCampaign, InFirst));

        var refused = await stranger.GraphQLAsync(
            """query($campaignId: ID) { compendiumEntries(systemId: "dnd-2024", campaignId: $campaignId) { totalCount } }""",
            new { campaignId },
            allowErrors: true);
        Assert.Equal("NOT_FOUND", refused.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
    }

    [Fact]
    public async Task AGameMasterSwitchesOnlyAssignedBooks()
    {
        using var gameMaster = NewUser();
        var campaignId = await gameMaster.CreateCampaignAsync();
        await Api.AssignBookAsync(gameMaster, FirstBook);

        var refused = await gameMaster.GraphQLAsync(
            """
            mutation($input: UnlockCampaignBookInput!) {
              unlockCampaignBook(input: $input) { campaign { id } errors { ... on Error { message } } }
            }
            """,
            new { input = new { campaignId, bookId = SecondBook } });
        Assert.Equal(1, refused.GetProperty("data").GetProperty("unlockCampaignBook").GetProperty("errors").GetArrayLength());

        var opened = Assert.Single(
            (await gameMaster.SwitchCampaignBookAsync("unlockCampaignBook", campaignId, FirstBook)).EnumerateArray());
        Assert.Equal((FirstBook, true, true), (
            opened.GetProperty("bookId").GetString(), opened.GetProperty("isOpen").GetBoolean(),
            opened.GetProperty("unlockedByViewer").GetBoolean()));
        Assert.Equal(5, (await Search(gameMaster, campaignId)).Length);

        await gameMaster.SwitchCampaignBookAsync("lockCampaignBook", campaignId, FirstBook);
        Assert.Equal(3, (await Search(gameMaster, campaignId)).Length);
    }

    [Fact]
    public async Task LinkTargetsFollowTheOpenBooksAndTheRole()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, FirstBook);
        await Api.JoinAsync(campaignId, player);
        await gameMaster.GraphQLAsync(
            "mutation($input: CreateArticleInput!) { createArticle(input: $input) { article { id } } }",
            new { input = new { campaignId, name = "Captain Vex", category = "PERSON" } });
        await gameMaster.GraphQLAsync(
            "mutation($input: CreateStatblockInput!) { createStatblock(input: $input) { statblock { id } } }",
            new { input = new { campaignId, name = "Dock Guard", data = "{}" } });

        var all = await LinkTargets(gameMaster, campaignId);
        Assert.Equal(
            [("ARTICLE", "Captain Vex"), ("STATBLOCK", "Dock Guard")],
            all.GetProperty("linkTargets").EnumerateArray()
                .Select(target => (target.GetProperty("kind").GetString()!, target.GetProperty("name").GetString()!)));
        foreach (var target in all.GetProperty("linkTargets").EnumerateArray())
        {
            var node = await gameMaster.GraphQLAsync(
                "query($id: ID!) { node(id: $id) { id } }", new { id = target.GetProperty("targetId").GetString() });
            Assert.Equal(target.GetProperty("targetId").GetString(), node.GetProperty("data").GetProperty("node").GetProperty("id").GetString());
        }

        Assert.Equal(5, all.GetProperty("compendiumLinkTargets").GetArrayLength());
        var seen = await LinkTargets(player, campaignId);
        Assert.Empty(seen.GetProperty("linkTargets").EnumerateArray());
        Assert.Equal(5, seen.GetProperty("compendiumLinkTargets").GetArrayLength());

        await gameMaster.SwitchCampaignBookAsync("lockCampaignBook", campaignId, FirstBook);
        Assert.Equal(
            SrdEntries.Order(StringComparer.Ordinal),
            (await LinkTargets(player, campaignId)).GetProperty("compendiumLinkTargets").EnumerateArray()
                .Select(target => target.GetProperty("entryId").GetString()!));
    }

    [Fact]
    public async Task APlayerCannotUnlockAnOwnBook()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await gameMaster.CreateCampaignAsync();
        await Api.JoinAsync(campaignId, player);
        await Api.AssignBookAsync(player, FirstBook);

        var result = await player.GraphQLAsync(
            "mutation($input: UnlockCampaignBookInput!) { unlockCampaignBook(input: $input) { campaign { id } } }",
            new { input = new { campaignId, bookId = FirstBook } },
            allowErrors: true);

        Assert.Equal("FORBIDDEN", result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
        Assert.Equal(3, (await Search(player, campaignId)).Length);
    }

    [Fact]
    public async Task ARevokeLocksTheContentAtOnceAndANewAssignmentRestoresIt()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, FirstBook);
        await Api.JoinAsync(campaignId, player);
        Assert.Equal(5, (await Search(player, campaignId)).Length);

        await Api.RevokeBookAsync(gameMaster, FirstBook);
        Assert.Equal(SrdEntries, await Search(player, campaignId));
        AssertOnlyTheName(await ById(player, campaignId, InFirst), "Cave Toad");

        await Api.AssignBookAsync(gameMaster, FirstBook);
        Assert.Equal(5, (await Search(player, campaignId)).Length);
    }

    [Fact]
    public async Task AnUnlockEndsWithTheRoleOfItsGameMaster()
    {
        using var gameMaster = NewUser();
        using var successor = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, FirstBook);
        await Api.JoinAsync(campaignId, successor, CampaignRole.GameMaster);
        Assert.Equal(5, (await Search(successor, campaignId)).Length);

        await Api.JoinAsync(campaignId, gameMaster, CampaignRole.Player);

        Assert.Equal(3, (await Search(successor, campaignId)).Length);
    }

    [Fact]
    public async Task ImagesFollowTheUnlockAndAreCheckedOnEveryUse()
    {
        using var gameMaster = NewUser();
        using var player = NewUser();
        using var stranger = NewUser();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, FirstBook);
        await Api.JoinAsync(campaignId, player);
        var entry = await ById(player, campaignId, InFirst);
        var url = entry.GetProperty("imageUrl").GetString()!;
        Assert.Equal(
            $"/images/{entry.GetProperty("imageId").GetGuid()}?campaignId={entry.GetProperty("imageCampaignId").GetGuid()}", url);
        Assert.EndsWith($"?campaignId={BookClient.ToGuid(campaignId)}", url, StringComparison.Ordinal);

        using var image = await player.GetAsync(url, Token);
        Assert.Equal(HttpStatusCode.OK, image.StatusCode);
        Assert.Equal((true, true, null), (
            image.Headers.CacheControl!.Private, image.Headers.CacheControl.NoCache, image.Headers.CacheControl.MaxAge));
        var tag = image.Headers.ETag!;

        Assert.Equal(HttpStatusCode.NotModified, await StatusOf(player, url, tag));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOf(player, url.Split('?')[0], tag));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOf(stranger, url));

        await Api.RevokeBookAsync(gameMaster, FirstBook);

        Assert.Equal(HttpStatusCode.NotFound, await StatusOf(player, url));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOf(player, url, tag));
    }

    [Fact]
    public async Task McpDeliversABookOnlyInItsCampaign()
    {
        using var gameMaster = NewUser();
        var globalId = await Api.CreateCampaignWithBooksAsync(gameMaster, FirstBook);
        var campaignId = BookClient.ToGuid(globalId);
        var character = JsonDocument.Parse("""{"systemId":"dnd-2024","values":{},"choices":{},"entries":[]}""").RootElement;

        var srd = await gameMaster.CallToolAsync("search_compendium", new { systemId = "dnd-2024" });
        var withBook = await gameMaster.CallToolAsync("search_compendium", new { systemId = "dnd-2024", campaignId });
        Assert.Equal((3, 5), (srd.GetProperty("totalCount").GetInt32(), withBook.GetProperty("totalCount").GetInt32()));

        var ids = new[] { InFirst, InSecond };
        var closed = await gameMaster.CallToolAsync("get_compendium_entries", new { ids });
        Assert.All(closed.EnumerateArray(), entry => AssertOnlyTheName(entry));
        var entries = await gameMaster.CallToolAsync("get_compendium_entries", new { ids, campaignId });
        Assert.Contains("\"bite\"", entries[0].GetProperty("rolls").GetString(), StringComparison.Ordinal);
        AssertOnlyTheName(entries[1]);

        var checks = await gameMaster.CallToolAsync(
            "check_prerequisites", new { entryIds = new[] { InFirst, InSecond }, character, campaignId });
        Assert.Equal([true, false], checks.EnumerateArray().Select(check => check.GetProperty("found").GetBoolean()));

        Assert.Equal(0, (await gameMaster.CallToolAsync("describe_entry_rolls", new { entryId = InFirst })).GetArrayLength());
        Assert.Equal(1, (await gameMaster.CallToolAsync("describe_entry_rolls", new { entryId = InFirst, campaignId })).GetArrayLength());

        var encounter = new { campaignId, partyLevels = new[] { 1 }, opponents = new[] { new { entryId = InFirst, quantity = 1 } } };
        Assert.False((await gameMaster.TryCallToolAsync("rate_encounter", encounter)).IsError);

        await Api.RevokeBookAsync(gameMaster, FirstBook);

        Assert.Equal(3, (await gameMaster.CallToolAsync("search_compendium", new { systemId = "dnd-2024", campaignId }))
            .GetProperty("totalCount").GetInt32());
        Assert.Equal(0, (await gameMaster.CallToolAsync("describe_entry_rolls", new { entryId = InFirst, campaignId })).GetArrayLength());
        Assert.True((await gameMaster.TryCallToolAsync("rate_encounter", encounter)).IsError);
    }

    [Fact]
    public async Task McpDeliversNothingOfALockedBookThroughStatblocksAndEncounters()
    {
        // The finished character of the player needs the free rules of the plugin, the other tests count without them.
        await using var books = new LicensedBooksFixture { Api = new() { PackPath = string.Empty } };
        await books.InitializeAsync();
        var api = books.Api;
        using var gameMaster = api.CreateClientFor(Guid.NewGuid().ToString());
        using var player = api.CreateClientFor(Guid.NewGuid().ToString());
        var globalId = await api.CreateCampaignWithBooksAsync(gameMaster, FirstBook);
        await api.JoinAsync(globalId, player);
        await player.CreateFinishedCharacterAsync(globalId);
        var campaignId = BookClient.ToGuid(globalId);
        async Task<Guid> Create(string tool, object arguments) =>
            (await gameMaster.CallToolAsync(tool, arguments)).GetProperty("id").GetGuid();

        var statblockId = await Create("create_statblock", new { campaignId, name = "Den mother", baseEntryId = InFirst });
        var encounterId = await Create("create_encounter", new { campaignId, title = "The den" });
        var emptyId = await Create("create_encounter", new { campaignId, title = "Another den" });
        var toads = new[] { new { name = "Toad", entryId = InFirst, side = "Enemy", quantity = 1 } };
        await gameMaster.CallToolAsync("change_encounter_combatants", new { encounterId, combatants = toads });

        var open = await gameMaster.CallToolAsync("get_statblock", new { statblockId });
        Assert.Contains("\"hp\"", open.GetProperty("data").GetString(), StringComparison.Ordinal);
        var rated = (await gameMaster.CallToolAsync("rate_saved_encounters", new { encounterIds = new[] { encounterId } }))[0];
        Assert.Equal(JsonValueKind.Object, rated.GetProperty("difficulty").ValueKind);
        Assert.Contains("pale toad", (await Entries(gameMaster)).ToString(), StringComparison.Ordinal);

        Assert.Contains(InFirst, (await Toads(gameMaster)).ToString(), StringComparison.Ordinal);

        await gameMaster.SwitchCampaignBookAsync("lockCampaignBook", globalId, FirstBook);
        await AssertLocked();
        await gameMaster.SwitchCampaignBookAsync("unlockCampaignBook", globalId, FirstBook);
        await api.RevokeBookAsync(gameMaster, FirstBook);
        await AssertLocked();

        async Task<JsonElement> Entries(HttpClient client) =>
            await client.CallToolAsync("get_compendium_entries", new { ids = new[] { InFirst }, campaignId });

        async Task<JsonElement> Toads(HttpClient client) =>
            await client.CallToolAsync("search_compendium", new { systemId = "dnd-2024", search = "cave toad", campaignId });

        async Task AssertLocked()
        {
            var view = await gameMaster.CallToolAsync("get_statblock", new { statblockId });
            Assert.False(view.GetProperty("isBaseAvailable").GetBoolean());
            Assert.DoesNotContain("\"hp\"", view.GetProperty("data").GetString(), StringComparison.Ordinal);
            Assert.True(!view.TryGetProperty("baseData", out var baseData) || baseData.ValueKind == JsonValueKind.Null);

            var rating = (await gameMaster.CallToolAsync("rate_saved_encounters", new { encounterIds = new[] { encounterId } }))[0];
            Assert.Equal("OpponentNotAvailable", rating.GetProperty("issue").GetString());
            Assert.True(!rating.TryGetProperty("difficulty", out var difficulty) || difficulty.ValueKind == JsonValueKind.Null);

            foreach (var (tool, arguments) in new (string, object)[]
                     {
                         ("copy_monster_to_statblock", new { campaignId, entryId = InFirst }),
                         ("create_statblock", new { campaignId, name = "Another", baseEntryId = InFirst }),
                         ("change_encounter_combatants", new { encounterId = emptyId, combatants = toads }),
                     })
            {
                var (isError, text) = await gameMaster.TryCallToolAsync(tool, arguments);
                Assert.True(isError, $"{tool}: {text}");
                Assert.DoesNotContain("pale toad", text, StringComparison.Ordinal);
            }

            foreach (var client in new[] { gameMaster, player })
            {
                AssertOnlyTheName((await Entries(client))[0], "Cave Toad");
                Assert.Empty((await client.CallToolAsync("search_content", new { campaignId, query = "toad" })).EnumerateArray());
                Assert.DoesNotContain(InFirst, (await Toads(client)).ToString(), StringComparison.Ordinal);
            }
        }
    }

    [Fact]
    public async Task McpHidesTheCampaignFromStrangers()
    {
        using var gameMaster = NewUser();
        using var stranger = NewUser();
        var campaignId = BookClient.ToGuid(await Api.CreateCampaignWithBooksAsync(gameMaster, FirstBook));

        Assert.True((await stranger.TryCallToolAsync("search_compendium", new { systemId = "dnd-2024", campaignId })).IsError);
        Assert.True((await stranger.TryCallToolAsync("get_compendium_entries", new { ids = new[] { InFirst }, campaignId })).IsError);
    }

    private HttpClient NewUser() => Api.CreateClientFor(Guid.NewGuid().ToString("N"));

    private static async Task<string[]> SearchUnlocked(HttpClient client, string? campaignId) =>
        [
            .. (await client.GraphQLAsync(
                    """
                    query($campaignId: ID) {
                      compendiumEntries(systemId: "dnd-2024", campaignId: $campaignId, includeOwnBooks: true, onlyUnlocked: true) { nodes { id } }
                    }
                    """,
                    new { campaignId }))
                .GetProperty("data").GetProperty("compendiumEntries").GetProperty("nodes").EnumerateArray()
                .Select(node => node.GetProperty("id").GetString()!)
                .Order(StringComparer.Ordinal),
        ];

    private static async Task<(string[] Found, bool IsFirstRestricted)> ForOthersCharacter(HttpClient client, string? campaignId = null)
    {
        var data = (await client.GraphQLAsync(
            """
            query($ids: [String!]!, $campaignId: ID) {
              compendiumEntries(systemId: "dnd-2024", campaignId: $campaignId, includeOwnBooks: true, onlyAssigned: true) { nodes { id } }
              compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, includeOwnBooks: true, onlyAssigned: true) { restricted }
            }
            """,
            new { ids = new[] { InFirst }, campaignId })).GetProperty("data");

        return (
            [
                .. data.GetProperty("compendiumEntries").GetProperty("nodes").EnumerateArray()
                    .Select(node => node.GetProperty("id").GetString()!)
                    .Order(StringComparer.Ordinal),
            ],
            data.GetProperty("compendiumEntriesByIds")[0].GetProperty("restricted").GetBoolean());
    }

    private static async Task<JsonElement> LinkTargets(HttpClient client, string campaignId) =>
        (await client.GraphQLAsync(
            "query($id: ID!) { campaign(id: $id) { linkTargets { targetId kind name } compendiumLinkTargets { entryId type name } } }",
            new { id = campaignId }))
        .GetProperty("data").GetProperty("campaign");

    private static async Task<bool> IsAdministrator(HttpClient client) =>
        (await client.GraphQLAsync("{ viewer { isAdministrator } }"))
            .GetProperty("data").GetProperty("viewer").GetProperty("isAdministrator").GetBoolean();

    private static async Task<string[]> Search(
        HttpClient client, string? campaignId, string? search = null, bool includeOwnBooks = false)
    {
        var result = await client.GraphQLAsync(
            """
            query($campaignId: ID, $search: String, $includeOwnBooks: Boolean!) {
              compendiumEntries(systemId: "dnd-2024", campaignId: $campaignId, search: $search, includeOwnBooks: $includeOwnBooks) { totalCount nodes { id } }
            }
            """,
            new { campaignId, search, includeOwnBooks });
        var connection = result.GetProperty("data").GetProperty("compendiumEntries");

        string[] ids = [.. connection.GetProperty("nodes").EnumerateArray().Select(node => node.GetProperty("id").GetString()!)];
        Assert.Equal(ids.Length, connection.GetProperty("totalCount").GetInt32());

        return [.. ids.Order(StringComparer.Ordinal)];
    }

    private static async Task<JsonElement> ById(
        HttpClient client, string? campaignId, string id, bool includeOwnBooks = false)
    {
        var result = await client.GraphQLAsync(
            """
            query($campaignId: ID, $ids: [String!]!, $includeOwnBooks: Boolean!) {
              compendiumEntriesByIds(ids: $ids, campaignId: $campaignId, includeOwnBooks: $includeOwnBooks) {
                name description restricted tags textSource imageId imageCampaignId imageUrl data choices grants rolls progression prerequisites
                params capacity sources { source } resolvedRolls { id }
              }
            }
            """,
            new { campaignId, ids = new[] { id }, includeOwnBooks });

        return Assert.Single(result.GetProperty("data").GetProperty("compendiumEntriesByIds").EnumerateArray());
    }

    private static void AssertOnlyTheName(JsonElement entry, string? name = null)
    {
        Assert.True(entry.GetProperty("restricted").GetBoolean());
        Assert.NotEqual(0, entry.GetProperty("sources").GetArrayLength());
        if (name is not null)
        {
            Assert.Equal(name, entry.GetProperty("name").GetString());
        }

        Assert.Equal(0, entry.GetProperty("tags").GetArrayLength());
        Assert.All(
            [
                "description", "textSource", "imageId", "imageCampaignId", "data", "choices", "grants", "rolls", "progression", "prerequisites",
                "params", "capacity",
            ],
            field => Assert.True(!entry.TryGetProperty(field, out var value) || value.ValueKind == JsonValueKind.Null, field));
        if (entry.TryGetProperty("resolvedRolls", out var rolls))
        {
            Assert.Equal((0, JsonValueKind.Null), (rolls.GetArrayLength(), entry.GetProperty("imageUrl").ValueKind));
        }
    }

    private static async Task<HttpStatusCode> StatusOf(HttpClient client, string url, EntityTagHeaderValue? tag = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        if (tag is not null)
        {
            request.Headers.IfNoneMatch.Add(tag);
        }

        using var response = await client.SendAsync(request, Token);
        return response.StatusCode;
    }
}
