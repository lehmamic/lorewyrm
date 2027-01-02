using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Appearances;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Campaigns;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.AddCharacterAddition;
using DmTool.Application.Characters.Secrets;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Queries.GetCompendiumFilters;
using DmTool.Application.Encounters;
using DmTool.Application.Images;
using DmTool.Application.Invitations;
using DmTool.Application.Mail;
using DmTool.Application.Migrations;
using DmTool.Application.Notifications;
using DmTool.Application.Packages;
using DmTool.Application.RulePlugins;
using DmTool.Application.RuleSystems;
using DmTool.Application.Sessions;
using DmTool.Application.Statblocks;
using DmTool.Application.Worlds;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Invitations;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;

namespace DmTool.Application.Tests;

internal sealed class HandlerContext
{
    private readonly List<User> _people = [];
    private readonly List<Campaign> _campaigns = [];

    public HandlerContext()
    {
        MigrationRunRepository = new InMemoryMigrationRunRepository(Clock);
        SessionMails = new InMemorySessionMailQueue(Clock);
        BookContent = new InMemoryBookContentRepository(ContentPacks);
        CurrentUser.IsAuthenticated.Returns(true);
        CurrentUser.Id.Returns(_ => SignedIn);
        Policy = new AuthorizationPolicy(CurrentUser);
        EngineSourceAccess = SourceAccess;
        UploadedImages = new UploadedImages(Images, CurrentUser);
        CoverImages = new CoverImages(UploadedImages);
        Drafts = new WorldDrafts(Worlds, RuleSystems, CoverImages, CurrentUser, Clock);
        Scopes = new ArticleScopes(Worlds, Campaigns);
        CharacterAccess = new CharacterAccess(Campaigns, CurrentUser);
        CharacterRules = new CharacterRules(RulePluginSelection);
        CharacterResponses = new CharacterResponses(Campaigns, Users, Articles, RuleSystems, CharacterAccess, Policy, CharacterRules);
        Campaigns.FindByIdsAsync(Arg.Any<IReadOnlyCollection<CampaignId>>(), Arg.Any<CancellationToken>())
            .Returns(call => [.. _campaigns.Where(campaign => call.Arg<IReadOnlyCollection<CampaignId>>().Contains(campaign.Id))]);
        Campaigns.ListIdsByRuleSystemAsync(RuleSystemCatalog.DnD2024, 1, CancellationToken.None)
            .ReturnsForAnyArgs(call =>
            [
                .. _campaigns
                    .Where(campaign => !campaign.IsDeleted
                                       && campaign.RuleSystemId == call.Arg<RuleSystemId>()
                                       && (call.ArgAt<int?>(1) is not { } major || campaign.RuleSystemMajor == major))
                    .Select(campaign => campaign.Id),
            ]);
        Campaigns.ListByWorldAsync(WorldId.New(), CancellationToken.None).ReturnsForAnyArgs([]);
        Campaigns.ListRuleSystemsWithDeletedAsync(CancellationToken.None).ReturnsForAnyArgs(_ =>
        [
            .. _campaigns.Select(campaign => new CampaignRuleSystem(
                campaign.Id, campaign.RuleSystemId, campaign.RuleSystemMajor, campaign.IsDeleted)),
        ]);
        KnownPeople = new KnownPeople(Campaigns, Worlds, Users, Policy, CurrentUser);
        Invitees = new Invitees(Users, KnownPeople);
        InvitationMailer = new InvitationMailer(
            Outbox, Users, Address, NullLogger<InvitationMailer>.Instance);
        Outbox.EnqueueAsync(Arg.Do<MailMessage>(Mails.Add), Arg.Any<CancellationToken>());
        Users.FindByIdAsync(SignedIn, CancellationToken.None)
            .ReturnsForAnyArgs(call => _people.Find(user => user.Id == call.Arg<UserId>()));
        Invitations = new InvitationAccess(Campaigns, Worlds, Users, CurrentUser);
        Users.FindByIdsAsync(Arg.Any<IReadOnlyCollection<UserId>>(), Arg.Any<CancellationToken>())
            .Returns(call => [.. _people.Where(user => call.Arg<IReadOnlyCollection<UserId>>().Contains(user.Id))]);
        Users.SearchAsync(null, null, 0, int.MaxValue, CancellationToken.None)
            .ReturnsForAnyArgs(_ => new UserPage([.. _people], _people.Count));
    }

    public UserId SignedIn { get; set; } = UserId.New();

    public ICurrentUser CurrentUser { get; } = Substitute.For<ICurrentUser>();

    public IWorldRepository Worlds { get; } = Substitute.For<IWorldRepository>();

    public ICampaignRepository Campaigns { get; } = Substitute.For<ICampaignRepository>();

    public IUserRepository Users { get; } = Substitute.For<IUserRepository>();

    public InMemoryRulePluginRepository RulePlugins { get; } = new();

    public PluginUpdatePolicy Updates { get; set; } = new(PreferPrereleases: false);

    public RulePluginSelection RulePluginSelection => new(RulePlugins, Updates);

    public RuleSystemDirectory RuleSystems => new(RulePlugins, Updates);

    public WorldResponses WorldResponses => new(RuleSystems, Policy);

    public CampaignResponses CampaignResponses => new(Worlds, RuleSystems, Policy);

    public InMemoryArticleRepository Articles { get; } = new();

    public IUserPreferencesRepository Preferences { get; } = Substitute.For<IUserPreferencesRepository>();

    // One per use case, as in a request.
    public ReaderLanguage Readers => new(Preferences, CurrentUser);

    public ArticleResponses ArticleResponses => new(Articles, Scopes, Policy, Readers);

    public InMemoryCharacterRepository Characters { get; } = new();

    public InMemoryStatblockRepository Statblocks { get; } = new();

    public InMemorySessionRepository Sessions { get; } = new();

    public InMemoryCompendiumRepository Compendium { get; } = new();

    public InMemoryContentPackRepository ContentPacks { get; } = new();

    public InMemoryBookContentRepository BookContent { get; }

    public MailSender MailSender { get; } = new("Lorewyrm", "noreply@lorewyrm.example");

    public PublicAddress Address { get; } = new("https://lorewyrm.example");

    public ContentPackImporter ContentPackImporter => new(Compendium, BookContent, ContentPacks, Images, RuleSystems, RulePluginSelection, Address, Clock);

    public ContentPackWriteLock WriteLock { get; } = new();

    public ContentPackRetirements ContentPackRetirements =>
        new(Compendium, BookContent, ContentPacks, RuleSystems, RulePluginSelection, WriteLock, ContentPackImporter, MigrationRuns, Clock);

    public PluginCompendium PluginCompendium => new(ContentPackImporter, ContentPacks, Clock);

    public InMemoryPublishedStudioRepository PublishedStudios { get; } = new();

    public RecordingLogger<SupersededRulePlugins> RemovalLog { get; } = new();

    public SupersededRulePlugins SupersededRulePlugins =>
        new(RulePlugins, PublishedStudios, MigrationRuns, Updates, Clock, RemovalLog);

    public async Task FinishMigrationsAsync()
    {
        MigrationRunRepository.FinishAll();
        await SupersededRulePlugins.RemoveAsync(CancellationToken.None);
    }

    public RulePluginInstaller RulePluginInstaller =>
        new(RulePlugins, MigrationRuns, FacetRefresh, SupersededRulePlugins, Clock);

    public FacetRefresh FacetRefresh => new(Compendium, CompendiumEntryLookup, ContentPacks, RulePluginSelection, NullLogger<FacetRefresh>.Instance);

    public FacetCatalog FacetCatalog => new(ContentPacks, RulePluginSelection);

    public RarityCatalog RarityCatalog => new(RulePluginSelection, Campaigns);

    public EntryListOrderCatalog EntryListOrderCatalog => new(RulePluginSelection, Campaigns);

    public GetCompendiumFiltersQueryHandler FiltersHandler =>
        new(Compendium, SourceAccess, FacetCatalog, CompendiumEntryLookup, Campaigns, RulePluginSelection);

    public FixedSourceAccess SourceAccess { get; } = new();

    public ICompendiumSourceAccess EngineSourceAccess { get; set; }

    public CompendiumSourceAccess RealSourceAccess =>
        new(Campaigns, BookUnlocks, BookLicenses, new BookCatalog(ContentPacks), Policy, CurrentUser);

    public InMemoryBookLicenseRepository BookLicenses { get; } = new();

    public InMemoryBookUnlockRepository BookUnlocks { get; } = new();

    public IImageStore Images { get; } = Substitute.For<IImageStore>();

    public InMemoryEntryReplacementRepository EntryReplacements => Compendium.Replacements;

    public InMemoryCleanupJournal CleanupJournal { get; } = new();

    public CompendiumUsage CompendiumUsage => CompendiumUsageOf(ReferencingDocuments);

    public CompendiumUsage CompendiumUsageOf(IEnumerable<IReferencingDocuments> documents) =>
        new(
            Compendium, BookContent, ContentPacks, RulePlugins, CompendiumEntryLookup,
            new EntryReferenceScanner(documents, MigrationRunRepository), SourceAccess);

    public MutableClock Clock { get; } = new(WorldFactory.CreatedAt);

    public IAuthorizationPolicy Policy { get; }

    public UploadedImages UploadedImages { get; }

    public CoverImages CoverImages { get; }

    public WorldDrafts Drafts { get; }

    public ArticleScopes Scopes { get; }

    public ArticleDetails ArticleDetails => ArticleDetailsWith(Substitute.For<IRuleEngine>());

    public ArticleDetails ArticleDetailsWith(IRuleEngine engine) =>
        new(Articles, Scopes, NpcReferencesWith(engine), Policy);

    public NpcReferences NpcReferences => NpcReferencesWith(Substitute.For<IRuleEngine>());

    public NpcReferences NpcReferencesWith(IRuleEngine engine) =>
        new(
            Statblocks,
            new StatblockRules(RulePluginSelection, CharacterRuleEngine(engine)),
            StatblockResolver(engine),
            Characters,
            LootReferences,
            EntryReplacementCatalog);

    public NpcFightMaximums NpcFightMaximums => NpcFightMaximumsWith(Sessions, Substitute.For<IRuleEngine>());

    public NpcFightMaximums NpcFightMaximumsWith(ISessionRepository sessions, IRuleEngine engine) =>
        new(sessions, SessionEditor(sessions), ContenderLoader(engine), Policy, NullLogger<NpcFightMaximums>.Instance);

    public SessionResponses SessionResponses => new(Users, Articles, Worlds, OpponentNames, Readers, CurrentUser, Policy);

    public InMemoryNotificationRepository Notifications { get; } = new();

    public InMemorySessionMailQueue SessionMails { get; }

    public NotificationResponses NotificationResponses => NotificationResponsesWith(Sessions);

    public RetractedNotifications RetractedNotifications => RetractedNotificationsWith(Sessions);

    public RecordingLogger<SessionNotifier> NotifierLog { get; } = new();

    public SessionNotifier SessionNotifier =>
        new(
            Notifications,
            SessionMails,
            new SessionMailOptions(SessionMailOptions.DefaultQuietPeriod),
            CurrentUser,
            Clock,
            NotifierLog);

    public NotificationResponses NotificationResponsesWith(ISessionRepository sessions) =>
        new(
            Notifications, Campaigns, sessions, Characters, CharacterSecrets, RetractedNotificationsWith(sessions), Users,
            CurrentUser, Policy);

    public RetractedNotifications RetractedNotificationsWith(ISessionRepository sessions) =>
        new(Notifications, sessions, new SessionMailOptions(SessionMailOptions.DefaultQuietPeriod), CurrentUser);

    public SessionEditor SessionEditor(ISessionRepository sessions) =>
        new(
            sessions,
            new SessionAccess(Campaigns),
            SessionResponses,
            SessionNotifier,
            new PlayedScenes(Articles, sessions),
            CurrentUser,
            Clock);

    public HazardContenderLoader HazardContenderLoader(IRuleEngine engine) =>
        new(
            RulePluginSelection,
            CharacterRuleEngine(engine),
            OpponentLoader(engine),
            EntryReplacementCatalog,
            NullLogger<HazardContenderLoader>.Instance);

    public ContenderLoader ContenderLoader(IRuleEngine engine) =>
        new(
            Characters,
            RulePluginSelection,
            new CombatantSourceLoader(Articles, OpponentLoader(engine)),
            new StatblockRules(RulePluginSelection, CharacterRuleEngine(engine)),
            EntryReplacementCatalog,
            NullLogger<ContenderLoader>.Instance);

    public EntryReplacementCatalog EntryReplacementCatalog => new(Compendium, RulePlugins);

    public CompendiumEntryLookup CompendiumEntryLookup => new(Compendium, EntryReplacementCatalog);

    public OpponentNames OpponentNames => new(CompendiumEntryLookup, SourceAccess, Articles, Readers);

    public UsableEntries UsableEntries => new(CompendiumEntryLookup, SourceAccess);

    public LootReferences LootReferences => new(UsableEntries, EntryReplacementCatalog);

    public CharacterAccess CharacterAccess { get; }

    public InMemoryCharacterSecretRepository Secrets { get; } = new();

    public RecordingLogger<CharacterSecretNotifier> SecretNotifierLog { get; } = new();

    public CharacterSecrets CharacterSecrets =>
        new(
            Secrets,
            Characters,
            CharacterAccess,
            new CharacterSecretNotifier(Notifications, CurrentUser, Clock, SecretNotifierLog),
            CurrentUser,
            Clock);

    public CharacterRules CharacterRules { get; }

    public CharacterResponses CharacterResponses { get; }

    public CharacterOptions CharacterOptions =>
        new(CompendiumEntryLookup, EntryReplacementCatalog, EngineSourceAccess, CharacterAccess, Compendium, Policy);

    public CharacterRuleEngine CharacterRuleEngine(IRuleEngine engine) => new(engine, CompendiumEntryLookup, EngineSourceAccess, new ValueNameCatalog(ContentPacks));

    public CharacterCalculator CharacterCalculator(IRuleEngine engine) =>
        new(CharacterRuleEngine(engine), ContentPacks, Clock, NullLogger<CharacterCalculator>.Instance);

    public InMemoryMigrationRunRepository MigrationRunRepository { get; }

    public IReadOnlyList<IReferencingDocuments> ReferencingDocuments =>
    [
        new InMemoryReferencingDocuments<Character>(
            MigrationSubjectKind.Character, () => Characters.All, character => character.Id.Value, Characters.UpdateAsync),
        new InMemoryReferencingDocuments<Statblock>(
            MigrationSubjectKind.Statblock, () => Statblocks.All, statblock => statblock.Id.Value, Statblocks.UpdateAsync),
        new InMemoryReferencingDocuments<Article>(
            MigrationSubjectKind.Article, () => Articles.All, article => article.Id.Value, Articles.UpdateAsync),
        new InMemoryReferencingDocuments<Session>(
            MigrationSubjectKind.Session, () => Sessions.All, session => session.Id.Value, Sessions.UpdateAsync),
    ];

    public MigrationRuns MigrationRuns => new(MigrationRunRepository, RulePluginSelection, EntryReplacementCatalog, Clock);

    public CharacterMigrator CharacterMigrator(IRuleEngine engine) =>
        new(
            Characters,
            CharacterRules,
            CharacterOptions,
            CharacterRuleEngine(engine),
            CharacterCalculator(engine),
            engine,
            MigrationRuns,
            Clock,
            NullLogger<CharacterMigrator>.Instance);

    public CharacterLoader CharacterLoader(IRuleEngine engine) =>
        new(
            Characters, CharacterAccess, CharacterMigrator(engine), CalculationRepeater(engine), CharacterRules,
            EntryReplacementCatalog);

    public CalculationRepeater CalculationRepeater(IRuleEngine engine) =>
        new(
            Characters, CharacterRules, CharacterOptions, CharacterCalculator(engine), ContentPacks, Clock,
            NullLogger<CalculationRepeater>.Instance);

    public CharacterAdditionEditor CharacterAdditionEditor(IRuleEngine engine) =>
        new(
            Characters, CharacterLoader(engine), CharacterAccess, CharacterRules, CharacterOptions,
            EntryReplacementCatalog, CharacterCalculator(engine), CharacterResponses, Clock);

    public AddCharacterAdditionCommandHandler AddCharacterAdditionHandler(IRuleEngine engine) =>
        new(
            Characters, CharacterLoader(engine), CharacterAccess, CharacterRules, CharacterOptions,
            EntryReplacementCatalog, CharacterCalculator(engine), CharacterRuleEngine(engine), CharacterResponses,
            Policy, Clock);

    public StatblockMigrator StatblockMigrator(IRuleEngine engine) =>
        new(
            Statblocks,
            RulePluginSelection,
            engine,
            CharacterRuleEngine(engine),
            EngineSourceAccess,
            MigrationRuns,
            Clock,
            NullLogger<StatblockMigrator>.Instance);

    public StatblockResolver StatblockResolver(IRuleEngine engine) =>
        new(Statblocks, StatblockMigrator(engine), CompendiumEntryLookup, SourceAccess);

    public MigrationTrial MigrationTrial(IRuleEngine engine) =>
        new(
            Campaigns,
            Characters,
            Statblocks,
            RulePlugins,
            CharacterRuleEngine(engine),
            CharacterMigrator(engine),
            StatblockMigrator(engine),
            NullLogger<MigrationTrial>.Instance);

    public KnownPeople KnownPeople { get; }

    public Invitees Invitees { get; }

    public IMailOutbox Outbox { get; } = Substitute.For<IMailOutbox>();

    public List<MailMessage> Mails { get; } = [];

    public InvitationMailer InvitationMailer { get; }

    public InvitationAccess Invitations { get; }

    public OpponentLoader OpponentLoader(IRuleEngine engine) =>
        new(
            CompendiumEntryLookup,
            SourceAccess,
            Statblocks,
            new StatblockRules(RulePluginSelection, CharacterRuleEngine(engine)),
            StatblockResolver(engine));

    public User Has(User user)
    {
        _people.Add(user);
        return user;
    }

    public World Has(World world)
    {
        Worlds.ListForMemberAsync(SignedIn, CancellationToken.None)
            .ReturnsForAnyArgs(call => world.Members.IsMember(call.Arg<UserId>()) ? [world] : []);
        Worlds.FindByInvitationTokenAsync(InvitationToken.New(), CancellationToken.None)
            .ReturnsForAnyArgs(call => world.Invitations.FindOpen(call.Arg<InvitationToken>()) is null ? null : world);
        Worlds.ListByInviteeAsync(SignedIn, null, CancellationToken.None).ReturnsForAnyArgs([world]);
        Worlds.FindByIdAsync(world.Id, Arg.Any<CancellationToken>()).Returns(world);
        Worlds.FindByIdsAsync(Arg.Any<IReadOnlyCollection<WorldId>>(), Arg.Any<CancellationToken>()).Returns([world]);
        return world;
    }

    public RulePlugin Has(RulePlugin plugin) => RulePlugins.Seed(plugin);

    public Campaign Has(Campaign campaign)
    {
        _campaigns.RemoveAll(known => known.Id == campaign.Id);
        _campaigns.Add(campaign);
        Campaigns.ListForMemberAsync(SignedIn, CancellationToken.None)
            .ReturnsForAnyArgs(call => campaign.Members.IsMember(call.Arg<UserId>()) ? [campaign] : []);
        Campaigns.FindByInvitationTokenAsync(InvitationToken.New(), CancellationToken.None)
            .ReturnsForAnyArgs(call => campaign.Invitations.FindOpen(call.Arg<InvitationToken>()) is null ? null : campaign);
        Campaigns.ListByInviteeAsync(SignedIn, null, CancellationToken.None).ReturnsForAnyArgs([campaign]);
        Campaigns.FindByIdAsync(campaign.Id, Arg.Any<CancellationToken>()).Returns(campaign);
        Campaigns.ListByWorldAsync(campaign.WorldId, Arg.Any<CancellationToken>())
            .Returns(_ => [.. _campaigns.Where(known => known.WorldId == campaign.WorldId && !known.IsDeleted)]);
        return campaign;
    }
}
