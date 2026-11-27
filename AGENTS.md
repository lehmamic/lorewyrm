# DM Tool

Tool für Spielleitungen von Pen-and-Paper-Kampagnen. Monorepo mit npm workspaces und einer .NET-Solution.
**Alle Regeln für Agenten stehen in dieser Datei.** `CLAUDE.md` enthält nur `@AGENTS.md`.

- Architektur: `docs/02-architektur.md`. Brainstorming: `docs/01-brainstorming.md`.
- Vorlage ist `world-builder` (`~/Data/Repositories/world-builder`). Wo hier nichts steht, gelten dessen `AGENTS.md`
  und Decision Log, mit den Abweichungen aus `docs/02-architektur.md` (MongoDB statt Marten, Vite statt Next.js).
- `prototype/` ist der klickbare Wegwerf-Prototyp mit eigenen Regeln (`prototype/AGENTS.md`). Kein Code von dort
  übernehmen ohne ihn an die Regeln hier anzupassen.

## Projekte

| Pfad | Inhalt |
|---|---|
| `src/packages/design-system/` | `@dm-tool/design-system`: Tokens, Komponenten, Theme. Keine Fachlogik, kein Relay, Texte nur über Props |
| `src/packages/shared/` | `@dm-tool/shared`: Seiten und Fachkomponenten für Web-App und Studio, Relay-Environment, i18n |
| `src/web/` | `@dm-tool/web`: Vite-App, dünne Hülle um `@dm-tool/shared` |
| `src/studio/` | `@dm-tool/studio`: Electron-App (`main`, `preload`, `renderer`) mit `electron-vite`, macOS und Windows |
| `src/DmTool.Domain/` | Aggregate, Vogen-Ids, Regeln. Nur NodaTime und Vogen |
| `src/DmTool.Application/` | Use Cases (Mediator), Ports, Mapperly-Responses |
| `src/DmTool.Infrastructure/` | MongoDB-Adapter |
| `src/DmTool.Server/` | GraphQL (Hot Chocolate), MCP, BFF, Composition Root |
| `src/DmTool.AppHost/` | .NET Aspire: lokale Orchestrierung und Publish |
| `src/DmTool.<Projekt>.Tests/` | Unit Tests pro Projekt |
| `src/DmTool.ArchitectureTests/` | ArchUnitNET: Layering und Assembly-Referenzen |
| `src/DmTool.IntegrationTests/` | Repositories und API gegen MongoDB aus Testcontainers |
| `src/DmTool.Testing/` | Geteilte Bogus-Faker und Test-Helfer (`MutableClock`) |

## Befehle

- `npm install` im Root, dann `npm run typecheck` und `npm run build`.
- `npm run dev:web`, `npm run dev:studio`.
- `dotnet build src/DmTool.slnx`, `dotnet test src/DmTool.slnx`.
- Alles zusammen lokal: `aspire run` in `src/` (Mongo, Server, Web).

## Code-Kommentare

- **NEVER** Kommentare, XML-Doc oder JSDoc schreiben, ausser der Code sähe sonst wie ein Fehler aus. Dann eine
  kurze Zeile.

## Frontend

- **NEVER** Inline-Styling. Styled Components (`next-yak`) in `<name>.styled.tsx` neben der Komponente.
- **MUST** wiederverwendbare Komponenten ins Design System legen, Seiten und Fachkomponenten nach
  `@dm-tool/shared`. `src/web` und `src/studio/src/renderer` enthalten nur Routing, Login und (im Studio) den Agenten.
- **NEVER** Farben, Abstände oder Schriften roh verwenden, immer die Tokens aus
  `src/packages/design-system/src/tokens/`. Dark Mode zuerst.
- **NEVER** API-Daten ausserhalb von Relay laden. Fragmente liegen bei der Komponente, die sie rendert.
- **MUST** jede Mutation in einen `use<Name>Mutation`-Hook mit `{ execute, isProcessing }` packen.
- **ALWAYS** String-Enums nach diesem Muster bauen und mit den Konstanten vergleichen:

  ```ts
  export const ButtonVariant = {
    Default: 'default' as ButtonVariant,
    Primary: 'primary' as ButtonVariant,
  };
  export type ButtonVariant = 'default' | 'primary';
  ```

- **NEVER** Namen in Styled Components abkürzen (`IconButton`, nicht `IconBtn`).
- **ALWAYS** Dateinamen in kebab-case.
- **MUST** im Studio `contextIsolation` an und `nodeIntegration` aus lassen. Der Renderer spricht nur über die
  typisierte API aus `src/studio/src/preload/` mit `main`. Tokens bleiben im `main`-Prozess.
- Für UX-, UI- und Design-Arbeit den Skill `ui-ux-pro-max` verwenden. Stil: modern und clean (Linear, Notion,
  Raycast), nicht RPG-mässig.

## Backend (.NET)

- **MUST** die Abhängigkeitsregel einhalten: Server → Infrastructure → Application → Domain, nie umgekehrt.
- **MUST** jedem Aggregat eine Vogen-`…Id` geben und es von `Entity<TId>` ableiten.
- **MUST** einen Use Case als `ICommand<T>`/`IQuery<T>` mit einem Handler unter
  `DmTool.Application/<Aggregate>/Commands|Queries/<UseCase>/` anlegen. Resolver und MCP-Tools schicken nur die
  Message und mappen das Ergebnis.
- **MUST** `Mediator.SourceGenerator` nur in `DmTool.Application` referenzieren.
- **MUST** Services in der Schicht registrieren, der sie gehören (`AddApplication`, `AddInfrastructure`).
  `Program.cs` komponiert nur.
- **NEVER** Domain-Entities aus der Application herausgeben, immer auf Response-Records mappen (Mapperly).
- **MUST** Paketversionen in `src/Directory.Packages.props` pflegen, nicht in den Projektdateien.
- **MUST** NodaTime für Datum und Zeit verwenden und die Zeit vom injizierten `IClock` nehmen.
- **NEVER** rohe BSON-Filter-Strings, nur die LINQ-API des MongoDB-Treibers.
- **MUST** den aktuellen User nur über `ICurrentUser` nehmen. Nie eine Owner-Id aus dem Request annehmen.
- **MUST** jeden Typ in eine eigene Datei legen.
- **MUST** nach Backend-Änderungen `dotnet test src/DmTool.ArchitectureTests` laufen lassen. Neue Konventionen
  dort als Test festhalten, nicht nur hier.
- **MUST** Datenänderungen nach Expand and Contract machen und die API nur additiv ändern (siehe
  `docs/02-architektur.md`, «Keine Breaking Changes»).
