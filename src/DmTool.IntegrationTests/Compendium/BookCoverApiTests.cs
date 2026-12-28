using System.Net;
using System.Text.Json;
using DmTool.IntegrationTests.Api;

namespace DmTool.IntegrationTests.Compendium;

public sealed class BookCoverApiTests(LicensedBooksFixture fixture) : IClassFixture<LicensedBooksFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private ApiFactory Api => fixture.Api;

    [Fact]
    public async Task TheCoverOfABookIsNamedAndServedToWhoMayReadIt()
    {
        using var gameMaster = Api.CreateClientFor(Guid.NewGuid().ToString("N"));
        using var administrator = Api.CreateAdministratorClient();
        var campaignId = await Api.CreateCampaignWithBooksAsync(gameMaster, LicensedBooksFixture.FirstBook);

        var books = (await administrator.GraphQLAsync("{ books { id coverImageId hasText } }")).GetProperty("data");
        var readable = (await gameMaster.GraphQLAsync(
            "query($campaignId: ID!) { readableBooks(campaignId: $campaignId) { bookId coverImageId } }",
            new { campaignId })).GetProperty("data");

        var listed = BookIn(books, "books", "id", LicensedBooksFixture.FirstBook);
        Assert.True(listed.GetProperty("hasText").GetBoolean());
        var cover = listed.GetProperty("coverImageId").GetString();
        Assert.NotNull(cover);
        Assert.Equal(
            cover,
            BookIn(readable, "readableBooks", "bookId", LicensedBooksFixture.FirstBook).GetProperty("coverImageId").GetString());
        var inCampaign = $"/images/{cover}?campaignId={BookClient.ToGuid(campaignId)}";
        Assert.Equal(HttpStatusCode.OK, await StatusOf(gameMaster, inCampaign));
        Assert.Equal(HttpStatusCode.NotFound, await StatusOf(gameMaster, $"/images/{cover}"));
        Assert.Equal(HttpStatusCode.OK, await StatusOf(administrator, $"/images/{cover}"));
    }

    private static JsonElement BookIn(JsonElement data, string field, string key, string book) =>
        Assert.Single(data.GetProperty(field).EnumerateArray(), item => item.GetProperty(key).GetString() == book);

    private static async Task<HttpStatusCode> StatusOf(HttpClient client, string url)
    {
        using var response = await client.GetAsync(url, Token);
        return response.StatusCode;
    }
}
