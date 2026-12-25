using DmTool.Application.Campaigns;

namespace DmTool.Server.GraphQL.Campaigns;

[GraphQLName("RuleOptionSetting")]
[GraphQLDescription("A rule option of the plugin that a game master has set.")]
public sealed record RuleOptionSettingModel(string OptionId, bool IsEnabled)
{
    public static RuleOptionSettingModel From(RuleOptionResponse option) => new(option.OptionId, option.IsEnabled);
}
