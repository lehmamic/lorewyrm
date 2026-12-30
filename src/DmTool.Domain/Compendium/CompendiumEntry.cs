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
        EntryView[] views =
        [
            .. EffectiveLayers
                .SelectMany(layer => layer.Views)
                .OrderByDescending(view => view.Kind == SourceKind.Book)
                .ThenByDescending(IsSrdOfPlugin)
                .ThenBy(view => view.Layer.FirstImportedAt)
                .ThenBy(view => view.Layer.PackId.Value, StringComparer.Ordinal),
        ];
        Views = views.FirstOrDefault(IsSrdOfPlugin) is { } srd
            ? [.. views.Select(view => view.Kind == SourceKind.Book ? EntryCompleter.Complete(view, srd) : view)]
            : views;
    }

    public RuleSystemId SystemId => Id.SystemId;

    public string Type => Id.Type;

    public IReadOnlyList<EntryLayer> Layers { get; }

    public IReadOnlyList<EntryView> Views { get; }

    public EntryView? SrdOfPlugin => Views.FirstOrDefault(IsSrdOfPlugin);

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
        var ownImage = OpensImage(layer, access) ? layer.Image : null;
        var srdImage = ownImage is null && view.Completion is { HasImage: true } completion ? LayerOf(completion.PackId)!.Image : null;
        return new EntryReading(
            Id,
            layer.PackId,
            view.Source,
            view.Name,
            view.Description,
            layer.OriginalLanguage,
            SourcesFrom(layer),
            view.Tags,
            view.Rules,
            view.Facets,
            ownImage ?? srdImage,
            layer.SchemaVersion)
        {
            Summary = view.Summary,
            Forms = view.Forms,
            Completion = view.Completion?.Shown(withImage: srdImage is not null),
        };
    }

    public bool ShowsImage(ImageId imageId, SourceAccess access) =>
        EffectiveLayers.Any(layer => layer.Image?.ImageId == imageId && OpensImage(layer, access));

    public bool IsShownDifferently(UsedEntry used, SourceAccess access) =>
        FindOpen(access) is { } shown
        && (shown.Layer.PackId == used.PackId
            ? Read(access).Completion?.PackId != used.CompletedBy
            : LayerOf(used.PackId) is { IsRemoved: false } layer
                && layer.Views.Any(view => access.IsUnlocked(SystemId, view.Source, view.Kind)));

    public IReadOnlyList<EntryContradiction> FindContradictions(SourceAccess access, Func<EntryView, string> rulesHashOf) =>
        FindOpen(access) is { Kind: SourceKind.Book } shown
            ? [.. OtherRulesThan(shown, access, rulesHashOf).Select(replaced => new EntryContradiction(shown, replaced))]
            : [];

    public IReadOnlyList<EntryContradiction> FindContradictionsOf(
        ContentPackId packId, SourceAccess access, Func<EntryView, string> rulesHashOf)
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

    public EntryComposition? CompositionOf(ContentPackId packId)
    {
        EntryView[] views = LayerOf(packId) is { IsRemoved: false }
            ? [.. Views.Where(view => view.Layer.PackId == packId)]
            : [];
        if (views.Length == 0)
        {
            return null;
        }

        EntryCompletion[] completions = [.. views.Select(view => view.Completion).OfType<EntryCompletion>()];
        return new EntryComposition(
            views[0],
            completions.Length > 0 ? LayerOf(completions[0].PackId) : null,
            Parts(completions, completion => completion.Overridden),
            Parts(completions, completion => completion.Omitted),
            Parts(
                completions,
                completion => completion.HasImage && views[0].Layer.Image is null
                    ? [.. completion.Parts, EntryPart.Image]
                    : completion.Parts));
    }

    private static string[] Parts(
        IEnumerable<EntryCompletion> completions, Func<EntryCompletion, IReadOnlyList<string>> partsOf) =>
        [.. completions.SelectMany(partsOf).Distinct(StringComparer.Ordinal)];

    private IEnumerable<EntryView> OtherRulesThan(
        EntryView view, SourceAccess access, Func<EntryView, string> rulesHashOf)
    {
        var sources = view.Layer.Views.Select(own => own.Source).ToHashSet(StringComparer.Ordinal);
        return Views
            .Where(other => other.Kind == SourceKind.Book && access.IsUnlocked(SystemId, other.Source, other.Kind))
            .DistinctBy(other => other.Source)
            .Where(other => !sources.Contains(other.Source) && rulesHashOf(other) != rulesHashOf(view));
    }

    private static bool IsSrdOfPlugin(EntryView view) =>
        view.Kind == SourceKind.Srd && view.Layer.Origin == PackOrigin.Plugin;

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
