using DmTool.Application.Migrations;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests.Migrations;

public sealed class MigrationTrialMessageTests
{
    [Fact]
    public void RemovesTheNameAndEveryStringOfTheDocuments() =>
        Assert.Equal(
            "… has no …, but … and a key like note.",
            Clean("Mira has no Longbow, but Rope and a key like note.", "Mira", """{"note":["Longbow",{"name":"Rope"}]}"""));

    [Theory]
    [InlineData("Bad note: He lied.\nShe knows.", "Bad note: …")]
    [InlineData("Bad note: \"He lied.\\nShe knows.\"", "Bad note: \"…\"")]
    public void RemovesAMultilineNoteRawAndAsJson(string message, string cleaned) =>
        Assert.Equal(cleaned, Clean(message, "Mira", """{"note":"He lied.\nShe knows."}"""));

    [Fact]
    public void RemovesANameWithUmlautsAsAScriptWritesIt() =>
        Assert.Equal("""{"name":"…"}""", Clean("""{"name":"Jörg \"Bär\""}""", "Jörg \"Bär\"", "{}"));

    [Fact]
    public void KeepsAWordThatOnlyContainsAValue() =>
        Assert.Equal(
            "Anna's … is in the Annals.", Clean("Anna's Ann is in the Annals.", "Ann", "{}"));

    [Fact]
    public void KeepsCompendiumEntryIdsAlsoWhenAValueIsPartOfThem() =>
        Assert.Equal(
            "Unknown entry dnd-2024:class:fighter, dnd-2024:spell:fighter of the …",
            Clean(
                "Unknown entry dnd-2024:class:fighter, dnd-2024:spell:fighter of the fighter",
                "Mira",
                """{"entries":[{"id":"dnd-2024:class:fighter"}],"values":{"role":"fighter"}}"""));

    [Fact]
    public void KeepsTheSystemIdOfThePlugin() =>
        Assert.Equal(
            "Plugin dnd-2024@1.2.0 (migrate): no.",
            Clean("Plugin dnd-2024@1.2.0 (migrate): no.", "Mira", """{"systemId":"dnd-2024"}"""));

    [Fact]
    public void MakesOneLineOfAtMost300Characters()
    {
        var cleaned = Clean("first\r\n  second " + new string('x', 400), "Mira", "{}");

        Assert.StartsWith("first second xxx", cleaned, StringComparison.Ordinal);
        Assert.Equal(300, cleaned.Length);
    }

    [Fact]
    public void ShowsNothingWhenADocumentCannotBeRead() =>
        Assert.Equal("The migration failed. The server log has the details.", Clean("Mira's secret", "Mira", "{secret"));

    private static string Clean(string message, string name, string document) =>
        MigrationTrialMessage.Clean(message, name, [document, null], RuleSystemCatalog.DnD2024);
}
