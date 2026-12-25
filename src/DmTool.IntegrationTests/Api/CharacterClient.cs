using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.Api;

internal static class CharacterClient
{
    public static async Task<string> StartCharacterAsync(this HttpClient client, string campaignId)
    {
        var result = await client.GraphQLAsync(
            "mutation($input: StartCharacterInput!) { startCharacter(input: $input) { character { id } } }",
            new { input = new { campaignId, workflowId = "create" } });

        return result.GetProperty("data").GetProperty("startCharacter").GetProperty("character").GetProperty("id").GetString()!;
    }

    public static async Task<Guid> CreateFinishedCharacterAsync(this HttpClient client, string campaignId)
    {
        var id = await client.StartCharacterAsync(campaignId);
        await client.FinishCharacterAsync(id);

        return BookClient.ToGuid(id);
    }

    public static async Task FinishCharacterAsync(this HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            """
            mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!) {
              saveCharacterDraft(input: $draft) { errors { ... on Error { message } } }
              completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } }
            }
            """,
            new
            {
                draft = new { id, stepId = "review", state = CharacterOwnershipApiTests.State, name = "Mira" },
                complete = new { id },
            });
        Assert.DoesNotContain("message", result.ToString(), StringComparison.Ordinal);
    }
}
