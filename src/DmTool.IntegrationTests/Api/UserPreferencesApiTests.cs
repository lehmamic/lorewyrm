using System.Text.Json;

namespace DmTool.IntegrationTests.Api;

public sealed class UserPreferencesApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Query = "{ myPreferences { theme locale studioHintDismissed measurementSystem paperFormat } }";

    private const string Mutation = """
        mutation ($input: UpdateMyPreferencesInput!) {
          updateMyPreferences(input: $input) {
            preferences { theme locale studioHintDismissed measurementSystem paperFormat }
            errors { ... on ValidationError { message } }
          }
        }
        """;

    [Fact]
    public async Task StoresThePreferencesPerUser()
    {
        using var ada = factory.CreateClientFor(Guid.NewGuid().ToString());
        using var bob = factory.CreateClientFor(Guid.NewGuid().ToString(), "Bob");

        Assert.Equal((null, null), Values((await ada.GraphQLAsync(Query)).GetProperty("data").GetProperty("myPreferences")));

        await UpdateAsync(ada, new { theme = "LIGHT", locale = "de" });
        var changed = await UpdateAsync(ada, new { theme = "SYSTEM" });

        Assert.Equal(("SYSTEM", "de"), Values(changed.GetProperty("preferences")));
        Assert.Equal(("SYSTEM", "de"), Values((await ada.GraphQLAsync(Query)).GetProperty("data").GetProperty("myPreferences")));
        Assert.Equal((null, null), Values((await bob.GraphQLAsync(Query)).GetProperty("data").GetProperty("myPreferences")));
    }

    [Fact]
    public async Task KeepsTheDismissedStudioHint()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        await UpdateAsync(client, new { studioHintDismissed = true });
        var changed = await UpdateAsync(client, new { theme = "DARK" });

        Assert.True(changed.GetProperty("preferences").GetProperty("studioHintDismissed").GetBoolean());
        Assert.True((await client.GraphQLAsync(Query)).GetProperty("data").GetProperty("myPreferences")
            .GetProperty("studioHintDismissed").GetBoolean());
    }

    [Fact]
    public async Task StoresTheMeasurementSystemAndHasNoneWithoutAChoice()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var first = await UpdateAsync(client, new { theme = "DARK" });
        Assert.Equal(JsonValueKind.Null, first.GetProperty("preferences").GetProperty("measurementSystem").ValueKind);

        await UpdateAsync(client, new { measurementSystem = "METRIC" });
        await UpdateAsync(client, new { theme = "LIGHT" });

        Assert.Equal("METRIC", (await client.GraphQLAsync(Query)).GetProperty("data").GetProperty("myPreferences")
            .GetProperty("measurementSystem").GetString());
    }

    [Fact]
    public async Task StoresThePaperFormatAndHasNoneWithoutAChoice()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var first = await UpdateAsync(client, new { theme = "DARK" });
        Assert.Equal(JsonValueKind.Null, first.GetProperty("preferences").GetProperty("paperFormat").ValueKind);

        await UpdateAsync(client, new { paperFormat = "A4" });
        var changed = await UpdateAsync(client, new { paperFormat = "LETTER" });
        Assert.Equal("LETTER", changed.GetProperty("preferences").GetProperty("paperFormat").GetString());

        await UpdateAsync(client, new { theme = "LIGHT" });

        Assert.Equal("LETTER", (await client.GraphQLAsync(Query)).GetProperty("data").GetProperty("myPreferences")
            .GetProperty("paperFormat").GetString());
    }

    [Fact]
    public async Task ReportsAnInvalidLocaleInThePayload()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var payload = await UpdateAsync(client, new { locale = "not a locale" });

        Assert.Equal(JsonValueKind.Null, payload.GetProperty("preferences").ValueKind);
        Assert.Contains("language tag", payload.GetProperty("errors")[0].GetProperty("message").GetString());
    }

    private static async Task<JsonElement> UpdateAsync(HttpClient client, object input) =>
        (await client.GraphQLAsync(Mutation, new { input })).GetProperty("data").GetProperty("updateMyPreferences");

    private static (string? Theme, string? Locale) Values(JsonElement preferences) =>
        (preferences.GetProperty("theme").GetString(), preferences.GetProperty("locale").GetString());
}
