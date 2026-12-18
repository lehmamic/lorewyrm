using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Domain.RulePlugins.Themes;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class PluginThemeReaderTests
{
    private static readonly JsonElement Vectors = JsonDocument
        .Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "contrast-vectors.json")))
        .RootElement;

    [Fact]
    public void AgreesWithTheSharedRatios() =>
        Assert.All(Vectors.GetProperty("ratios").EnumerateArray(), vector =>
            Assert.Equal(
                vector.GetProperty("ratio").GetString(),
                ContrastViolation.Format(Color(vector, "foreground").ContrastTo(Color(vector, "background")))));

    [Fact]
    public void AgreesWithTheSharedMixes() =>
        Assert.All(Vectors.GetProperty("mixes").EnumerateArray(), vector =>
            Assert.Equal(Color(vector, "result"), Color(vector, "from").Mix(Color(vector, "to"), vector.GetProperty("percent").GetInt32())));

    [Fact]
    public void AgreesWithTheSharedThemes() =>
        Assert.All(Vectors.GetProperty("themes").EnumerateArray(), vector =>
            Assert.Equal(
                vector.GetProperty("errors").EnumerateArray().Select(error => error.GetString()),
                PluginThemeReader.ContrastErrors(vector)));

    private static HexColor Color(JsonElement vector, string property) => HexColor.Parse(vector.GetProperty(property).GetString()!);
}
