using System.Security.Cryptography;
using System.Text;
using NodaTime;

namespace DmTool.Domain.RulePlugins;

public sealed class RulePlugin : Entity<RulePluginId>
{
    public RulePlugin(
        RulePluginId id,
        PluginManifest manifest,
        string manifestJson,
        string script,
        string pack,
        string contentHash,
        Instant installedAt)
    {
        if (id != RulePluginId.For(manifest.SystemId, manifest.Version))
        {
            throw new DomainException("The id of a rule plugin is its system id and version.");
        }

        Id = id;
        Manifest = manifest;
        ManifestJson = manifestJson;
        Script = script;
        Pack = pack;
        ContentHash = contentHash;
        InstalledAt = installedAt;
    }

    public PluginManifest Manifest { get; }

    public string ManifestJson { get; }

    public string Script { get; }

    public string Pack { get; }

    public string ContentHash { get; }

    public Instant InstalledAt { get; }

    public static RulePlugin Install(PluginManifest manifest, string manifestJson, string script, string pack, Instant now)
    {
        if (string.IsNullOrWhiteSpace(script))
        {
            throw new DomainException("A rule plugin needs a script.");
        }

        return new RulePlugin(
            RulePluginId.For(manifest.SystemId, manifest.Version),
            manifest,
            manifestJson,
            script,
            pack,
            HashOf(manifestJson, script, pack),
            now);
    }

    public void EnsureSameContent(string manifestJson, string script, string pack)
    {
        if (ContentHash != HashOf(manifestJson, script, pack))
        {
            throw new DomainException(
                $"The rule plugin {Id} is already installed with other content. Publish a new version instead.");
        }
    }

    public static string HashOf(string manifestJson, string script, string pack)
    {
        var content = string.Join('\0', manifestJson, script, pack);
        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(content)));
    }
}
