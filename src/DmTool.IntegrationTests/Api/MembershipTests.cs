using System.Text.Json;
using DmTool.Infrastructure.Persistence.Mail;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Api;

public sealed class MembershipTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Membership =
        "membership { viewerCanManage members { userId displayName email role isViewer } "
        + "invitations { invitationId token name email } }";

    [Fact]
    public async Task InvitesAcceptsChangesRemovesAndRestoresInACampaign()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var (campaignId, _) = await CreateCampaignAsync(host);

        var invited = await MutateAsync(
            host,
            "inviteToCampaign",
            "InviteToCampaignInput",
            $"campaign {{ {Membership} }}",
            new { id = campaignId, invitee = new { name = "Gus" }, role = "PLAYER" });
        var token = invited.GetProperty("campaign").GetProperty("membership").GetProperty("invitations")[0]
            .GetProperty("token").GetString();

        var seen = await guest.GraphQLAsync(
            "query($token: String!) { invitation(token: $token) { kind campaignId worldId targetName role invitedBy viewerIsMember } }",
            new { token });
        var invitation = seen.GetProperty("data").GetProperty("invitation");
        Assert.Equal("Hanna", invitation.GetProperty("invitedBy").GetString());
        Assert.Equal(campaignId, invitation.GetProperty("campaignId").GetString());
        Assert.Equal(JsonValueKind.Null, invitation.GetProperty("worldId").ValueKind);

        var accepted = await MutateAsync(
            guest, "acceptInvitation", "AcceptInvitationInput", "invitation { campaignId viewerIsMember }", new { token });
        Assert.True(accepted.GetProperty("invitation").GetProperty("viewerIsMember").GetBoolean());

        var asGuest = await MembershipAsync(guest, campaignId);
        Assert.False(asGuest.GetProperty("viewerCanManage").GetBoolean());
        Assert.Empty(asGuest.GetProperty("invitations").EnumerateArray());
        Assert.All(asGuest.GetProperty("members").EnumerateArray(), member =>
            Assert.Equal(JsonValueKind.Null, member.GetProperty("email").ValueKind));

        var userId = asGuest.GetProperty("members").EnumerateArray()
            .Single(member => member.GetProperty("isViewer").GetBoolean()).GetProperty("userId").GetString();
        var forbidden = await guest.GraphQLAsync(
            "mutation($input: RemoveCampaignMemberInput!) { removeCampaignMember(input: $input) { campaign { id } } }",
            new { input = new { id = campaignId, userId } },
            allowErrors: true);
        Assert.Equal(
            "FORBIDDEN", forbidden.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());

        var changed = await MutateAsync(
            host,
            "changeCampaignMemberRole",
            "ChangeCampaignMemberRoleInput",
            $"campaign {{ {Membership} }}",
            new { id = campaignId, userId, role = "GAME_MASTER" });
        Assert.All(
            changed.GetProperty("campaign").GetProperty("membership").GetProperty("members").EnumerateArray(),
            member => Assert.Equal("GAME_MASTER", member.GetProperty("role").GetString()));

        await MutateAsync(
            host, "removeCampaignMember", "RemoveCampaignMemberInput", "campaign { id }", new { id = campaignId, userId });
        var gone = await guest.GraphQLAsync("query($id: ID!) { campaign(id: $id) { id } }", new { id = campaignId });
        Assert.Equal(JsonValueKind.Null, gone.GetProperty("data").GetProperty("campaign").ValueKind);

        await MutateAsync(
            host, "restoreCampaignMember", "RestoreCampaignMemberInput", "campaign { id }", new { id = campaignId, userId });
        Assert.True((await MembershipAsync(guest, campaignId)).GetProperty("viewerCanManage").GetBoolean());

        var known = await host.GraphQLAsync("{ knownPeople { userId displayName } }");
        Assert.Equal(userId, known.GetProperty("data").GetProperty("knownPeople")[0].GetProperty("userId").GetString());
    }

    [Fact]
    public async Task InvitesByVerifiedEmailAndTransfersAWorld()
    {
        var guestSubject = Guid.NewGuid().ToString();
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var unverified = factory.CreateClientFor(guestSubject, "Gus");
        using var guest = factory.CreateClientFor(guestSubject, "Gus");
        guest.DefaultRequestHeaders.Add(TestAuthenticationHandler.EmailVerifiedHeader, "true");
        var (_, worldId) = await CreateCampaignAsync(host);

        await MutateAsync(
            host,
            "inviteToWorld",
            "InviteToWorldInput",
            "world { id }",
            new { id = worldId, invitee = new { email = $"{guestSubject.ToUpperInvariant()}@example.com" } });

        var hidden = await unverified.GraphQLAsync("{ myInvitations { token } }");
        Assert.Empty(hidden.GetProperty("data").GetProperty("myInvitations").EnumerateArray());
        var listed = await guest.GraphQLAsync("{ myInvitations { token kind worldId targetName } }");
        var invitation = Assert.Single(listed.GetProperty("data").GetProperty("myInvitations").EnumerateArray());
        Assert.Equal(worldId, invitation.GetProperty("worldId").GetString());

        await MutateAsync(
            guest,
            "acceptInvitation",
            "AcceptInvitationInput",
            "invitation { worldId }",
            new { token = invitation.GetProperty("token").GetString() });
        var members = await host.GraphQLAsync($"query($id: ID!) {{ world(id: $id) {{ {Membership} }} }}", new { id = worldId });
        var newOwnerId = members.GetProperty("data").GetProperty("world").GetProperty("membership").GetProperty("members")
            .EnumerateArray().Single(member => member.GetProperty("role").GetString() == "CONTRIBUTOR")
            .GetProperty("userId").GetString();

        var transferred = await MutateAsync(
            host,
            "transferWorldOwnership",
            "TransferWorldOwnershipInput",
            $"world {{ viewerRole {Membership} }}",
            new { id = worldId, newOwnerId });

        var world = transferred.GetProperty("world");
        Assert.Equal("CONTRIBUTOR", world.GetProperty("viewerRole").GetString());
        Assert.False(world.GetProperty("membership").GetProperty("viewerCanManage").GetBoolean());
    }

    [Theory]
    [InlineData("PLAYER")]
    [InlineData("GAME_MASTER")]
    public async Task ACampaignMemberReadsTheWorldUntilTheLastCampaignEnds(string role)
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var (first, worldId) = await CreateCampaignAsync(host);
        var second = await CreateCampaignInAsync(host, worldId, "Ashes");
        var article = await MutateAsync(
            host, "createArticle", "CreateArticleInput", "article { id }", new { worldId, name = "Port Lantern", category = "SETTLEMENT" });
        var articleId = article.GetProperty("article").GetProperty("id").GetString();
        Assert.Equal(JsonValueKind.Null, (await WorldAsync(guest, worldId)).ValueKind);

        await JoinAsync(host, guest, first, role);
        await JoinAsync(host, guest, second, role);

        var world = await WorldAsync(guest, worldId);
        Assert.Equal("READER", world.GetProperty("viewerRole").GetString());
        Assert.False(world.GetProperty("viewerCanEdit").GetBoolean());
        Assert.Empty(world.GetProperty("articles").EnumerateArray());
        await MutateAsync(
            host, "setArticleStatus", "SetArticleStatusInput", "article { id }", new { id = articleId, status = "PUBLISHED" });
        world = await WorldAsync(guest, worldId);
        Assert.Equal("Port Lantern", Assert.Single(world.GetProperty("articles").EnumerateArray()).GetProperty("name").GetString());
        var mine = await guest.GraphQLAsync("{ myWorlds { id } }");
        Assert.Single(mine.GetProperty("data").GetProperty("myWorlds").EnumerateArray());
        await ForbiddenAsync(guest, "deleteArticle", "DeleteArticleInput", new { id = articleId });
        await ForbiddenAsync(guest, "updateWorld", "UpdateWorldInput", new { id = worldId, name = "Mine" });
        await ForbiddenAsync(guest, "createCampaign", "CreateCampaignInput", NewCampaign("Forever", worldId));

        var member = await InheritedAsync(host, worldId);
        Assert.Equal(["Ashes", "The Sunken Crown"], member.GetProperty("campaigns").EnumerateArray().Select(entry => entry.GetProperty("name").GetString()));
        var userId = member.GetProperty("userId").GetString();
        await ForbiddenAsync(guest, "changeWorldMemberRole", "ChangeWorldMemberRoleInput", new { id = worldId, userId, role = "CONTRIBUTOR" });

        await MutateAsync(host, "removeCampaignMember", "RemoveCampaignMemberInput", "campaign { id }", new { id = first, userId });
        Assert.Equal("READER", (await WorldAsync(guest, worldId)).GetProperty("viewerRole").GetString());
        await MutateAsync(host, "removeCampaignMember", "RemoveCampaignMemberInput", "campaign { id }", new { id = second, userId });
        Assert.Equal(JsonValueKind.Null, (await WorldAsync(guest, worldId)).ValueKind);
        await MutateAsync(host, "restoreCampaignMember", "RestoreCampaignMemberInput", "campaign { id }", new { id = second, userId });
        Assert.Equal("READER", (await WorldAsync(guest, worldId)).GetProperty("viewerRole").GetString());

        await MutateAsync(host, "deleteCampaign", "DeleteCampaignInput", "id", new { id = second });
        Assert.Equal(JsonValueKind.Null, (await WorldAsync(guest, worldId)).ValueKind);
        if (role == "GAME_MASTER")
        {
            var restored = await MutateAsync(
                guest, "restoreCampaign", "RestoreCampaignInput", "campaign { world { viewerCanView } }", new { id = second });
            Assert.True(restored.GetProperty("campaign").GetProperty("world").GetProperty("viewerCanView").GetBoolean());
        }
    }

    [Fact]
    public async Task AMemberWithAnOwnRoleStaysWithoutACampaign()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var (campaignId, worldId) = await CreateCampaignAsync(host);
        await JoinAsync(host, guest, campaignId, "PLAYER");
        var userId = (await InheritedAsync(host, worldId)).GetProperty("userId").GetString();

        await MutateAsync(
            host, "changeWorldMemberRole", "ChangeWorldMemberRoleInput", "world { id }", new { id = worldId, userId, role = "READER" });
        await MutateAsync(
            host, "removeCampaignMember", "RemoveCampaignMemberInput", "campaign { id }", new { id = campaignId, userId });

        Assert.Equal("READER", (await WorldAsync(guest, worldId)).GetProperty("viewerRole").GetString());
        await MutateAsync(
            host, "removeWorldContributor", "RemoveWorldContributorInput", "world { id }", new { id = worldId, userId });
        Assert.Equal(JsonValueKind.Null, (await WorldAsync(guest, worldId)).ValueKind);
    }

    [Fact]
    public async Task DecliningReturnsTheTokenAndAnUnknownTokenIsNull()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var guest = factory.CreateClientFor(Guid.NewGuid().ToString(), "Gus");
        var (campaignId, _) = await CreateCampaignAsync(host);
        var invited = await MutateAsync(
            host,
            "inviteToCampaign",
            "InviteToCampaignInput",
            $"campaign {{ {Membership} }}",
            new { id = campaignId, invitee = new { name = "Gus" }, role = "PLAYER" });
        var token = invited.GetProperty("campaign").GetProperty("membership").GetProperty("invitations")[0]
            .GetProperty("token").GetString();

        var declined = await MutateAsync(guest, "declineInvitation", "DeclineInvitationInput", "token", new { token });

        Assert.Equal(token, declined.GetProperty("token").GetString());
        var after = await guest.GraphQLAsync(
            "query($token: String!) { invitation(token: $token) { kind } }", new { token });
        Assert.Equal(JsonValueKind.Null, after.GetProperty("data").GetProperty("invitation").ValueKind);
    }

    [Fact]
    public async Task InvitingByEmailQueuesOneMailWithTheLink()
    {
        using var host = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");
        var (campaignId, worldId) = await CreateCampaignAsync(host);
        var player = $"{Guid.NewGuid():N}@example.com";
        var contributor = $"{Guid.NewGuid():N}@example.com";
        var mails = factory.Database.GetCollection<OutgoingMailDocument>(OutgoingMailDocument.CollectionName);
        var before = await mails.CountDocumentsAsync(_ => true, cancellationToken: TestContext.Current.CancellationToken);

        var invited = await MutateAsync(
            host,
            "inviteToCampaign",
            "InviteToCampaignInput",
            $"campaign {{ {Membership} }}",
            new { id = campaignId, invitee = new { email = player }, role = "PLAYER", locale = "de" });
        await MutateAsync(
            host,
            "inviteToCampaign",
            "InviteToCampaignInput",
            "campaign { id }",
            new { id = campaignId, invitee = new { name = "Gus" }, role = "PLAYER" });
        await MutateAsync(
            host, "inviteToWorld", "InviteToWorldInput", "world { id }", new { id = worldId, invitee = new { email = contributor } });

        var token = invited.GetProperty("campaign").GetProperty("membership").GetProperty("invitations")[0]
            .GetProperty("token").GetString();
        var queued = await mails.Find(_ => true).ToListAsync(TestContext.Current.CancellationToken);
        var toPlayer = Assert.Single(queued, mail => mail.To == player);
        var toContributor = Assert.Single(queued, mail => mail.To == contributor);
        Assert.Equal(before + 2, queued.Count);
        Assert.Equal("Hanna lädt dich zur Kampagne „The Sunken Crown“ ein", toPlayer.Subject);
        Assert.Contains($"http://localhost:5173/invitations/{token}", toPlayer.Text, StringComparison.Ordinal);
        Assert.Equal("Hanna invites you to the world “Aerthos”", toContributor.Subject);
    }

    private static async Task<JsonElement> MembershipAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync($"query($id: ID!) {{ campaign(id: $id) {{ {Membership} }} }}", new { id });
        return result.GetProperty("data").GetProperty("campaign").GetProperty("membership");
    }

    private static async Task<JsonElement> MutateAsync(
        HttpClient client, string mutation, string inputType, string fields, object input)
    {
        var result = await client.GraphQLAsync(
            $"mutation($input: {inputType}!) {{ {mutation}(input: $input) {{ {fields} errors {{ ... on Error {{ message }} }} }} }}",
            new { input });
        var payload = result.GetProperty("data").GetProperty(mutation);
        Assert.True(payload.GetProperty("errors").ValueKind == JsonValueKind.Null, payload.ToString());
        return payload;
    }

    private static async Task JoinAsync(HttpClient host, HttpClient guest, string campaignId, string role)
    {
        var invited = await MutateAsync(
            host,
            "inviteToCampaign",
            "InviteToCampaignInput",
            $"campaign {{ {Membership} }}",
            new { id = campaignId, invitee = new { name = "Gus" }, role });
        var token = invited.GetProperty("campaign").GetProperty("membership").GetProperty("invitations")[0]
            .GetProperty("token").GetString();
        await MutateAsync(guest, "acceptInvitation", "AcceptInvitationInput", "invitation { campaignId }", new { token });
    }

    private static async Task<JsonElement> WorldAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            "query($id: ID!) { world(id: $id) { viewerRole viewerCanEdit articles { name } } }", new { id });
        return result.GetProperty("data").GetProperty("world");
    }

    private static async Task<JsonElement> InheritedAsync(HttpClient client, string worldId)
    {
        var result = await client.GraphQLAsync(
            "query($id: ID!) { world(id: $id) { membership { members { userId isInherited campaigns { campaignId name } } } } }",
            new { id = worldId });
        return Assert.Single(
            result.GetProperty("data").GetProperty("world").GetProperty("membership").GetProperty("members").EnumerateArray(),
            member => member.GetProperty("isInherited").GetBoolean());
    }

    private static async Task ForbiddenAsync(HttpClient client, string mutation, string inputType, object input)
    {
        var result = await client.GraphQLAsync(
            $"mutation($input: {inputType}!) {{ {mutation}(input: $input) {{ __typename }} }}", new { input }, allowErrors: true);
        Assert.Equal("FORBIDDEN", result.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
    }

    private static async Task<string> CreateCampaignInAsync(HttpClient client, string worldId, string name)
    {
        var payload = await MutateAsync(
            client, "createCampaign", "CreateCampaignInput", "campaign { id }", NewCampaign(name, worldId));
        return payload.GetProperty("campaign").GetProperty("id").GetString()!;
    }

    private static object NewCampaign(string name, string worldId) =>
        new
        {
            worldId,
            kind = "CAMPAIGN",
            name,
            ruleSystemId = "dnd-2024",
            startLevel = 1,
            party = new { name = "Lanterns", plannedPlayers = Array.Empty<string>() },
            rhythm = new { kind = "BY_ARRANGEMENT", slots = Array.Empty<object>() },
            appearance = new { color = "AMBER" },
        };

    private static async Task<(string CampaignId, string WorldId)> CreateCampaignAsync(HttpClient client)
    {
        var payload = await MutateAsync(
            client,
            "createCampaign",
            "CreateCampaignInput",
            "campaign { id world { worldId } }",
            new
            {
                newWorld = new { kind = "OWN", name = "Aerthos", appearance = new { color = "TEAL" } },
                kind = "CAMPAIGN",
                name = "The Sunken Crown",
                ruleSystemId = "dnd-2024",
                startLevel = 1,
                party = new { name = "Lanterns", plannedPlayers = Array.Empty<string>() },
                rhythm = new { kind = "BY_ARRANGEMENT", slots = Array.Empty<object>() },
                appearance = new { color = "AMBER" },
            });
        var campaign = payload.GetProperty("campaign");
        return (campaign.GetProperty("id").GetString()!, campaign.GetProperty("world").GetProperty("worldId").GetString()!);
    }
}
