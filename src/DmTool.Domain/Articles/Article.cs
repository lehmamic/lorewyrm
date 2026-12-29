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
        IReadOnlyList<ArticleText> texts,
        ArticleCategory category,
        ArticleId? parentId,
        int? order,
        ArticleStatus status,
        IReadOnlyList<ArticleReference> references,
        IReadOnlyList<SceneTransition> transitions,
        string? sourceKey,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        NpcDetails? npc = null,
        long? version = null,
        IReadOnlyList<ArticleId>? assignedNpcs = null,
        Instant? playedAt = null,
        NpcVitals? vitals = null)
    {
        Id = id;
        Scope = scope;
        Texts = texts.Count > 0 ? texts : throw new ArgumentException("An article has a text.", nameof(texts));
        Category = category;
        ParentId = parentId;
        Order = order;
        Status = status;
        References = references;
        Transitions = transitions;
        SourceKey = sourceKey;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Npc = npc;
        Version = version;
        AssignedNpcs = new GameMasterSecret<IReadOnlyList<ArticleId>>(assignedNpcs ?? []);
        Played = new GameMasterSecret<PlayedMark>(new PlayedMark(playedAt));
        Vitals = vitals is null ? null : new GameMasterSecret<NpcVitals>(vitals);
    }

    public ArticleScope Scope { get; }

    public IReadOnlyList<ArticleText> Texts { get; private set; }

    public ArticleCategory Category { get; private set; }

    public ArticleId? ParentId { get; private set; }

    public int? Order { get; private set; }

    public ArticleStatus Status { get; private set; }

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

    public ArticleText? TextIn(ContentLanguage language) => Texts.FirstOrDefault(text => text.Language == language);

    // The one rule of what a reader sees: their language, else English, else what there is.
    public ArticleText TextFor(ContentLanguage reader) =>
        TextIn(reader)
        ?? TextIn(ContentLanguage.Fallback)
        ?? Texts.MinBy(text => text.Language.Value, StringComparer.Ordinal)!;

    // A stored copy of the name in any language follows the reader, one that somebody changed stays.
    public string ShownName(string stored, ContentLanguage reader) =>
        Texts.Any(text => text.Name == stored) ? TextFor(reader).Name : stored;

    public static Article Create(
        ContentLanguage language,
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
            [ArticleText.New(language.EnsureSupported(), name, summary, content)],
            RequireCategory(category, scope),
            parentId: null,
            order: null,
            ArticleStatus.Draft,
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
        ContentLanguage language,
        string name,
        ArticleCategory category,
        ArticleStatus? status,
        string? summary,
        string? content,
        Instant now)
    {
        EnsureNotDeleted();

        var text = TextIn(language.EnsureSupported()) is { } former
            ? former.Write(name, summary, content)
            : ArticleText.New(language, name, summary, content);
        Category = RequireCategory(category, Scope);
        Put(text);
        Status = status is { } sent && RequireStatus(sent) != ArticleStatus.Published ? sent : Status;
        References = [.. References.Where(reference => ArticleReferenceFields.Has(Category, reference.Field))];
        Transitions = Category == ArticleCategory.Scene ? Transitions : [];
        Texts = Category == ArticleCategory.Person
            ? Texts
            : [.. Texts.Select(written => written with { Role = null, RoleSource = null })];
        AssignedNpcs = CanHoldNpcs ? AssignedNpcs : new([]);
        Played = CanBePlayed ? Played : new(PlayedMark.None);
        Vitals = IsNpc ? Vitals : null;
        UpdatedAt = now;
    }

    public void ChangeAliases(ContentLanguage language, IEnumerable<string?> aliases, Instant now)
    {
        EnsureNotDeleted();

        Put(RequireText(language).WithAliases(aliases));
        UpdatedAt = now;
    }

    public void ChangeRole(ContentLanguage language, string? role, Instant now) => ChangeRole(language, role, source: null, now);

    public void TakeRoleFrom(ContentLanguage language, Article title, Instant now)
    {
        EnsureCanReference(title);
        ChangeRole(language, title.TextFor(language).Name, title.Id, now);
    }

    public void ChangeNpcTexts(ContentLanguage language, NpcTexts npc, Instant now)
    {
        EnsureNotDeleted();
        EnsureIsNpc();

        Put(RequireText(language) with { Npc = npc });
        UpdatedAt = now;
    }

    public void ReplaceOtherTexts(
        ContentLanguage kept, IReadOnlyCollection<ArticleTextDraft> others, Instant now, bool sawNpcTexts = true)
    {
        EnsureNotDeleted();

        var languages = new HashSet<ContentLanguage>();
        foreach (var draft in others)
        {
            if (draft.Language.EnsureSupported() == kept)
            {
                throw new DomainException(
                    $"The text in '{kept.Value}' is written by the fields of the article. Leave it out of the other texts.");
            }

            if (!languages.Add(draft.Language))
            {
                throw new DomainException($"There is more than one text in '{draft.Language.Value}'.");
            }
        }

        var text = RequireText(kept);
        // Nobody can send a language this server cannot write, so it is not for this to remove.
        var unwritable = Texts.Where(written => !ContentLanguage.Supported.Contains(written.Language)).ToList();
        Texts = [sawNpcTexts && IsNpc ? text : text with { Npc = HiddenNpcTexts(text, languages) }, .. others.Select(Written), .. unwritable];
        UpdatedAt = now;
    }

    public void AssignLanguage(ContentLanguage from, ContentLanguage to, Instant now)
    {
        EnsureNotDeleted();
        to.EnsureSupported();

        var text = TextIn(from) ?? throw new DomainException($"The article has no text in '{from.Value}'.");
        if (TextIn(to) is not null)
        {
            throw new DomainException($"The article already has a text in '{to.Value}'.");
        }

        Texts = [.. Texts.Select(written => written.Language == from ? text with { Language = to } : written)];
        UpdatedAt = now;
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
        Texts = [.. Texts.Select(text => text.WithEntryReferences(map))];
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

    private void ChangeRole(ContentLanguage language, string? role, ArticleId? source, Instant now)
    {
        EnsureNotDeleted();

        if (Category != ArticleCategory.Person)
        {
            throw new DomainException("Only a person has a role.");
        }

        var changed = RequireText(language).WithRole(role, source);
        Put(changed with { RoleSource = source ?? SourceOfRole(changed.Role, language) });
        UpdatedAt = now;
    }

    // A role that moves or is copied to another language stays hidden with the title it came from.
    private ArticleId? SourceOfRole(string? role, ContentLanguage writing) =>
        role is null ? null : Texts.FirstOrDefault(text => text.Language != writing && text.Role == role)?.RoleSource;

    // The writer did not see the NPC texts of a former person, so they stay when their language goes.
    private NpcTexts HiddenNpcTexts(ArticleText kept, HashSet<ContentLanguage> others) =>
        kept.Npc != NpcTexts.Empty
            ? kept.Npc
            : Texts.FirstOrDefault(text => !others.Contains(text.Language) && text.Npc != NpcTexts.Empty)?.Npc ?? kept.Npc;

    private ArticleText RequireText(ContentLanguage language) =>
        TextIn(language.EnsureSupported())
        ?? throw new DomainException(
            $"The article has no text in '{language.Value}' yet. Write its name in that language first.");

    private void Put(ArticleText text) =>
        Texts = TextIn(text.Language) is null
            ? [.. Texts, text]
            : [.. Texts.Select(written => written.Language == text.Language ? text : written)];

    private ArticleText Written(ArticleTextDraft draft)
    {
        var former = TextIn(draft.Language);
        var text = former?.Write(draft.Name, draft.Summary, draft.Content)
                   ?? ArticleText.New(draft.Language, draft.Name, draft.Summary, draft.Content);

        if (draft.Aliases is { } aliases)
        {
            text = text.WithAliases(aliases);
        }

        // An unchanged role keeps its source, so that a role taken from a hidden title stays hidden.
        if (draft.Role is { } role && role.Trim() != (text.Role ?? string.Empty))
        {
            if (Category != ArticleCategory.Person && role.Trim().Length > 0)
            {
                throw new DomainException("Only a person has a role.");
            }

            text = text.WithRole(role, SourceOfRole(role.Trim(), draft.Language));
        }

        if (draft.Npc is { } npc && (IsNpc || npc != NpcTexts.Empty))
        {
            EnsureIsNpc();
            text = text with { Npc = npc };
        }

        return text;
    }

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
