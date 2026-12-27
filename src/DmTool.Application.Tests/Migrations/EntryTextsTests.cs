using DmTool.Application.Migrations;
using DmTool.Domain.Compendium;
using DmTool.Testing;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Migrations;

public sealed class EntryTextsTests
{
    private const string Id = "dnd-2024:spell:ember-dart";

    [Fact]
    public void HasEveryNameAndDescriptionAlsoOneThatLooksLikeAnIdentifier() =>
        Assert.Equal(
            ["ember", "Glutpfeil", "Old Ember", "Alte Glut", "Book text.", "Buchtext.", "Old text.", "Other text."],
            Texts(Layer(
                name: Text("ember", "Glutpfeil"),
                variants:
                [
                    new EntryVariant("old-book", SourceKind.Book, Text("Old Ember", "Alte Glut"), Text("Old text.")),
                    new EntryVariant("other-book", SourceKind.Book, null, Text("Other text.")),
                ])));

    [Fact]
    public void HasTheSummaries() =>
        Assert.Equal(
            ["Ember", "Book text.", "Buchtext.", "Old text.", "short", "Kurz.", "Old short."],
            Texts(Layer(
                name: Text("Ember"),
                summary: Text("short", "Kurz."),
                variants: [new EntryVariant("old-book", SourceKind.Book, null, Text("Old text."), Text("Old short."))])));

    [Fact]
    public void HasTheWordFormsAndListForms() =>
        Assert.Equal(
            ["Ember", "Book text.", "Buchtext.", "Old text.", "Embers", "glow", "Old Embers"],
            Texts(Layer(
                name: Text("Ember"),
                forms: Forms(["Embers"], ["glow"]),
                variants:
                [
                    new EntryVariant("old-book", SourceKind.Book, null, Text("Old text.")) { Forms = Forms(["Old Embers"], []) },
                ])));

    [Fact]
    public void HasTheStringsOfTagsAndRulesWithoutIdentifiers() =>
        Assert.Equal(
            ["Ember", "Book text.", "Buchtext.", "Fire magic", "60 ft", "Pick a flame", "2d6"],
            Texts(Layer(
                name: Text("Ember"),
                tags: ["Fire magic", "evocation"],
                data: """{"range":"60 ft","level":3,"choices":[{"kind":"pick","label":{"en":"Pick a flame"}}]}""",
                rolls: """[{"id":"fire-damage","stat":"spellAttack","dice":"2d6"}]""")));

    [Fact]
    public void LeavesOutTheLayerOfAPlugin() =>
        Assert.Equal(
            ["Book Ember", "Book text.", "Buchtext."],
            Texts(SrdLayer(name: Text("Open Ember"), tags: ["Fire magic"]), Layer(name: Text("Book Ember"))));

    private static IEnumerable<string> Texts(params EntryLayer[] layers) =>
        EntryTexts.FromContentPacks(Layered(Id, layers));
}
