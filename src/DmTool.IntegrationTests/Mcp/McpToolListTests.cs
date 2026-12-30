using System.Text.Json;
using System.Text.RegularExpressions;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.Mcp;

public sealed partial class McpToolListTests(SharedApi factory)
{
    private static readonly string[] ReadTools =
    [
        "check_prerequisites", "describe_character_rolls", "describe_entry_rolls", "get_article", "get_campaign",
        "get_campaign_overview", "get_character", "get_character_play", "get_character_workflow_step", "get_compendium_entries",
        "get_encounter", "get_session", "get_statblock", "get_viewer", "get_world", "list_articles", "list_assigned_npcs",
        "list_campaign_characters", "list_campaign_members", "list_campaigns", "list_character_workflows", "list_encounters",
        "list_free_session_dates", "list_known_people", "list_my_characters", "list_rule_systems", "list_scene_transitions",
        "list_session_logs", "list_sessions", "list_statblocks", "list_world_members", "list_worlds", "rate_encounter",
        "rate_saved_encounters", "search_compendium", "search_content",
    ];

    private static readonly string[] WriteTools =
    [
        "add_character_item", "add_date_proposal", "add_session_log", "assign_article_language", "change_character_item",
        "change_character_play",
        "change_character_workflow_step", "change_encounter_combatants", "change_encounter_hazards",
        "change_encounter_participants", "change_session_prep_tasks",
        "change_session_scenes", "complete_character_workflow", "copy_monster_to_statblock", "create_article", "create_campaign",
        "create_campaign_character", "create_character", "create_encounter", "create_session", "create_statblock", "create_world",
        "delete_article", "delete_encounter", "delete_session_log", "delete_statblock", "discard_character_workflow",
        "fix_session_date", "invite_to_campaign", "invite_to_world", "link_encounter_to_scene", "link_encounter_to_session",
        "open_date_poll", "propose_session_date", "release_article", "release_session_log", "release_session_log_secret",
        "remove_character_item", "rename_encounter", "reorder_articles", "restore_article", "restore_encounter", "restore_session_log",
        "restore_statblock", "return_to_previous_level", "schedule_session", "set_article_npc", "set_article_played", "set_article_status", "set_encounter_played",
        "set_scene_transitions", "set_session_character_presence", "set_session_npc", "start_character_workflow", "update_article",
        "update_session_log", "update_statblock", "vote_on_session_date",
    ];

    [Fact]
    public async Task ListsEveryToolWithADescriptionAndMarksTheReads()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var tools = (await client.McpAsync("tools/list", new { })).GetProperty("tools").EnumerateArray().ToArray();

        Assert.Equal(ReadTools, Names(tools.Where(IsReadOnly)));
        Assert.Equal(WriteTools, Names(tools.Where(tool => !IsReadOnly(tool))));
        Assert.All(tools, tool => Assert.NotEqual(string.Empty, tool.GetProperty("description").GetString()));
    }

    [Fact]
    public async Task AToolThatReplacesSaysToReadFirst()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var tools = (await client.McpAsync("tools/list", new { })).GetProperty("tools").EnumerateArray();
        var replacing = tools
            .Where(tool => ReplacingTool().IsMatch(tool.GetProperty("name").GetString()!))
            .ToArray();

        Assert.NotEmpty(replacing);
        Assert.Empty(Names(replacing.Where(tool =>
            !tool.GetProperty("description").GetString()!.Contains("Read ", StringComparison.Ordinal))));
    }

    [Fact]
    public async Task SendsAShortGuideThatNamesOnlyExistingTools()
    {
        using var client = factory.CreateClientFor(Guid.NewGuid().ToString());

        var initialized = await client.McpAsync("initialize", new
        {
            protocolVersion = "2025-06-18",
            capabilities = new { },
            clientInfo = new { name = "test", version = "1.0.0" },
        });
        var guide = initialized.GetProperty("instructions").GetString()!;
        var named = ToolName().Matches(guide).Select(match => match.Value).Distinct().ToArray();

        Assert.InRange(guide.Length, 1, 1999);
        Assert.DoesNotContain("D&D", guide, StringComparison.OrdinalIgnoreCase);
        Assert.NotEmpty(named);
        Assert.Empty(named.Except([.. ReadTools, .. WriteTools]));
    }

    [GeneratedRegex("^(update_|change_|set_scene_transitions$|link_encounter_to_scene$)")]
    private static partial Regex ReplacingTool();

    [GeneratedRegex("[a-z]+(_[a-z]+)+")]
    private static partial Regex ToolName();

    private static string[] Names(IEnumerable<JsonElement> tools) =>
        [.. tools.Select(tool => tool.GetProperty("name").GetString()!).Order(StringComparer.Ordinal)];

    private static bool IsReadOnly(JsonElement tool) =>
        tool.TryGetProperty("annotations", out var annotations)
        && annotations.TryGetProperty("readOnlyHint", out var hint)
        && hint.GetBoolean();
}
