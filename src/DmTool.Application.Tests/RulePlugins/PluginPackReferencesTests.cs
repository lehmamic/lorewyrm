using System.Text.Json;
using DmTool.Application.RulePlugins;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class PluginPackReferencesTests
{
    [Theory]
    [InlineData("""{"identity":"who","progress":"growth","hitPoints":"health","atZero":"dying","core":["more"]}""")]
    [InlineData("""{"core":["more"]}""")]
    [InlineData("""{"core":["edited"]}""")]
    public void AcceptsAHeader(string header) => Assert.Empty(Errors(header));

    [Theory]
    [InlineData(
        """
        {"identity":"who","progress":"growth","hitPoints":"health","atZero":"dying","layout":{"rows":[
        {"columns":[
        {"id":"me","width":"wide","blocks":[{"part":"avatar"},{"part":"name"},{"section":"who"},{"part":"status"},{"section":"growth"}]},
        {"id":"life","blocks":[{"part":"hitPoints"},{"part":"rests"}]}]},
        {"columns":[{"id":"values","width":"narrow","blocks":[{"section":"more"}]}]}],
        "compact":["me","values","life"]}}
        """)]
    [InlineData("""{"layout":{"rows":[{"columns":[{"id":"face","blocks":[{"part":"avatar"}]}]}]}}""")]
    public void AcceptsAHeaderWithALayout(string header) => Assert.Empty(Errors(header));

    [Theory]
    [InlineData("""[["bits",1],["crowns",10]]""")]
    [InlineData("""[["bits",1],["bits",1]]""", "crafting.currencies: the key 'bits' is used twice, give each coin its own key.")]
    [InlineData("""[["crowns",10]]""", "crafting.currencies: no coin has the value 1, give the values in the smallest unit.")]
    [InlineData(
        """[["bits",1],["mark",4],["crowns",10]]""",
        "crafting.currencies: the value 4 does not divide 10, change cannot be given.")]
    public void ChecksTheCoinsOfTheCrafting(string coins, params string[] expected)
    {
        var currencies = JsonSerializer.Deserialize<JsonElement[][]>(coins)!
            .Select(coin => new { key = coin[0].GetString(), label = new { en = "Coin" }, value = coin[1].GetInt32() });
        var pack = JsonSerializer.SerializeToElement(new { entries = Array.Empty<object>(), crafting = new { currencies } });

        Assert.Equal(expected, PluginPackReferences.Errors(pack));
    }

    [Fact]
    public void ChecksTheCoinsOfTheHolding()
    {
        var currencies = new[] { new { key = "crowns", label = new { en = "Coin" }, value = 10 } };
        var pack = JsonSerializer.SerializeToElement(new { entries = Array.Empty<object>(), holding = new { currencies } });

        Assert.Equal(
            ["holding.currencies: no coin has the value 1, give the values in the smallest unit."],
            PluginPackReferences.Errors(pack));
    }

    [Theory]
    [InlineData(true, """[["shells",1],["pearls",10]]""")]
    [InlineData(true, """[["shells",1],["shells",1]]""",
        "addition kind 'tune': currencies: the key 'shells' is used twice, give each coin its own key.")]
    [InlineData(true, """[["shells",1],["mark",4],["pearls",10]]""",
        "addition kind 'tune': currencies: the value 4 does not divide 10, change cannot be given.")]
    [InlineData(false, """[["shells",1]]""",
        "addition kind 'tune' has currencies but no terms: only the hook additionTerms asks a price, set terms: true")]
    public void ChecksTheCoinsOfAnAdditionKind(bool terms, string coins, params string[] expected)
    {
        var currencies = JsonSerializer.Deserialize<JsonElement[][]>(coins)!
            .Select(coin => new { key = coin[0].GetString(), label = new { en = "Coin" }, value = coin[1].GetInt32() });
        var kind = new { id = "tune", label = new { en = "Tune" }, from = new { types = new[] { "tune" } }, terms, currencies };
        var pack = JsonSerializer.SerializeToElement(new { entries = Array.Empty<object>(), additionKinds = new[] { kind } });

        Assert.Equal(expected, PluginPackReferences.Errors(pack));
    }

    [Fact]
    public void NamesASectionThatTheLayoutPlacesTwice() =>
        Assert.Equal(
            ["sheet section 'more' is placed twice in the sheet header layout"],
            Errors(Layout("", Column("a", More), Column("b", More))));

    [Fact]
    public void NamesAPartThatTheLayoutPlacesTwice() =>
        Assert.Equal(
            ["part 'name' is placed twice in the sheet header layout"],
            Errors(Layout("", Column("a", """{"part":"name"}"""), Column("b", """{"part":"name"}"""))));

    [Fact]
    public void NamesAColumnIdThatIsDeclaredTwice() =>
        Assert.Equal(
            ["sheet header column 'a' is declared twice"],
            Errors(Layout("", Column("a", More), Column("a", Who))));

    [Fact]
    public void NamesAnUnknownSectionInTheLayout() =>
        Assert.Equal(
            ["sheet header places the unknown section 'gone'"],
            Errors(Layout("", Column("a", """{"section":"gone"}"""))));

    [Fact]
    public void NamesASectionInTheLayoutThatIsOnATab() =>
        Assert.Equal(
            ["sheet section 'away' is in the sheet header and cannot be on a tab"],
            Errors(Layout("", Column("a", """{"section":"away"}"""))));

    [Fact]
    public void NamesTheSectionsOfTheCardThatTheLayoutPlaces() =>
        Assert.Equal(
            [
                "sheet section 'health' is in the sheet header at hitPoints, which the layout places as the part hitPoints",
                "sheet section 'dying' is in the sheet header at atZero, which the layout places as the part hitPoints",
            ],
            Errors(Layout(
                "\"hitPoints\":\"health\",\"atZero\":\"dying\",",
                Column("a", """{"section":"health"}""", """{"section":"dying"}""", Card))));

    [Fact]
    public void NamesThePartHitPointsWithoutThePlace() =>
        Assert.Equal(
            ["sheet header layout places the part hitPoints, which needs hitPoints"],
            Errors(Layout("", Column("a", Card))));

    [Fact]
    public void NamesCoreTogetherWithALayout() =>
        Assert.Equal(
            ["sheet header cannot have core together with layout, which places those sections itself"],
            Errors(Layout("\"core\":[\"more\"],", Column("a", Who))));

    [Fact]
    public void NamesThePlacesThatTheLayoutLeavesOut() =>
        Assert.Equal(
            [
                "sheet section 'who' is in the sheet header at identity but not in its layout",
                "sheet section 'growth' is in the sheet header at progress but not in its layout",
                "sheet section 'health' is in the sheet header at hitPoints but its layout has no part hitPoints",
            ],
            Errors(Layout("\"identity\":\"who\",\"progress\":\"growth\",\"hitPoints\":\"health\",", Column("a", More))));

    [Theory]
    [InlineData("""["a"]""")]
    [InlineData("""["a","a"]""")]
    [InlineData("""["a","b","b"]""")]
    [InlineData("""["a","c"]""")]
    [InlineData("""["a","b","c"]""")]
    public void NamesACompactThatDoesNotNameEveryColumnOnce(string compact) =>
        Assert.Equal(
            ["compact of the sheet header layout must name every column exactly once"],
            Errors($$$$"""{"layout":{"rows":[{"columns":[{{{{Column("a", Who)}}}},{{{{Column("b", More)}}}}]}],"compact":{{{{compact}}}}}}"""));

    [Fact]
    public void NamesAnAvatarThatIsNotFirstInItsColumn() =>
        Assert.Equal(
            ["part avatar must be the first block of sheet header column 'a'"],
            Errors(Layout("", Column("a", Who, """{"part":"avatar"}"""))));

    [Fact]
    public void NamesAnAvatarThatIsFirstAndBelowAnotherBlock() =>
        Assert.Equal(
            [
                "part 'avatar' is placed twice in the sheet header layout",
                "part avatar must be the first block of sheet header column 'a'",
            ],
            Errors(Layout("", Column("a", """{"part":"avatar"}""", """{"part":"name"}""", """{"part":"avatar"}"""))));

    private const string Who = """{"section":"who"}""";

    private const string More = """{"section":"more"}""";

    private const string Card = """{"part":"hitPoints"}""";

    private static string Column(string id, params string[] blocks) =>
        $$$"""{"id":"{{{id}}}","blocks":[{{{string.Join(',', blocks)}}}]}""";

    private static string Layout(string places, params string[] columns) =>
        $$$"""{{{{places}}}"layout":{"rows":[{"columns":[{{{string.Join(',', columns)}}}]}]}}""";

    [Fact]
    public void NamesAnUnknownSectionInTheHeader() =>
        Assert.Equal(["sheet header places the unknown section 'gone'"], Errors("""{"progress":"gone"}"""));

    [Fact]
    public void NamesASectionInTheHeaderThatIsOnATab() =>
        Assert.Equal(["sheet section 'away' is in the sheet header and cannot be on a tab"], Errors("""{"core":["away"]}"""));

    [Theory]
    [InlineData("""{"progress":"more","core":["more"]}""")]
    [InlineData("""{"core":["more","more"]}""")]
    public void NamesASectionThatIsPlacedTwice(string header) =>
        Assert.Equal(["sheet section 'more' is placed twice in the sheet header"], Errors(header));

    [Theory]
    [InlineData("who")]
    [InlineData("twin")]
    public void NamesAHitPointSectionWithoutExactlyOneHitPointField(string section) =>
        Assert.Equal(
            [$"sheet section '{section}' is in the sheet header at hitPoints and needs exactly one field of the widget hit-points"],
            Errors($$$"""{"hitPoints":"{{{section}}}"}"""));

    [Fact]
    public void NamesASectionAtZeroWithoutHitPoints() =>
        Assert.Equal(["sheet section 'dying' is in the sheet header at atZero, which needs hitPoints"], Errors("""{"atZero":"dying"}"""));

    [Fact]
    public void NamesAnIdentityFieldOfAnUnsuitableWidget() =>
        Assert.Equal(
            ["field 'grit' of sheet section 'more' is in the sheet header at identity, which takes only text, entries and number"],
            Errors("""{"identity":"more"}"""));

    [Fact]
    public void NamesIdentityFieldsThatCanBeEditedWithOneErrorForEachFieldInTheirOrder() =>
        Assert.Equal(
            [
                "field 'renown' of sheet section 'edited' is in the sheet header at identity, which cannot be edited",
                "field 'grit' of sheet section 'edited' is in the sheet header at identity, which takes only text, entries and number",
                "field 'fame' of sheet section 'edited' is in the sheet header at identity, which cannot be edited",
            ],
            Errors("""{"identity":"edited"}"""));

    [Fact]
    public void NamesAnActionGroupThatIsDeclaredTwice() =>
        Assert.Equal(
            ["action group 'deed' is declared twice"],
            ErrorsOf("""{"sheet":{"actionGroups":[{"id":"deed"},{"id":"deed"}]}}"""));

    [Theory]
    [InlineData("oak", "ash", "con", new string[0])]
    [InlineData(
        "oak",
        "oak",
        "gone",
        new[] { "rest 'short' uses the unknown value 'gone'", "rest 'short' spends the resource 'oak' twice, name it once in spends" })]
    public void ChecksTheSpendsOfARest(string first, string second, string bonus, string[] errors)
    {
        string Kind(string resource, string added) =>
            $$"""{"resource":"{{resource}}","restores":"hp","sides":"die","bonus":"{{added}}"}""";

        Assert.Equal(
            errors,
            ErrorsOf(
                $$$"""
                {"values":{"oak":{},"ash":{},"hp":{},"die":{},"con":{}},
                "sheet":{"rests":[{"id":"short","spends":[{{{Kind(first, "con")}}},{{{Kind(second, bonus)}}}]}]}}
                """));
    }

    private const string Rising = """{"id":"class","type":"pick","count":1,"from":{"types":["class"]}}""";

    [Theory]
    [InlineData(Rising)]
    [InlineData("")]
    public void AcceptsOneWorkflowWithEntryLevels(string choice) =>
        Assert.Empty(ChangeErrors("", LevelUp("grow", "advance", choice)));

    [Fact]
    public void NamesAWorkflowWithEntryLevelsOfAnotherKindAndASecondOne() =>
        Assert.Equal(
            [
                "workflow 'free' has entryLevels, which needs the kind advance",
                "workflow 'free' is another workflow with entryLevels, keep it on only one",
            ],
            ChangeErrors("", $"{LevelUp("grow", "advance", "")},{LevelUp("free", "custom", "")}"));

    [Theory]
    [InlineData("""{"id":"class","type":"roll","dice":"1d6","targets":["might"]}""")]
    [InlineData("""{"id":"class","type":"pick","count":2,"from":{"types":["class"]}}""")]
    [InlineData("""{"id":"class","type":"pick","count":1,"options":[{"id":"oar"}]}""")]
    public void NamesAChoiceThatCannotDecideWhichEntryRises(string choice) =>
        Assert.Equal(
            [
                "choice 'class' of step 'gear' of workflow 'grow' decides which entry rises, so it must be of the type pick with count 1 and from",
            ],
            ChangeErrors("", LevelUp("grow", "advance", choice)));

    private static string LevelUp(string id, string kind, string choice) =>
        Workflow(id, kind, choice)[..^1] + ""","entryLevels":{"choice":"class","entries":{"types":["class"]}}}""";

    [Fact]
    public void AcceptsAChoiceOfAnEntryAndOfCreationThatChangesAtARestOfTheSheet() =>
        Assert.Empty(ChangeErrors(Entry($"\"choices\":[{Marked("style")}]"), Workflow("create", "create", Marked("style"))));

    [Fact]
    public void NamesARestThatTheSheetDoesNotHaveWhereverTheChoiceStands() =>
        Assert.Equal(
            [
                "choice 'granted' of entry 'x:crew:a' changes at the unknown rest 'dawn'",
                "choice 'later' of entry 'x:crew:a' changes at the unknown rest 'dusk'",
                "choice 'style' of step 'gear' of workflow 'create' changes at the unknown rest 'noon'",
            ],
            ChangeErrors(
                Entry(
                    $$$"""
                    "grants":[{"type":"choice","choice":{{{Marked("granted", "dawn")}}}}],"progression":{"steps":[{"choices":[{{{Marked("later", "dusk")}}}]}]}
                    """),
                Workflow("create", "create", Marked("style", "noon"))));

    [Fact]
    public void NamesAMarkedChoiceOfAWorkflowThatDoesNotCreateCharacters() =>
        Assert.Equal(
            [
                "choice 'style' of step 'gear' of workflow 'grow' changes at a rest, which needs a workflow of the kind create",
                "choice 'style' of step 'gear' of workflow 'free' changes at a rest, which needs a workflow of the kind create",
            ],
            ChangeErrors("", $"{Workflow("grow", "advance", Marked("style"))},{Workflow("free", null, Marked("style"))}"));

    [Fact]
    public void AcceptsAChangeableChoiceWhoseOptionsOpenPicksAndAssignments() =>
        Assert.Empty(ChangeErrors(
            Entry(Opening(Marked("grip"), """{"id":"share","type":"assign","targets":["might"],"patterns":[[1]]}""")),
            ""));

    [Fact]
    public void NamesAChangeableChoiceWhoseOptionsOpenAChoiceThatWritesValues() =>
        Assert.Equal(
            ["choice 'style' of entry 'x:crew:a' can change, so its options can only open choices of the type pick or assign"],
            ChangeErrors(Entry(Opening("""{"id":"cast","type":"roll","dice":"1d6","targets":["might"]}""")), ""));

    [Fact]
    public void AcceptsOccasionsAtARestAndAtALevelUpWithAFeatureOfThePack() =>
        Assert.Empty(ChangeErrors(
            Entry(Choices(Listed("style", """["oar"]""", "\"feature\":\"x:crew:a\",\"changes\":[{\"at\":\"night\",\"count\":1,\"feature\":\"x:crew:a\"},{\"at\":\"grow\"}]"))),
            Workflow("grow", "advance", "")));

    [Fact]
    public void NamesAnUnknownOccasionARepeatedOneAndOneThatIsARestAndAWorkflow() =>
        Assert.Equal(
            [
                "choice 'style' of entry 'x:crew:a' names 'night' twice in changes",
                "choice 'style' of entry 'x:crew:a' changes at 'dawn', which is no rest of the sheet and no workflow of the kind advance",
                "choice 'style' of entry 'x:crew:a' changes at 'night', which is a rest and a workflow",
            ],
            ChangeErrors(
                Entry(Choices(Listed("style", """["oar"]""", """
                    "changes":[{"at":"dawn"},{"at":"night"},{"at":"night","count":2}]
                    """))),
                Workflow("night", "advance", "")));

    [Fact]
    public void NamesChangesOfAChoiceOutsideCreation() =>
        Assert.Equal(
            ["choice 'style' of step 'gear' of workflow 'grow' can change, which needs a workflow of the kind create"],
            ChangeErrors("", Workflow("grow", "advance", Listed("style", """["oar"]""", """
                "changes":[{"at":"grow"}]
                """))));

    [Fact]
    public void NamesAFeatureThatThePackDoesNotHave() =>
        Assert.Equal(
            [
                "choice 'style' of entry 'x:crew:a' names the feature 'x:feature:gone', which the pack does not have",
                "choice 'style' of entry 'x:crew:a' names the feature 'x:feature:later', which the pack does not have",
            ],
            ChangeErrors(
                Entry(Choices(Listed("style", """["oar"]""", """
                    "feature":"x:feature:gone","changes":[{"at":"night","feature":"x:feature:later"}]
                    """))),
                ""));

    [Fact]
    public void AcceptsChoicesOfOneListWithTheSameAndWithDifferentOptions()
    {
        var first = Listed("first", """["oar","pole"]""");
        var second = Listed("second", """["pole","oar"]""");

        var third = Listed("third", """["oar"]""");

        Assert.Empty(ChangeErrors(Entry(Choices($"{first},{second},{third}")), ""));
    }

    [Fact]
    public void NamesAGroupOfAnEntryViewThatIsDeclaredTwice() =>
        Assert.Equal(
            ["group of the view of 'armor' 'light' is declared twice"],
            ErrorsOf("""{"entryViews":{"armor":{"groups":[{"id":"light"},{"id":"light"}]}}}"""));

    [Theory]
    [InlineData("""{"id":"price","format":"price"}""")]
    [InlineData("""{"id":"price","format":"text","currencies":[{"key":"crown"}]}""")]
    [InlineData("""{"id":"price","currencies":[{"key":"crown"}]}""")]
    public void NamesAPriceAndCurrenciesWithoutEachOther(string fact) =>
        Assert.Equal(
            ["fact 'price' of the view of 'armor' needs the format price and currencies together"],
            ErrorsOf($$$$"""{"entryViews":{"armor":{"facts":[{{{{fact}}}}]}}}"""));

    [Fact]
    public void AcceptsAPriceWithCurrenciesAndGroups() =>
        Assert.Empty(ErrorsOf(
            """
            {"entryViews":{"armor":{"groups":[{"id":"light"},{"id":"heavy"}],
            "facts":[{"id":"price","format":"price","currencies":[{"key":"crown"}]},{"id":"weight"}]}}}
            """));

    private const string Table = """{"id":"calls","widget":"entries","bind":"entries.call","table":true,"roleLabels":{"always":{"en":"always"}}}""";
    private const string WhatCalls = "field 'calls' of sheet section 'main'";

    [Fact]
    public void AcceptsOneFieldWithTableAndRoleLabels() => Assert.Empty(TableErrors(Table));

    [Fact]
    public void NamesTableOnAnotherWidget() =>
        Assert.Equal(
            [$"{WhatCalls} has table, which only the widget entries reads"],
            TableErrors("""{"id":"calls","widget":"attacks","table":true}"""));

    [Fact]
    public void NamesTableTogetherWithFactsOrGroupLabels() =>
        Assert.Equal(
            [
                $"{WhatCalls} has table, which cannot be used together with facts",
                $"{WhatCalls} has table, which cannot be used together with groupLabels",
            ],
            TableErrors("""{"id":"calls","widget":"entries","table":true,"facts":2,"groupLabels":{"1":{"en":"One"}}}"""));

    [Fact]
    public void NamesASecondFieldWithTable() =>
        Assert.Equal(
            ["field 'more' of sheet section 'main' is another field with table, keep only one on the sheet"],
            TableErrors($$"""{{Table}},{"id":"more","widget":"entries","table":true}"""));

    [Fact]
    public void NamesRoleLabelsWithoutTable() =>
        Assert.Equal(
            [$"{WhatCalls} has roleLabels, which needs table or a section of the area preview"],
            TableErrors("""{"id":"calls","widget":"entries","table":false,"roleLabels":{"always":{"en":"always"}}}"""));

    [Fact]
    public void AcceptsABadgeExplainedByAMissingEntryAndNamesOneWithBothExplanations()
    {
        Assert.Empty(BadgeErrors("""{"id":"held","entry":"x:rule:gone"}"""));
        Assert.Equal(
            ["badge 'held' of the view of 'call' has entry and description, use only one"],
            BadgeErrors("""{"id":"held","entry":"x:rule:gone","description":{"en":"Ends."}}"""));
    }

    private static IReadOnlyList<string> TableErrors(string fields) =>
        ErrorsOf($$$$"""{"sheet":{"sections":[{"id":"main","fields":[{{{{fields}}}}]}]}}""");

    private static IReadOnlyList<string> BadgeErrors(string badge) =>
        ErrorsOf($$$$"""{"entryViews":{"call":{"badges":[{{{{badge}}}}]}}}""");

    [Fact]
    public void AcceptsAnItemStateOfTheInventory() =>
        Assert.Empty(ErrorsOf(ItemStateSheet(ItemStateField("gear", "inventory", "bonds"))));

    [Fact]
    public void NamesAnItemStateOnAnotherWidget() =>
        Assert.Equal(
            ["field 'gear' of sheet section 'main' has itemState, which only the widget inventory reads: move it to the inventory field"],
            ErrorsOf(ItemStateSheet(ItemStateField("gear", "resource-list", "bonds"))));

    [Fact]
    public void NamesASecondItemStateAndAnUnknownLimit() =>
        Assert.Equal(
            [
                "field 'more' of sheet section 'main' is another field with itemState, keep only one on the sheet",
                "field 'more' of sheet section 'main' limits its item state by the unknown value 'knots': declare it in values",
            ],
            ErrorsOf(ItemStateSheet(
                $"{ItemStateField("gear", "inventory", "bonds")},{ItemStateField("more", "inventory", "knots")}")));

    private static string ItemStateSheet(string fields) =>
        $$$"""{"values":{"bonds":{}},"sheet":{"sections":[{"id":"main","fields":[{{{fields}}}]}]}}""";

    private static string ItemStateField(string id, string widget, string resource) =>
        $$$$"""
        {"id":"{{{{id}}}}","widget":"{{{{widget}}}}","bind":"inventory",
        "itemState":{"id":"bonded","limit":{"resource":"{{{{resource}}}}"}}}
        """;

    private static string Opening(params string[] choices)
    {
        var grants = string.Join(",", choices.Select(choice => $$"""{"type":"choice","choice":{{choice}}}"""));

        return Choices($$$"""{"id":"style","type":"pick","changeAt":["night"],"options":[{"id":"oar","grants":[{{{grants}}}]}]}""");
    }

    private static string Choices(string choices) => $"\"choices\":[{choices}]";

    private static string Listed(string id, string options, string content = "")
    {
        using var document = JsonDocument.Parse(options);
        var offered = string.Join(",", document.RootElement.EnumerateArray().Select(option => $$"""{"id":"{{option.GetString()}}"}"""));
        var more = content.Length == 0 ? "" : $",{content}";

        return $$"""{"id":"{{id}}","type":"pick","list":"calls","options":[{{offered}}]{{more}}}""";
    }

    private static string Marked(string id, string rest = "night") =>
        $$"""{"id":"{{id}}","type":"pick","changeAt":["{{rest}}"],"options":[{"id":"oar"}]}""";

    private static string Entry(string content) => $$$"""{"id":"x:crew:a",{{{content}}}}""";

    private static string Workflow(string id, string? kind, string choice)
    {
        var declared = kind is null ? "" : $"\"kind\":\"{kind}\",";
        return $$$$"""{"id":"{{{{id}}}}",{{{{declared}}}}"steps":[{"id":"gear","choices":[{{{{choice}}}}]}]}""";
    }

    private const string EntryFacet = """{"type":"song","key":"choirs","label":{"en":"Choirs"},"entryType":"choir"}""";

    [Theory]
    [InlineData(EntryFacet, """{"facet":"choirs","reverse":{"label":{"en":"Songs"}}}""", null)]
    [InlineData(EntryFacet, """{"facet":"choirs"},{"facet":"choirs"}""", "relation 'choirs' of the view of 'song' is declared twice")]
    [InlineData(EntryFacet, """{"facet":"tide"}""", "relation 'tide' of the view of 'song' needs the facet 'song.tide'")]
    [InlineData(
        """{"type":"song","key":"choirs","label":{"en":"Choirs"}}""",
        """{"facet":"choirs","reverse":{"label":{"en":"Songs"}}}""",
        "relation 'choirs' of the view of 'song' has reverse, so its facet needs entryType")]
    [InlineData(
        """{"type":"song","key":"choirs","label":{"en":"Choirs"},"entryType":"choir","values":{}}""",
        """{"facet":"choirs"}""",
        "facet 'song.choirs' has values and entryType, use only one")]
    public void ChecksTheRelationsOfAView(string facet, string relations, string? error)
    {
        var errors = ErrorsOf(
            $$$$"""{"entries":[],"facets":[{{{{facet}}}}],"entryViews":{"song":{"relations":[{{{{relations}}}}]}}}""");

        Assert.Equal(error is null ? [] : [error], errors);
    }

    private static IReadOnlyList<string> ChangeErrors(string entries, string workflows) =>
        ErrorsOf($$$$"""{"entries":[{{{{entries}}}}],"workflows":[{{{{workflows}}}}],"sheet":{"rests":[{"id":"night"}]}}""");

    private static IReadOnlyList<string> ErrorsOf(string pack)
    {
        using var document = JsonDocument.Parse(pack);
        return PluginPackReferences.Errors(document.RootElement);
    }

    private static IReadOnlyList<string> Errors(string header)
    {
        const string hitPoints = """{"id":"hp","widget":"hit-points","bind":"resources.hitPoints"}""";
        var pack =
            $$$$"""
            {"values":{"hitPoints":{"label":{"en":"HP"}}},"sheet":{"header":{{{{header}}}},"tabs":[{"id":"extra"}],"sections":[
            {"id":"who","fields":[{"id":"folk","widget":"entries"},{"id":"motto","widget":"text"},{"id":"rank","widget":"number"}]},
            {"id":"growth","fields":[{"id":"xp","widget":"number"}]},
            {"id":"health","fields":[{{{{hitPoints}}}},{"id":"dice","widget":"resource"}]},
            {"id":"twin","fields":[{{{{hitPoints}}}},{"id":"spare","widget":"hit-points","bind":"resources.hitPoints"}]},
            {"id":"dying","fields":[{"id":"marks","widget":"resource-list"}]},
            {"id":"more","fields":[{"id":"grit","widget":"stat"}]},
            {"id":"edited","fields":[{"id":"renown","widget":"number","edit":"play"},{"id":"grit","widget":"stat","edit":"override"},{"id":"rank","widget":"number"},{"id":"fame","widget":"number","edit":"override"}]},
            {"id":"away","tab":"extra","fields":[{"id":"note","widget":"markdown"}]}]}}
            """;
        using var document = JsonDocument.Parse(pack);
        return PluginPackReferences.Errors(document.RootElement);
    }

    private const string Eyes = """{"id":"eyes","section":"body"}""";
    private const string EyesField = """{"id":"eyes","widget":"text","bind":"data.details.eyes"}""";
    private const string Names = """{"id":"names","widget":"aliases","bind":"aliases"}""";
    private const string What = "field 'eyes' of step 'details' of workflow 'create'";

    [Fact]
    public void AcceptsAFieldInASectionThatListsItNextToTheFurtherNames() =>
        Assert.Empty(DetailErrors(Section("body", $"{EyesField},{Names}"), Step("details", Eyes)));

    [Fact]
    public void AcceptsFieldsWithoutASectionThatHaveTheSameIdInTwoSteps() =>
        Assert.Empty(DetailErrors(
            Section("body", Names),
            $"{Step("one", """{"id":"note"}""")},{Step("two", """{"id":"note"}""")}"));

    [Fact]
    public void NamesASectionTheSheetDoesNotHave() =>
        Assert.Equal(
            [$"{What} names the unknown section 'gone', name a section of the sheet"],
            DetailErrors(Section("body", EyesField), Step("details", """{"id":"eyes","section":"gone"}""")));

    [Fact]
    public void NamesASectionThatDoesNotListTheField() =>
        Assert.Equal(
            [$"{What} is in the section 'body', which does not list it: add a field with bind 'data.details.eyes' to that section"],
            DetailErrors(Section("body", Names), Step("details", Eyes)));

    [Fact]
    public void NamesASectionInTheSheetHeader() =>
        Assert.Equal(
            [$"{What} is in the section 'body', which is in the sheet header: name a section outside the header"],
            DetailErrors(Section("body", EyesField), Step("details", Eyes), """{"core":["body"]}"""));

    [Fact]
    public void NamesASectionInTheAreaOfTheHeader() =>
        Assert.Equal(
            [$"{What} is in the section 'body', which is in the sheet header: name a section outside the header"],
            DetailErrors(
                Section("body", EyesField).Replace("\"id\":\"body\"", "\"id\":\"body\",\"area\":\"header\""),
                Step("details", Eyes)));

    private static IReadOnlyList<string> BesideErrors(string sheet, string preview, string field = "")
    {
        var workflow = $$"""
            {"id":"create","kind":"create","label":{"en":"Create"},"preview":[{{preview}}],"steps":[{"id":"details","kind":"text","label":{"en":"Details"},"fields":[{{field}}]}]}
            """;
        using var document = JsonDocument.Parse($$"""{"entries":[],"sheet":{{sheet}},"workflows":[{{workflow}}]}""");
        return PluginPackReferences.Errors(document.RootElement);
    }

    private const string Beside = """{"id":"body","area":"preview","fields":[{"id":"eyes","widget":"text","bind":"data.details.eyes"}]}""";

    [Fact]
    public void AcceptsASectionOfTheAreaPreviewThatAWorkflowPreviews() =>
        Assert.Empty(BesideErrors($$"""{"sections":[{{Beside}}]}""", "\"body\""));

    [Fact]
    public void NamesASectionOfTheAreaPreviewThatNoWorkflowPreviews() =>
        Assert.Equal(
            ["sheet section 'body' has the area preview, so name it in the preview of a workflow"],
            BesideErrors($$"""{"sections":[{{Beside}}]}""", ""));

    [Fact]
    public void NamesASectionOfTheAreaPreviewOnATabAndInTheHeader()
    {
        var onTab = Beside.Replace("\"area\":\"preview\"", "\"area\":\"preview\",\"tab\":\"extra\"");

        var errors = BesideErrors(
            $$"""{"tabs":[{"id":"extra","label":{"en":"Extra"} }],"header":{"core":["body"]},"sections":[{{onTab}}]}""", "\"body\"");

        Assert.Contains("sheet section 'body' has the area preview and cannot be on a tab", errors);
        Assert.Contains("sheet section 'body' has the area preview and cannot be in the sheet header", errors);
    }

    [Fact]
    public void NamesWhatASectionOfTheAreaPreviewCannotShow()
    {
        const string fields = """
            {"id":"journal","widget":"notes","bind":"notes"},{"id":"names","widget":"aliases","bind":"aliases"},{"id":"calls","widget":"entries","bind":"entries.call","table":true}
            """;

        Assert.Equal(
            [
                "sheet section 'body' has the area preview and cannot have field 'journal' of the widget notes",
                "sheet section 'body' has the area preview and cannot have field 'names' of the widget aliases",
                "sheet section 'body' has the area preview and cannot have field 'calls' with table",
            ],
            BesideErrors($$"""{"sections":[{"id":"body","area":"preview","fields":[{{fields}}]}]}""", "\"body\""));
    }

    [Fact]
    public void AcceptsRoleLabelsInASectionOfTheAreaPreviewBesideATableOnTheSheet()
    {
        var words = Table.Replace("\"table\":true,", "");

        Assert.Empty(BesideErrors(
            $$"""{"sections":[{"id":"body","area":"preview","fields":[{{words}}]},{"id":"main","fields":[{{Table}}]}]}""", "\"body\""));
    }

    [Fact]
    public void NamesAFieldInASectionOfTheAreaPreview() =>
        Assert.Equal(
            [$"{What} is in the section 'body', which is not on the sheet: name a section of the sheet"],
            BesideErrors($$"""{"sections":[{{Beside}}]}""", "\"body\"", Eyes));

    [Fact]
    public void NamesAFieldWithASectionThatTheCreateWorkflowHasTwice() =>
        Assert.Equal(
            ["field 'eyes' of workflow 'create' has a section and is declared twice, give it an id that no other field of the workflow has"],
            DetailErrors(
                Section("body", EyesField),
                $"{Step("details", Eyes)},{Step("more", """{"id":"eyes"}""")}"));

    [Fact]
    public void NamesFurtherNamesBoundToSomethingElse() =>
        Assert.Equal(
            ["field 'names' of sheet section 'body' must be bound to aliases"],
            DetailErrors(Section("body", """{"id":"names","widget":"aliases","bind":"data.names"}"""), ""));

    [Fact]
    public void NamesFurtherNamesInTheSheetHeader() =>
        Assert.Equal(
            [
                "field 'names' of sheet section 'who' is in the sheet header at identity, which takes only text, entries and number",
                "field 'names' of sheet section 'who' is in the sheet header, which cannot show aliases: move it to a section outside the header",
            ],
            DetailErrors(Section("who", Names), "", """{"identity":"who"}"""));

    [Fact]
    public void NamesASecondWidgetOfTheFurtherNames() =>
        Assert.Equal(
            ["field 'names' of sheet section 'more' is another field of the widget aliases, keep only one on the sheet"],
            DetailErrors($"{Section("body", Names)},{Section("more", Names)}", ""));

    [Fact]
    public void AcceptsTheNotesAndEachNoteGroupOnceAndAnyOtherBindOfTheWidget() =>
        Assert.Empty(DetailErrors(
            Section("body", $"{NotesField("a", "notes")},{NotesField("b", "notes.debtors")},{NotesField("c", "play.notes")},{NotesField("d", "notes")}"),
            ""));

    [Theory]
    [InlineData("notes.")]
    [InlineData("notes.Debtors")]
    [InlineData("notes.salt.routes")]
    [InlineData("notes.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
    public void NamesANoteGroupWithoutASlug(string bind) =>
        Assert.Equal(
            [$"field 'a' of sheet section 'body' is bound to '{bind}': after notes. comes an id of at most 64 lower-case letters, digits and single hyphens"],
            DetailErrors(Section("body", NotesField("a", bind)), ""));

    [Fact]
    public void AsksForTheLabelOfANoteGroupNotOfThePlainNotes() =>
        Assert.Equal(
            ["field 'b' of sheet section 'body' is bound to 'notes.debtors' and has no label, add one that names the note group"],
            DetailErrors(
                Section("body", """{"id":"a","widget":"notes","bind":"notes"},{"id":"b","widget":"notes","bind":"notes.debtors"}"""),
                ""));

    [Fact]
    public void NamesANoteGroupThatIsOnTheSheetTwice() =>
        Assert.Equal(
            ["field 'b' of sheet section 'more' is another field bound to 'notes.debtors', keep each note group only once on the sheet"],
            DetailErrors(
                $"{Section("body", NotesField("a", "notes.debtors"))},{Section("more", NotesField("b", "notes.debtors"))}",
                ""));

    [Fact]
    public void NamesAnEntryTypeThatIsDeclaredTwiceAndOneWhoseIconIsNoPathData() =>
        Assert.Equal(
            ["entry type 'spell' is declared twice", "entry type 'path' has an icon that is no valid SVG path data"],
            ErrorsOf(
                """
                {"entryTypes":[{"type":"spell"},{"type":"spell","icon":{"name":"flame"}},
                {"type":"path","icon":{"path":"not a path"}},{"type":"craft","icon":{"path":"M4 4l16 16"}}]}
                """));

    private static string NotesField(string id, string bind) =>
        $$"""{"label":{"en":"Notes"},"id":"{{id}}","widget":"notes","bind":"{{bind}}"}""";

    private static string Section(string id, string fields) => $$"""{"id":"{{id}}","fields":[{{fields}}]}""";

    private static string Step(string id, string fields) => $$"""{"id":"{{id}}","kind":"text","fields":[{{fields}}]}""";

    private static IReadOnlyList<string> DetailErrors(string sections, string steps, string? header = null)
    {
        var placed = header is null ? "" : $"\"header\":{header},";
        return ErrorsOf(
            $$$$"""{"sheet":{{{{{placed}}}}"sections":[{{{{sections}}}}]},"workflows":[{"id":"create","kind":"create","steps":[{{{{steps}}}}]}]}""");
    }
}
