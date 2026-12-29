namespace DmTool.Server.Mcp;

internal static class McpInstructions
{
    // Not every client shows this to its model, so what protects data is in the description of the tool too.
    public const string Text =
        """
        Lorewyrm holds the worlds, campaigns and characters of tabletop roleplaying groups. You act with the rights of the signed-in person: what a tool does not return, they may not see.

        How it fits together
        - A world has a wiki of articles.
        - A campaign plays in one world by one rule system. Its own articles are plots, scenes (parent: their plot, joined by transitions) and NPCs (category Person). It also has encounters, stat blocks and sessions, the evenings with their plan and logs.
        - A character belongs to its player and can join a campaign. Create one or level it up step by step, from create_character or start_character_workflow to complete_character_workflow. Never invent a roll.

        Where to start
        - list_campaigns, then get_campaign_overview. For a world list_worlds, then list_articles.
        - search_content finds names, not words in texts.
        - Rules and values: search_compendium, get_compendium_entries. Never from memory.

        Writing
        - Only when the person asked for it or agreed.
        - Most updates replace, they do not add: update_article, update_statblock, update_session_log, set_scene_transitions, link_encounter_to_scene and all change_ tools. Read right before and pass on what should stay.
        - Read the entry again before you report it as done.
        - A new article is a draft and stays hidden until set_article_status publishes it. A change to a published one is visible at once.

        What players see
        - Published articles, of an NPC without motivation, relationships, rumours, secret, stat block and loot.
        - The text of a game master's log once its session is played, the secret part only after release_session_log_secret.
        - Publish or release only when the person asks for it. Keep secrets out of what players see.
        """;
}
