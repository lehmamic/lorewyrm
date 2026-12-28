using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Testing;

namespace DmTool.Application.Tests.Compendium;

public sealed class EntryReferenceReadingTests
{
    private const string New = "dnd-2024:item:new";

    private static readonly IReadOnlySet<string> Wanted = new HashSet<string> { ReferencingAggregates.Old };

    private static readonly EntryReplacements Replacements = EntryReplacements.Of(
        [new ReplacementClaim(CompendiumEntryId.From(New), CompendiumEntryId.From(ReferencingAggregates.Old), true)],
        new HashSet<CompendiumEntryId> { CompendiumEntryId.From(New) });

    public static TheoryData<string> Aggregates => new(ReferencingAggregates.Build().Keys);

    [Theory]
    [MemberData(nameof(Aggregates))]
    public void WhateverAReplacementWouldRewriteIsFound(string aggregate)
    {
        var rewrite = Replacements.AsMap();
        var rewritten = 0;

        ReferencingAggregates.Build()[aggregate].Create().MapEntryReferences((path, form, value, maxLength) =>
        {
            var changes = rewrite(path, form, value, maxLength) != value;
            rewritten += changes ? 1 : 0;
            Assert.True(changes == EntryReferenceReading.Find(form, value, Wanted).Any(), $"{path} = {value}");
            return value;
        });

        Assert.NotEqual(0, rewritten);
    }

    [Theory]
    [InlineData("""["dnd-2024:item:old#skill"]""", false)]
    [InlineData("""{"dnd-2024:item:old":1}""", false)]
    [InlineData("""{"text":"See [it](entry:dnd-2024:item:old)"}""", true)]
    public void FindsIdsInNamesAndStringsAndTellsLinksApart(string json, bool isLink) =>
        Assert.Equal(
            [new EntryIdOccurrence(ReferencingAggregates.Old, isLink)],
            EntryReferenceReading.Find(EntryReferenceForm.Json, json, Wanted));

    [Theory]
    [InlineData("""{"a":"dnd-2024:item:old-storm","b":"the dnd-2024:item:old id"}""")]
    [InlineData("""{"dnd-2024:item:other":"dnd-2024:item:older"}""")]
    public void FindsNothingElse(string json) =>
        Assert.Empty(EntryReferenceReading.Find(EntryReferenceForm.Json, json, Wanted));
}
