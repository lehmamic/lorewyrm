using DmTool.Domain.Authorization;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Domain.Articles;

public sealed class Article : Entity<ArticleId>, IReferencesEntries
{
    public const int NameMaxLength = 200;
    public const int SummaryMaxLength = 300;
    public const int RoleMaxLength = NameMaxLength;
    public const int ContentMaxLength = 200_000;
    public const int SourceKeyMaxLength = 300;
    public const int TransitionConditionMaxLength = 300;
    public const int MaxTransitions = 50;
    public const int MaxAssignedNpcs = 200;

    public Article(
        ArticleId id,
        ArticleScope scope,
        string name,
        ArticleCategory category,
        ArticleId? parentId,
        int? order,
        ArticleStatus status,
        string? summary,
        string? content,
        IReadOnlyList<ArticleReference> references,
        IReadOnlyList<SceneTransition> transitions,
        string? sourceKey,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        NpcDetails? npc = null,
        long? version = null,
        IReadOnlyList<string>? aliases = null,
        string? role = null,
        ArticleId? roleSource = null,
        IReadOnlyList<ArticleId>? assignedNpcs = null,
        Instant? playedAt = null,
        NpcVitals? vitals = null)
    {
        Id = id;
        Scope = scope;
        Name = name;
        Category = category;
        ParentId = parentId;
        Order = order;
        Status = status;
        Summary = summary;
        Content = content;
        References = references;
        Transitions = transitions;
        SourceKey = sourceKey;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Npc = npc;
        Version = version;
        Aliases = aliases ?? [];
        Role = role;
        RoleSource = roleSource;
        AssignedNpcs = new GameMasterSecret<IReadOnlyList<ArticleId>>(assignedNpcs ?? []);
        Played = new GameMasterSecret<PlayedMark>(new PlayedMark(playedAt));
        Vitals = vitals is null ? null : new GameMasterSecret<NpcVitals>(vitals);
    }

    public ArticleScope Scope { get; }

    public string Name { get; private set; }

    public IReadOnlyList<string> Aliases { get; private set; }

    public ArticleCategory Category { get; private set; }

    public ArticleId? ParentId { get; private set; }

    public int? Order { get; private set; }

    public ArticleStatus Status { get; private set; }

    public string? Summary { get; private set; }

    public string? Content { get; private set; }

    public string? Role { get; private set; }

    public ArticleId? RoleSource { get; private set; }

    public IReadOnlyList<ArticleReference> References { get; private set; }

    public IReadOnlyList<SceneTransition> Transitions { get; private set; }

    public string? SourceKey { get; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public NpcDetails? Npc { get; private set; }

    public long? Version { get; private set; }

    public GameMasterSecret<IReadOnlyList<ArticleId>> AssignedNpcs { get; private set; }

    public GameMasterSecret<PlayedMark> Played { get; private set; }

    // Null until somebody changes them. A reset keeps them, so that the migration does not copy old values again.
    public GameMasterSecret<NpcVitals>? Vitals { get; private set; }

    public bool IsPublished => Status == ArticleStatus.Published;

    public bool IsNpc => Scope.IsCampaign && Category == ArticleCategory.Person;

    public bool IsDeleted => DeletedAt is not null;

    public bool CanHoldNpcs => IsCampaignStory;

    public bool CanBePlayed => IsCampaignStory;

    private bool IsCampaignStory => Scope.IsCampaign && Category is ArticleCategory.Plot or ArticleCategory.Scene;

    public static Article Create(
        ArticleScope scope,
        string name,
        ArticleCategory category,
        Article? parent,
        string? summary,
        Instant now,
        string? sourceKey = null,
        string? content = null)
    {
        var article = new Article(
            ArticleId.New(),
            scope,
            Text.Required(name, NameMaxLength, "name of an article"),
            RequireCategory(category, scope),
            parentId: null,
            order: null,
            ArticleStatus.Draft,
            Text.Optional(summary, SummaryMaxLength, "short description of an article"),
            Text.Optional(content, ContentMaxLength, "content of an article"),
            references: [],
            transitions: [],
            Text.Optional(sourceKey, SourceKeyMaxLength, "source key of an article"),
            now,
            updatedAt: null,
            deletedAt: null);

        if (parent is not null)
        {
            article.EnsureCanBeChildOf(parent, []);
            article.ParentId = parent.Id;
        }

        return article;
    }

    public void Update(
        string name, ArticleCategory category, ArticleStatus? status, string? summary, string? content, Instant now)
    {
        EnsureNotDeleted();

        Name = Text.Required(name, NameMaxLength, "name of an article");
        Category = RequireCategory(category, Scope);
        Status = status is { } sent && RequireStatus(sent) != ArticleStatus.Published ? sent : Status;
        Summary = Text.Optional(summary, SummaryMaxLength, "short description of an article");
        Content = Text.Optional(content, ContentMaxLength, "content of an article");
        References = [.. References.Where(reference => ArticleReferenceFields.Has(Category, reference.Field))];
        Transitions = Category == ArticleCategory.Scene ? Transitions : [];
        Role = Category == ArticleCategory.Person ? Role : null;
        RoleSource = Category == ArticleCategory.Person ? RoleSource : null;
        AssignedNpcs = CanHoldNpcs ? AssignedNpcs : new([]);
        Played = CanBePlayed ? Played : new(PlayedMark.None);
        Vitals = IsNpc ? Vitals : null;
        UpdatedAt = now;
    }

    public void ChangeAliases(IEnumerable<string?> aliases, Instant now)
    {
        EnsureNotDeleted();

        Aliases = Domain.Aliases.Normalize(aliases, NameMaxLength, "alias of an article");
        UpdatedAt = now;
    }

    public void ChangeRole(string? role, Instant now)
    {
        EnsureNotDeleted();

        if (Category != ArticleCategory.Person)
        {
            throw new DomainException("Only a person has a role.");
        }

        Role = Text.Optional(role, RoleMaxLength, "role of a person");
        RoleSource = null;
        UpdatedAt = now;
    }

    public void TakeRoleFrom(Article title, Instant now)
    {
        EnsureCanReference(title);
        ChangeRole(title.Name, now);
        RoleSource = title.Id;
    }

    public void EnsureIsNpc()
    {
        if (!IsNpc)
        {
            throw new DomainException("Only a person of a campaign has NPC details.");
        }
    }

    public void ChangeNpc(NpcDetails npc, Instant now, bool keepsStatblockSource = false)
    {
        EnsureNotDeleted();
        EnsureIsNpc();

        var before = Npc?.Statblock?.Value;
        var after = npc.Statblock?.Value;
        var isSameSource = keepsStatblockSource || (before is null ? after is null : before.IsSameSource(after));
        if (!isSameSource && Vitals is { } vitals)
        {
            Vitals = new(vitals.Value.WithoutMaximum());
        }

        Npc = npc;
        UpdatedAt = now;
    }

    // Not an edit: UpdatedAt stays.
    public void ChangeVitals(NpcVitals vitals)
    {
        EnsureNotDeleted();
        EnsureIsNpc();

        Vitals = new(vitals);
    }

    public void AssignNpc(Article npc, Instant now)
    {
        EnsureNotDeleted();

        if (!CanHoldNpcs)
        {
            throw new DomainException("Only a plot or a scene of a campaign has NPCs.");
        }

        if (!npc.IsNpc || npc.IsDeleted || npc.Scope != Scope)
        {
            throw new DomainException("The NPC is not available here.");
        }

        if (AssignedNpcs.Value.Contains(npc.Id))
        {
            return;
        }

        if (AssignedNpcs.Value.Count >= MaxAssignedNpcs)
        {
            throw new DomainException($"A plot or a scene has at most {MaxAssignedNpcs} NPCs.");
        }

        AssignedNpcs = new([.. AssignedNpcs.Value, npc.Id]);
        UpdatedAt = now;
    }

    public void UnassignNpc(ArticleId npcId, Instant now)
    {
        EnsureNotDeleted();

        if (AssignedNpcs.Value.Contains(npcId))
        {
            AssignedNpcs = new([.. AssignedNpcs.Value.Where(id => id != npcId)]);
            UpdatedAt = now;
        }
    }

    // Playing is not editing: UpdatedAt stays, and marks of sessions reach deleted scenes too.
    public void MarkPlayed(Instant playedAt)
    {
        if (!CanBePlayed)
        {
            throw new DomainException("Only a plot or a scene of a campaign can be played.");
        }

        if (!Played.Value.IsPlayed)
        {
            Played = new(new PlayedMark(playedAt));
        }
    }

    public void MarkUnplayed() => Played = new(PlayedMark.None);

    public void TakeBackPlayed(Instant playedAt, Instant? otherPlayedAt)
    {
        if (Played.Value.PlayedAt == playedAt)
        {
            Played = new(new PlayedMark(otherPlayedAt));
        }
    }

    public void ChangeStatus(ArticleStatus status, Instant now)
    {
        EnsureNotDeleted();

        Status = RequireStatus(status);
        UpdatedAt = now;
    }

    public void ChangeParent(Article? parent, IReadOnlyCollection<ArticleId> ancestorsOfParent, Instant now)
    {
        EnsureNotDeleted();

        if (parent?.Id == ParentId)
        {
            return;
        }

        if (parent is not null)
        {
            EnsureCanBeChildOf(parent, ancestorsOfParent);
        }

        ParentId = parent?.Id;
        Order = null;
        UpdatedAt = now;
    }

    public void ReplaceReferences(IReadOnlyCollection<(string Field, Article Target)> references, Instant now)
    {
        EnsureNotDeleted();

        var replaced = new List<ArticleReference>();

        foreach (var (field, target) in references)
        {
            if (!ArticleReferenceFields.Has(Category, field))
            {
                throw new DomainException($"An article of category {Category} has no field '{field}'.");
            }

            EnsureCanReference(target);

            if (replaced.Any(reference => reference.Field == field))
            {
                throw new DomainException($"The field '{field}' takes one article.");
            }

            replaced.Add(new ArticleReference(field, target.Id));
        }

        References = replaced;
        UpdatedAt = now;
    }

    public void ReplaceTransitions(
        IReadOnlyCollection<(Article Target, string? Condition)> transitions,
        IReadOnlyCollection<Article> currentTargets,
        Instant now)
    {
        EnsureNotDeleted();

        if (transitions.Count > 0 && Category != ArticleCategory.Scene)
        {
            throw new DomainException("Only a scene leads to other scenes.");
        }

        if (transitions.Count > MaxTransitions)
        {
            throw new DomainException($"A scene must not lead to more than {MaxTransitions} scenes.");
        }

        var replaced = new List<SceneTransition>();

        foreach (var (target, condition) in transitions)
        {
            if (target.Id == Id)
            {
                throw new DomainException("A scene cannot lead to itself.");
            }

            if (!CanLeadTo(target))
            {
                throw new DomainException("The next scene is not available here.");
            }

            if (replaced.Any(transition => transition.Target == target.Id))
            {
                throw new DomainException("A scene leads to another scene only once.");
            }

            replaced.Add(new SceneTransition(
                target.Id, Text.Optional(condition, TransitionConditionMaxLength, "condition of a transition")));
        }

        var hidden = currentTargets.Where(target => !CanLeadTo(target)).Select(target => target.Id).ToHashSet();

        Transitions = [.. replaced, .. Transitions.Where(transition => hidden.Contains(transition.Target))];
        UpdatedAt = now;
    }

    public bool CanLeadTo(Article target) =>
        Category == ArticleCategory.Scene
        && target.Category == ArticleCategory.Scene
        && target.Id != Id
        && !target.IsDeleted
        && target.Scope == Scope;

    public void MoveTo(int order, Instant now)
    {
        EnsureNotDeleted();

        Order = order < 0 ? throw new DomainException("The order of an article must not be negative.") : order;
        UpdatedAt = now;
    }

    public void Delete(Instant now)
    {
        EnsureNotDeleted();

        DeletedAt = now;
        UpdatedAt = now;
    }

    public void Restore(Instant now)
    {
        if (!IsDeleted)
        {
            return;
        }

        DeletedAt = null;
        UpdatedAt = now;
    }

    public void MapEntryReferences(EntryReferenceMap map)
    {
        Summary = map.Markdown("summary", Summary, SummaryMaxLength);
        Content = map.Markdown("content", Content, ContentMaxLength);
        Role = map.Markdown("role", Role, RoleMaxLength);
        Transitions =
        [
            .. Transitions.Select(transition => transition with
            {
                Condition = map.Markdown(
                    $"transitions.{transition.Target.Value:N}", transition.Condition, TransitionConditionMaxLength),
            }),
        ];
        Npc = Npc?.WithEntryReferences(map);
        Vitals = Vitals is { } vitals ? new(vitals.Value.WithEntryReferences(map)) : null;
    }

    public void MarkSaved(long version) => Version = version;

    private static ArticleStatus RequireStatus(ArticleStatus status) =>
        Enum.IsDefined(status) ? status : throw new DomainException("The status of an article is not known.");

    private static ArticleCategory RequireCategory(ArticleCategory category, ArticleScope scope) =>
        ArticleCategories.AllowedIn(category, scope)
            ? category
            : throw new DomainException($"The category {category} is not available here.");

    private void EnsureCanReference(Article target)
    {
        if (target.Id == Id)
        {
            throw new DomainException("An article cannot reference itself.");
        }

        if (target.IsDeleted || !Scope.CanReference(target.Scope))
        {
            throw new DomainException("The referenced article is not available here.");
        }
    }

    private void EnsureCanBeChildOf(Article parent, IReadOnlyCollection<ArticleId> ancestorsOfParent)
    {
        if (parent.Id == Id || ancestorsOfParent.Contains(Id))
        {
            throw new DomainException("An article cannot belong to itself or to one of its own children.");
        }

        if (parent.IsDeleted || parent.Scope != Scope)
        {
            throw new DomainException("An article belongs only to an article of the same world or campaign.");
        }
    }

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The article has been deleted.");
        }
    }
}
