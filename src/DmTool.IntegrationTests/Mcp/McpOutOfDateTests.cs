using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Characters;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;
using NodaTime;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpOutOfDateTests(ApiFactory factory) : IClassFixture<ApiFactory>, IAsyncLifetime
{
    private readonly HttpClient _player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Hanna");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() =>
        await factory.InstallFolderAsync(
            Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins", "twin-trades", "dist"),
            "manifest.json",
            "system.js",
            "pack.json");

    public ValueTask DisposeAsync()
    {
        _player.Dispose();
        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task SaysThatTheValuesAreOutOfDate()
    {
        var id = await _player.CreateCharacterAsync("twin-trades");
        await _player.ChangeStepAsync(id, "app.name", new { name = "Tarn" });
        await _player.FillWorkflowAsync(id, new Dictionary<string, string[]>
        {
            ["folk"] = ["twin-trades:folk:hillfolk"],
            ["upbringing"] = ["twin-trades:upbringing:mill"],
            ["trade"] = ["twin-trades:trade:smith"],
        });
        await _player.ToolAsync("complete_character_workflow", new { characterId = id });
        Assert.False(await IsOutOfDateAsync(id));

        await using var scope = factory.Services.CreateAsyncScope();
        var characters = scope.ServiceProvider.GetRequiredService<ICharacterRepository>();
        var character = (await characters.FindByIdAsync(CharacterId.From(id), Token))!;
        // Just failed, so the read does not repeat it yet
        character.RecordFailedCalculation(scope.ServiceProvider.GetRequiredService<IClock>().GetCurrentInstant());
        await characters.UpdateAsync(character, Token);

        Assert.True(await IsOutOfDateAsync(id));
        var play = await _player.ToolAsync("get_character_play", new { characterId = id });
        Assert.True(play.GetProperty("isOutOfDate").GetBoolean());
    }

    private async Task<bool> IsOutOfDateAsync(Guid id) =>
        (await _player.ToolAsync("get_character", new { characterId = id }))
        .GetProperty("calculation").GetProperty("isOutOfDate").GetBoolean();
}
