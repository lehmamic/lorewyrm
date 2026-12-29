using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed class CompendiumEntry : Entity<CompendiumEntryId>
{
    public const int CurrentSchemaVersion = 1;

    public CompendiumEntry(CompendiumEntryId id, IReadOnlyList<EntryLayer> layers)
    {
        if (layers.Count == 0)
        {
            throw new DomainException($"The compendium entry {id} needs a layer.");
        }

        if (layers.Any(layer => layer.Sources.Count == 0))
        {
            throw new DomainException($"The compendium entry {id} needs a source.");
        }

        if (layers.DistinctBy(layer => layer.PackId).Count() != layers.Count)
        {
            throw new DomainException($"The compendium entry {id} has two layers of the same content pack.");
        }

        Id = id;
        Layers = layers;
        Views =
        [
            .. EffectiveLayers
                .SelectMany(layer => layer.Views)
                .OrderByDescending(view => view.Kind == SourceKind.Book)
                .ThenByDescending(view => view.Kind == SourceKind.Srd && view.Layer.Origin == PackOrigin.Plugin)
                .ThenBy(view => view.Layer.FirstImportedAt)
                .ThenBy(view => view.Layer.PackId.Value, StringComparer.Ordinal),
        ];
    }

    public RuleSystemId SystemId => Id.SystemId;

    public string Type => Id.Type;

    public IReadOnlyList<EntryLayer> Layers { get; }

    public IReadOnlyList<EntryView> Views { get; }

    public EntryLayer MainLayer => Views[0].Layer;

    public IReadOnlyList<EntrySource> Sources => SourcesFrom(MainLayer);

    public bool IsRemoved => Layers.All(layer => layer.IsRemoved);

    public IEnumerable<ReplacementClaim> ReplacementClaims =>
        Layers.SelectMany(layer => layer.Replaces.Select(replaced => new ReplacementClaim(Id, replaced, !layer.IsRemoved)));

    public Instant? RemovedAt => IsRemoved ? Layers.Max(layer => layer.RemovedAt ?? layer.RetiredAt) : null;

    private IEnumerable<EntryLayer> EffectiveLayers => IsRemoved ? Layers : Layers.Where(layer => !layer.IsRemoved);

    public EntryLayer? LayerOf(ContentPackId packId) => Layers.FirstOrDefault(layer => layer.PackId == packId);

    public CompendiumEntry WithLayer(EntryLayer layer) =>
        new(Id, [.. Layers.Where(existing => existing.PackId != layer.PackId), layer]);

    public CompendiumEntry? WithoutLayers(IReadOnlySet<ContentPackId> packIds)
    {
        EntryLayer[] remaining = [.. Layers.Where(layer => !packIds.Contains(layer.PackId))];
        return remaining.Length == 0 ? null : new CompendiumEntry(Id, remaining);
    }

    public CompendiumEntry WithRetired(ContentPackId packId, Instant? retiredAt) =>
        LayerOf(packId) is { } layer
            ? WithLayer(layer with { RetiredAt = retiredAt is null ? null : layer.RetiredAt ?? retiredAt })
            : this;

    public bool DependsOn(ContentPackId packId) =>
        LayerOf(packId) is not null && Layers.All(layer => layer.PackId == packId || layer.IsRemoved);

    public bool IsLocked(SourceAccess access) => FindOpen(access) is null;

    public EntryReading Read(SourceAccess access)
    {
        if (FindOpen(access) is not { } view)
        {
            return new EntryReading(
                Id,
                MainLayer.PackId,
                TextSource: null,
                MainLayer.Name,
                Description: null,
                MainLayer.OriginalLanguage,
                Sources,
                Tags: [],
                EntryRules.None,
                Facets: [],
                Image: null,
                MainLayer.SchemaVersion);
        }

        var layer = view.Layer;
        return new EntryReading(
            Id,
            layer.PackId,
            view.Source,
            view.Name,
            view.Description,
            layer.OriginalLanguage,
            SourcesFrom(layer),
            layer.Tags,
            layer.Rules,
            layer.Facets,
            OpensImage(layer, access) ? layer.Image : null,
            layer.SchemaVersion)
        {
            Summary = view.Summary,
            Forms = view.Forms,
        };
    }

    public bool ShowsImage(ImageId imageId, SourceAccess access) =>
        EffectiveLayers.Any(layer => layer.Image?.ImageId == imageId && OpensImage(layer, access));

    public bool IsShownDifferently(ContentPackId usedPack, SourceAccess access) =>
        FindOpen(access) is { } shown
        && shown.Layer.PackId != usedPack
        && LayerOf(usedPack) is { IsRemoved: false } used
        && used.Views.Any(view => access.IsUnlocked(SystemId, view.Source, view.Kind));

    public IReadOnlyList<EntryContradiction> FindContradictions(SourceAccess access, Func<EntryLayer, string> rulesHashOf) =>
        FindOpen(access) is { Kind: SourceKind.Book } shown
            ? [.. OtherRulesThan(shown, access, rulesHashOf).Select(replaced => new EntryContradiction(shown, replaced))]
            : [];

    public IReadOnlyList<EntryContradiction> FindContradictionsOf(
        ContentPackId packId, SourceAccess access, Func<EntryLayer, string> rulesHashOf)
    {
        var own = access.Choose(SystemId, Views.Where(view => view.Layer.PackId == packId), view => (view.Source, view.Kind));
        return own is { Kind: SourceKind.Book }
            ?
            [
                .. OtherRulesThan(own, access, rulesHashOf).Select(other =>
                    access.Choose(SystemId, Views.Where(view => view == own || view == other), view => (view.Source, view.Kind)) == own
                        ? new EntryContradiction(own, other)
                        : new EntryContradiction(other, own)),
            ]
            : [];
    }

    private IEnumerable<EntryView> OtherRulesThan(
        EntryView view, SourceAccess access, Func<EntryLayer, string> rulesHashOf)
    {
        var sources = view.Layer.Views.Select(own => own.Source).ToHashSet(StringComparer.Ordinal);
        return Views
            .Where(other => other.Kind == SourceKind.Book && access.IsUnlocked(SystemId, other.Source, other.Kind))
            .DistinctBy(other => other.Source)
            .Where(other => !sources.Contains(other.Source) && rulesHashOf(other.Layer) != rulesHashOf(view.Layer));
    }

    private EntryView? FindOpen(SourceAccess access) =>
        access.Choose(SystemId, Views, view => (view.Source, view.Kind));

    private bool OpensImage(EntryLayer layer, SourceAccess access) =>
        access.IsUnlocked(SystemId, layer.PrimarySource.Source, layer.PrimarySource.Kind);

    private IReadOnlyList<EntrySource> SourcesFrom(EntryLayer first)
    {
        var known = first.Sources.Select(source => source.Source).ToHashSet(StringComparer.Ordinal);
        return
        [
            .. first.Sources,
            .. Views.Select(view => view.Layer)
                .Distinct()
                .SelectMany(layer => layer.Sources)
                .Where(source => known.Add(source.Source)),
        ];
    }
}
