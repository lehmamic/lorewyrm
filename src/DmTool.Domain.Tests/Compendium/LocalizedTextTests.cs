using DmTool.Domain.Compendium;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Domain.Tests.Compendium;

public sealed class LocalizedTextTests
{
    [Fact]
    public void ResolvesTheRequestedLanguage() =>
        Assert.Equal(new ResolvedText("Glutpfeil", "de"), Text("Ember Dart", "Glutpfeil").Resolve("de", "en"));

    [Fact]
    public void ResolvesARegionalLocaleByItsLanguage() =>
        Assert.Equal(new ResolvedText("Glutpfeil", "de"), Text("Ember Dart", "Glutpfeil").Resolve("de-CH", "en"));

    [Fact]
    public void FallsBackToTheOriginalLanguageOfTheSource()
    {
        var text = new LocalizedText(new Dictionary<string, string> { ["en"] = "Mouse", ["fr"] = "Souris" });

        Assert.Equal(new ResolvedText("Souris", "fr"), text.Resolve("de", "fr"));
    }

    [Fact]
    public void FallsBackToEnglishWhenTheOriginalLanguageIsMissingToo() =>
        Assert.Equal(new ResolvedText("Ember Dart", "en"), Text("Ember Dart").Resolve("de", "fr"));

    [Fact]
    public void IgnoresBlankTexts() =>
        Assert.False(new LocalizedText(new Dictionary<string, string> { ["en"] = "A", ["de"] = " " }).Has("de"));

    [Fact]
    public void NeedsAText() =>
        Assert.Throws<DomainException>(() => new LocalizedText(new Dictionary<string, string>()));
}
