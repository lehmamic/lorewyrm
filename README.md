# DM-Tool

Tool for game masters: a web app for the group and the Studio (Electron) for the game master, with a local agent.

- Architecture: [`docs/02-architecture.md`](docs/02-architecture.md)
- Development: [`docs/08-development.md`](docs/08-development.md)
- Deployment: [`docs/07-deployment.md`](docs/07-deployment.md)
- Content packs: [`docs/03-content-packs.md`](docs/03-content-packs.md)
- Import a wiki and campaigns: [`docs/04-import.md`](docs/04-import.md)
- Release the Studio: [`docs/05-studio-release.md`](docs/05-studio-release.md)
- Connect your own agent to the data MCP: [`docs/06-connect-agents.md`](docs/06-connect-agents.md)
- Agent rules: [`AGENTS.md`](AGENTS.md)
- Prototype: [`prototype/`](prototype/)

The rule plugins are not part of this repository. Before the first local start or `dotnet test`, fetch the pinned releases with
`npm run plugins:fetch`.
