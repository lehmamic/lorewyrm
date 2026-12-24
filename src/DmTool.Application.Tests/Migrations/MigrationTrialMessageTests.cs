using System.Text.Json;
using DmTool.Application.Migrations;
using DmTool.Application.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests.Migrations;

public sealed class MigrationTrialMessageTests
{
    [Fact]
    public void RemovesTheNameAndEveryStringAndFreeKeyOfTheDocuments() =>
        Assert.Equal(
            "… has no …, but … and a key like ….",
            Clean("Mira has no Longbow, but Rope and a key like note.", "Mira", """{"note":["Longbow",{"name":"Rope"}]}"""));

    [Theory]
    [InlineData("Bad note: He lied.\nShe knows.", "Bad …: …")]
    [InlineData("Bad note: \"He lied.\\nShe knows.\"", "Bad …: \"…\"")]
    public void RemovesAMultilineNoteRawAndAsJson(string message, string cleaned) =>
        Assert.Equal(cleaned, Clean(message, "Mira", """{"note":"He lied.\nShe knows."}"""));

    [Fact]
    public void RemovesANameWithUmlautsAsAScriptWritesIt() =>
        Assert.Equal("""{"name":"…"}""", Clean("""{"name":"Jörg \"Bär\""}""", "Jörg \"Bär\"", "{}"));

    [Theory]
    [InlineData("Fire\n🔥 burns", """{"note":"Fire\n🔥 burns"}""")]
    [InlineData("60\u00A0ft \"cone\"", "{\"note\":\"60\u00A0ft \\\"cone\\\"\"}")]
    [InlineData("Fire\u001Fburns", """{"note":"Fire\u001fburns"}""")]
    public void RemovesATextAsJsonStringifyWritesIt(string note, string printed) =>
        Assert.Equal("""{"…":"…"}""", Clean(printed, "Mira", JsonSerializer.Serialize(new { note })));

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
    public void ShowsOfAPrintedCharacterOnlyWhatTheContractFixes()
    {
        const string character =
            """{"systemId":"dnd-2024","level":1,"values":{"might":9},"choices":{},"entries":[{"id":"dnd-2024:origin:hills"}],"data":{"note":"secret","ledger":{"Zorblax heir":4711}}}""";
        const string shown =
            """{"systemId":"dnd-2024","level":…,"values":{"…":…},"choices":{},"entries":[{"id":"dnd-2024:origin:hills"}],"data":{"…":"…","…":{"…":…}}}""";

        Assert.Equal(
            $"Plugin dnd-2024 (migrate): Bad … in {shown}",
            Clean($"Plugin dnd-2024 (migrate): Bad note in {character}", "Mira", character));
    }

    [Theory]
    [InlineData("9 of 19, 4.9, 9.5 and v1.9.2.", "… of 19, 4.9, 9.5 and v1.9.2.")]
    [InlineData("It has 9.", "It has ….")]
    [InlineData("[9,-9] and 9hp", "[…,…] and …hp")]
    [InlineData("1.5 or 1.50, 1000 or 1e3, 1e+21", "… or …, … or …, …")]
    [InlineData("dnd-2024 with dnd-2024:item:rope-9 and 2024", "dnd-2024 with dnd-2024:item:rope-9 and …")]
    public void RemovesNumbersOnlyAsWholeNumbers(string message, string cleaned) =>
        Assert.Equal(cleaned, Clean(message, "Mira", """{"data":[9,1.50,1e3,1000000000000000000000,2024]}"""));

    [Fact]
    public void KeepsTheEntryIdInTheKeyOfAChoiceButNotTheChoice() =>
        Assert.Equal(
            "choices dnd-2024:class:fighter#… and …",
            Clean(
                "choices dnd-2024:class:fighter#skills and create@1#feat",
                "Mira",
                """{"choices":{"dnd-2024:class:fighter#skills":{},"create@1#feat":{}}}"""));

    [Fact]
    public void RemovesAContractNameThatIsAlsoAFreeKey() =>
        Assert.Equal("… and entries", Clean("notes and entries", "Mira", """{"entries":[],"data":{"notes":null}}"""));

    [Theory]
    [InlineData(
        RulePluginSchemas.CharacterPlay,
        """{"used":{"hp":3},"inventory":{"my-rope":{"name":"Rope","quantity":2,"note":"wet"}},"notes":"none"}""",
        """{"used":{"…":…},"inventory":{"…":{"name":"…","quantity":…,"note":"…"}},"notes":"…"}""")]
    [InlineData(
        RulePluginSchemas.StatblockData,
        """{"abilities":{"str":{"score":18}},"skills":[{"id":"stealth","bonus":6}]}""",
        """{"…":{"…":{"score":…}},"…":[{"id":"…","bonus":…}]}""")]
    public void KeepsTheNamesTheContractFixesInPlayValuesAndStatblocks(string definition, string document, string cleaned) =>
        Assert.Equal(cleaned, Clean(document, "Mira", document, definition));

    [Fact]
    public void KeepsTheOpeningOfTheHostAlsoWhenItsWordsAreContent() =>
        Assert.Equal(
            "Plugin dnd-2024@1.2.0 (migrate): … failed at ….",
            Clean("Plugin dnd-2024@1.2.0 (migrate): migrate failed at 1.2.", "Plugin", """{"data":{"migrate":1.2}}"""));

    [Fact]
    public void AStateThatBreaksTheContractShowsNoFreeKey() =>
        Assert.Equal(
            """{"level":"…","…":true,"data":{"…":…}}""",
            Clean("""{"level":"x","Zorblax":true,"data":{"heir":7}}""", "Mira", """{"level":"x","Zorblax":true,"data":{"heir":7}}"""));

    [Fact]
    public void RemovesAKeyAsASchemaErrorWritesIt() =>
        Assert.Equal(
            "/…/…/score: no",
            Clean("/abilities/acid~1fire/score: no", "Mira", """{"abilities":{"acid/fire":{"score":1}}}""", RulePluginSchemas.StatblockData));

    [Fact]
    public void KeepsBooleansAndNull() =>
        Assert.Equal("true, false, null", Clean("true, false, null", "Mira", """{"data":[true,false,null]}"""));

    [Fact]
    public void MakesOneLineOfAtMost300Characters()
    {
        var cleaned = Clean("first\r\n  second " + new string('x', 400), "Mira", "{}");

        Assert.StartsWith("first second xxx", cleaned, StringComparison.Ordinal);
        Assert.Equal(300, cleaned.Length);
    }

    [Fact]
    public async Task ReadsALongMessageOnlyAsFarAsItIsShown()
    {
        var random = new Random(1);
        var texts = Enumerable.Range(0, 8000)
            .Select(_ => string.Concat(Enumerable.Range(0, 10).Select(_ => (char)('a' + random.Next(26)))))
            .ToArray();
        var document = JsonSerializer.Serialize(new { data = texts });
        var message = $"{texts[0]} " + string.Concat(Enumerable.Repeat("unknown ", 20_000));

        var cleaned = await Task.Run(() => Clean(message, "Mira", document), TestContext.Current.CancellationToken)
            .WaitAsync(TimeSpan.FromSeconds(10), TestContext.Current.CancellationToken);

        Assert.StartsWith("… unknown unknown ", cleaned, StringComparison.Ordinal);
        Assert.Equal(300, cleaned.Length);
    }

    [Fact]
    public void ShowsNothingWhenTheCleaningTakesTooLong()
    {
        var document = JsonSerializer.Serialize(new { data = Enumerable.Range(0, 20_000).Select(index => $" secret{index}") });

        Assert.Equal(
            "The migration failed. The server log has the details.",
            Clean("Mira" + new string(' ', 1_000_000), "Mira", document));
    }

    [Fact]
    public void ShowsNothingWhenADocumentCannotBeRead() =>
        Assert.Equal("The migration failed. The server log has the details.", Clean("Mira's secret", "Mira", "{secret"));

    private static string Clean(
        string message, string name, string document, string definition = RulePluginSchemas.CharacterDraft) =>
        MigrationTrialMessage.Clean(message, name, [(definition, document), (definition, null)], [], RuleSystemCatalog.DnD2024);
}
