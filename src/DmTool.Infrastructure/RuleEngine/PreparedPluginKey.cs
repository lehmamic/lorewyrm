using System.Security.Cryptography;
using System.Text;
using DmTool.Application.Abstractions.RuleEngine;

namespace DmTool.Infrastructure.RuleEngine;

internal readonly record struct PreparedPluginKey(string Id, string Version, string Api, string SourceHash)
{
    public static PreparedPluginKey Of(RulePluginScript plugin) =>
        new(plugin.Id, plugin.Version, plugin.ApiVersion, Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(plugin.Source))));
}
