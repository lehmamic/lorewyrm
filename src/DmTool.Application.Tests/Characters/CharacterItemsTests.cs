using System.Text.Json.Nodes;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterItems;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Testing;
using static DmTool.Application.Tests.Characters.CharacterPlayToolsFixture;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterItemsTests
{
    private readonly CharacterPlayToolsFixture _fixture = new();

    [Fact]
    public async Task TheSheetShowsTheStartingEquipmentAndTheValues()
    {
        var play = await _fixture.GetAsync(_fixture.Finished());

        var item = Assert.Single(play.Items);
        Assert.Equal(("apron", "Apron", true, "body"), (item.Id, item.Name, item.IsEquipped, item.Slot));
        Assert.Equal(("hits", "Hits", 12, 12), Assert.Single(play.Resources) is var hits
            ? (hits.Key, hits.Label, hits.Max, hits.Remaining)
            : default);
        Assert.Equal(["coins", "hits.temp", "spark", "xp"], play.Values.Select(value => value.Key).Order());
        Assert.Equal(("guard", "Guard", 11), Assert.Single(play.Calculated) is var guard
            ? (guard.Key, guard.Label, guard.Value)
            : default);
        Assert.Equal("diary", Assert.Single(play.NoteGroups).Id);
        Assert.False(play.IsEquipmentLocked);
    }

    [Fact]
    public async Task TheFirstChangeKeepsTheStartingEquipmentWithoutItsSlot()
    {
        var character = _fixture.Finished();

        var changed = await _fixture.ItemsAsync(character, add: new CharacterItemAddition(Name: "Old map"));

        Assert.Equal("own-1", Assert.Single(changed.Changed).Id);
        var inventory = InventoryOf(character);
        Assert.Equal(["apron", "own-1"], inventory.Select(item => item.Key));
        Assert.Null(inventory["apron"]!["slot"]);
    }

    [Fact]
    public async Task EquippingTakesOffWhatIsInTheSameSlotAndReportsTheNewValues()
    {
        var character = _fixture.Finished();

        var changed = await _fixture.ItemsAsync(character, add: new CharacterItemAddition(Coat, IsEquipped: true));

        Assert.Equal(
            [("apron", false), ("gear-coat-1", true)],
            changed.Changed.Select(item => (item.Id, item.IsEquipped == true)).Order());
        var guard = Assert.Single(changed.Calculated);
        Assert.Equal(("guard", "Guard", 11, 13), (guard.Key, guard.Label, guard.Before, guard.After));
    }

    [Fact]
    public async Task AnEquippedWeaponAddsItsAttackAndTakingItOffRemovesIt()
    {
        var character = _fixture.Finished();

        var added = await _fixture.ItemsAsync(character, add: new CharacterItemAddition(Shears, IsEquipped: true));
        var removed = await _fixture.ItemsAsync(
            character, change: new CharacterItemEdit("gear-shears-1", IsEquipped: false));

        Assert.Equal("1d20+2; 1d4 cut", Assert.Single(added.AttacksAdded).Text);
        Assert.Equal("snip", Assert.Single(removed.AttacksRemoved).Id);
    }

    [Fact]
    public async Task OnlyTheNamedItemIsRemoved()
    {
        var character = _fixture.Finished();
        await _fixture.ItemsAsync(character, add: new CharacterItemAddition(Coat, Quantity: 2));

        var removed = await _fixture.ItemsAsync(character, remove: "apron");

        Assert.Equal("apron", Assert.Single(removed.Removed).Id);
        Assert.Equal(["gear-coat-1"], InventoryOf(character).Select(item => item.Key));
    }

    [Fact]
    public async Task WithoutACalculationTheStartingEquipmentIsNotOverwritten()
    {
        var character = _fixture.Finished(isCalculated: false);

        await Assert.ThrowsAsync<InvalidInputException>(
            () => _fixture.ItemsAsync(character, add: new CharacterItemAddition(Name: "Old map")));

        Assert.Null(character.Play);
    }

    [Theory]
    [InlineData(Crate, null, 1, "does not offer the entry")]
    [InlineData("orchard-game:gear:ghost", null, 1, "does not offer the entry")]
    [InlineData(Coat, "Coat", 1, "either the id of an entry or a name")]
    [InlineData(Coat, null, 0, "A quantity is from 1")]
    [InlineData(Coat, null, 1_000_001, "A quantity is from 1")]
    public async Task AnItemThatCannotBeAddedIsRefused(string? entry, string? name, int quantity, string reason)
    {
        var character = _fixture.Finished();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(
            () => _fixture.ItemsAsync(character, add: new CharacterItemAddition(entry, name, quantity)));

        Assert.Contains(reason, refused.Message, StringComparison.Ordinal);
        Assert.Null(character.Play);
    }

    [Fact]
    public async Task AnEntryOfAClosedBookIsNotAdded()
    {
        var character = _fixture.Finished();

        await Assert.ThrowsAsync<CharacterOptionLockedException>(
            () => _fixture.ItemsAsync(character, add: new CharacterItemAddition(Ledger)));
    }

    [Fact]
    public async Task AnItemWithoutAPlaceCannotBeEquipped()
    {
        var character = _fixture.Finished();

        var refused = await Assert.ThrowsAsync<InvalidInputException>(() => _fixture.ItemsAsync(
            character, add: new CharacterItemAddition(Name: "Pebble", IsEquipped: true)));

        Assert.Contains("cannot be equipped", refused.Message, StringComparison.Ordinal);
        Assert.Null(character.Play);
    }

    [Fact]
    public async Task AFrozenCharacterChangesNoEquipment()
    {
        var character = _fixture.Finished();
        await _fixture.ItemsAsync(character, add: new CharacterItemAddition(Coat));
        character.HoldMigration(new MigrationHold(PluginVersion.From("1.0.0"), MigrationHoldReason.Failed, WorldFactory.CreatedAt));

        await Assert.ThrowsAsync<InvalidInputException>(() => _fixture.ItemsAsync(
            character, change: new CharacterItemEdit("gear-coat-1", IsEquipped: true)));
    }

    [Fact]
    public async Task AStrangerIsRefused()
    {
        var character = _fixture.Finished();
        _fixture.Context.SignedIn = Domain.Users.UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => _fixture.GetAsync(character));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => _fixture.ItemsAsync(character, remove: "apron"));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => _fixture.ValuesAsync(character, command => command));
    }

    private static JsonObject InventoryOf(Character character) =>
        JsonNode.Parse(character.Play!)!["inventory"]!.AsObject();
}
