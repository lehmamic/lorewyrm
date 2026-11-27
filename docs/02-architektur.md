# Architektur

Vorlage ist das Repo `world-builder` (`~/Data/Repositories/world-builder`). Wo nichts anderes steht, gelten
dessen Regeln aus `AGENTS.md` und `docs/07-software-architecture`, `docs/08-code` und `docs/14-decision-log`.

## Übersicht

| Container | Technologie | Aufgabe |
|---|---|---|
| Web-App | React + Vite (`src/web`) | Alle Funktionen des Tools im Browser |
| Agenten-App («Studio») | Electron + React + Vite (`src/studio`), macOS und Windows | Dieselben Funktionen, zusätzlich mit lokalem Agenten |
| API | ASP.NET Core + Hot Chocolate (`src/DmTool.Server`) | GraphQL `/graphql`, MCP `/mcp`, BFF für die Web-App |
| Datenbank | MongoDB | Aggregate als Dokumente |
| Identity Provider | Keycloak | Login, Registrierung, Tokens |
| App Host | .NET Aspire (`src/DmTool.AppHost`) | Lokale Orchestrierung, Telemetrie, Publish |

Web-App und Studio haben dieselbe Aufgabe und denselben Funktionsumfang. Das Studio ergänzt nur die
Agenten-Unterstützung. Deshalb liegen Seiten und Fachkomponenten in `@dm-tool/shared`, die beiden Apps sind
dünne Hüllen darum (Routing, Login, im Studio der Agent).

```mermaid
flowchart LR
    subgraph Browser
        Web[Web-App]
    end
    subgraph Desktop["Desktop (macOS, Windows)"]
        Studio[Studio]
        Agent["Agenten-CLI<br/>Claude Code, Codex, Gemini"]
    end
    API["API<br/>/graphql · /mcp · /bff"]
    Mongo[(MongoDB)]
    KC[Keycloak]
    KCDB[(PostgreSQL<br/>nur Keycloak)]

    Web -- "GraphQL, Cookie" --> API
    Studio -- "GraphQL, Bearer" --> API
    Studio -- startet --> Agent
    Agent -- "MCP, Bearer" --> API
    API --> Mongo
    API -- "OIDC (BFF), JWKS" --> KC
    Studio -- "OIDC + PKCE" --> KC
    KC --> KCDB
```

## Repo-Struktur

```
package.json                  npm workspaces: src/web, src/studio, src/packages/*
src/
  packages/design-system/     Tokens, Komponenten, Theme (keine Fachlogik, kein Relay)
  packages/shared/            Relay-Environment, Mutation-Hooks-Basis, i18n, Ids, Enums, Formatierung
  web/                        Vite-App
  studio/                     Electron-App (main, preload, renderer)
  DmTool.Domain/
  DmTool.Application/
  DmTool.Infrastructure/
  DmTool.Server/
  DmTool.AppHost/
  DmTool.*.Tests/             ein Testprojekt pro Projekt
  DmTool.ArchitectureTests/
  DmTool.IntegrationTests/
  DmTool.Testing/             geteilte Bogus-Faker und Test-Helfer
  Directory.Packages.props    zentrale Paketversionen
  DmTool.slnx
```

```mermaid
flowchart TD
    Web[web] --> Shared["@dm-tool/shared"]
    Studio[studio] --> Shared
    Shared --> DS["@dm-tool/design-system"]
    Web --> DS
    Studio --> DS
```

## Frontend (Web-App und Studio)

Gleicher Lib-Stack wie `world-builder/src/world-builder/package.json`, ohne Next.js:

| Thema | Lib | Hinweis zur Vorlage |
|---|---|---|
| UI | React 19 | |
| Build | Vite (Studio: `electron-vite`) | ersetzt Next.js |
| Daten | Relay (`react-relay`, `relay-compiler`, `vite-plugin-relay`) | ein `schema.graphql`, vom Server exportiert |
| Styling | `next-yak` ≥ 9.1 mit `viteYak` (`next-yak/vite`), braucht Vite ≥ 7 | Plugin vor `@vitejs/plugin-react`, Theme über `yak.context.ts` |
| Formulare | `react-hook-form` | |
| i18n | Lingui (EN/DE, `@lingui/vite-plugin`) | ein Katalog pro Feature wie in `lingui.config.ts` |
| Markdown-Editor | CodeMirror 6 (`@codemirror/lang-markdown`) | statt BlockNote: Texte sind plain Markdown, Autovervollständigung für Verweise |
| Markdown-Anzeige | `react-markdown` + `remark-gfm` + eigenes remark-Plugin | Auto-Verlinkung erwähnter Einträge, Popups; kein rohes HTML, daher kein DOMPurify |
| Telemetrie | OpenTelemetry (Web SDK) | ersetzt `@vercel/otel` |
| Lint | ESLint, TypeScript | |

Regeln aus der Vorlage, die wir übernehmen:

- Daten nur über Relay. Fragmente liegen bei der Komponente, die sie rendert.
- Jede Mutation in einem `use<Name>Mutation`-Hook mit `{ execute, isProcessing }`.
- Styled Components in `<name>.styled.tsx`, kein Inline-Styling.
- String-Enums nach dem Muster aus `AGENTS.md` (`StatusTone`).
- Wiederverwendbare Komponenten gehören ins Design System.

Wegfallend, weil Next-spezifisch: `createPage`/`createLayout`, Server Components, `server-only`.
Routing: TanStack Router oder React Router, Seiten laden ihre Query mit `useQueryLoader` vor.

### `@dm-tool/design-system`

Herkunft: `world-builder/src/world-builder/app/tokens/*.css` (colors, spacing, typography, elevation, motion,
fonts) und `components/ui/` (core, forms, feedback, layout, navigation). Dazu `ThemeProvider` und
`ThemeToggle`. Dark Mode zuerst, Tokens aus `prototype/web/styles.css` übernehmen. Keine Relay-Fragmente, keine
Texte ausser über Props.

### `@dm-tool/shared`

Relay-Environment-Fabrik (Web: `/graphql` mit Cookie, Studio: Bearer), Basis für Mutation-Hooks,
Lingui-Setup, `ids.ts`, `schema-enums.ts`, `format-date.ts`. Dazu alle Seiten und Fachkomponenten (z. B. Kampagne, Session,
Werteblock, Zauberkarte) samt Fragmenten, weil beide Apps sie gleich brauchen. Relay läuft dafür als Multi-Projekt-Konfiguration im Root.

### Studio

- Electron `main` startet und verwaltet die lokalen Agenten-CLIs (Claude Code, Codex, Gemini), Vorlage
  `Dg.AgentWorkspace` und Magpie.
- `renderer` ist eine React-App mit demselben Stack und denselben Seiten wie die Web-App, ergänzt um die
  Agenten-Oberfläche (Chat, Sessions, Freigaben).
- `preload` gibt dem Renderer nur eine schmale, typisierte IPC-API (`contextIsolation` an, kein
  `nodeIntegration`).
- Läuft auf macOS und Windows. Build und Signierung mit `electron-builder`. Pfade, Shell-Aufrufe und Prozesse
  der Agenten-CLIs plattformneutral (`node-pty` für die Terminals). CI baut und testet beide Plattformen.
- Lokaler Cache (Option, nicht im Start-Scope): Das Studio persistiert den Relay-Store lokal (z. B. SQLite),
  damit Kampagne und Referenzen am Spieltisch auch ohne Netz lesbar sind. Schreiben bleibt vorerst online.
  Die Architektur hält das offen, weil alle Daten über Relay laufen.

## Backend

Clean Architecture wie World Builder (ADR-001), Abhängigkeiten nur nach innen:

```mermaid
flowchart LR
    Server["DmTool.Server<br/>GraphQL, MCP, BFF, DI"] --> Infra["DmTool.Infrastructure<br/>MongoDB-Adapter"]
    Infra --> App["DmTool.Application<br/>Use Cases, Ports"]
    App --> Domain["DmTool.Domain<br/>Aggregate, Regeln"]
```

Übernommen aus der Vorlage:

- **Domain:** Aggregate von `Entity<TId>`, Vogen-Ids (ADR-006), statische Factory, private Setter,
  `DomainException`. Nur NodaTime und Vogen (ADR-004).
- **Application:** ein `ICommand<T>`/`IQuery<T>` pro Use Case unter `<Aggregate>/Commands|Queries/<UseCase>/`,
  Mediator als Source Generator (ADR-002). Behaviors `RequestLoggingBehavior` und `UnitOfWorkBehavior`.
  Mapperly auf Response-Records, keine Entities nach aussen. Aktueller User nur über `ICurrentUser`.
- **Infrastructure:** Adapter für die Ports, Registrierung in `AddInfrastructure()`.
- **Server:** GraphQL nach Relay-Spec (ADR-014): `…Model`, `…Node`, `…Queries`, `…Mutations`,
  `…DataLoaders`, Payloads mit `[Error<…>]`, Connections mit Keyset-Paging. MCP-Tools auf der API, die dieselben
  Messages schicken (ADR-010). `Program.cs` komponiert nur.
- Paketversionen zentral in `Directory.Packages.props`, ein Typ pro Datei, keine Kommentare ausser nötig.

### Abweichung: MongoDB statt Marten/PostgreSQL

- Kein Event Sourcing: Aggregate werden als aktueller Zustand gespeichert. Historie bei Bedarf als Snapshot pro Speichern.
- Treiber `MongoDB.Driver`, Aspire: `Aspire.Hosting.MongoDB` und `Aspire.MongoDB.Driver`.
- Repositories fragen nur über die LINQ-API des Treibers ab, keine rohen BSON-Filter-Strings (analog ADR-015).
- Vogen-Ids und NodaTime brauchen eigene BSON-Serializer in der Infrastructure.
- Unit of Work über `IClientSessionHandle` mit Transaktion. Dafür muss Mongo als Replica Set laufen, lokal
  (Aspire) und in Tests (Testcontainers mit Replica Set).
- Indizes pro Collection zentral deklariert (wie `DocumentIndexes`), Keyset-Paging mit Id als Tiebreaker.
- Keycloak kann nicht auf MongoDB laufen: Keycloak bekommt eine eigene PostgreSQL (wie ADR-012), nur dafür.

## Authentifizierung (Keycloak)

- Realm `dm-tool` mit eigenem Theme (Vorlage `WorldBuilder.AppHost/Keycloak/`), Texte EN/DE.
- **API:** `/graphql` und `/mcp` nehmen Bearer (prüft gegen JWKS) oder das BFF-Cookie an und leiten nie auf
  Login um (ADR-007). Nur `/bff/login` startet den Login.
- **Web-App:** Backend-for-Frontend in der API (wie ADR-008, aber ohne Next.js). Das Token kommt nie in den
  Browser.
  - Die API macht Login und Logout mit Keycloak über den OpenID-Connect-Handler von ASP.NET Core und hält die
    Session in einem verschlüsselten, `HttpOnly`-, `Secure`-, `SameSite=Strict`-Cookie. Der Refresh läuft
    nur serverseitig.
  - Endpunkte: `/bff/login`, `/bff/logout` (mit Redirect auf den End-Session-Endpunkt von Keycloak),
    `/bff/user`.
  - Web-App und API laufen unter derselben Origin: Das Ingress leitet `/graphql`, `/mcp` und `/bff` an die
    API weiter, den Rest an den Web-Container. Damit gibt es kein CORS.
  - CSRF-Schutz: `SameSite=Strict`, dazu verlangt die API auf `/graphql` einen eigenen Header
    (`X-CSRF: 1`).
  - Die API kennt zwei Schemes: Cookie (Web-App) und Bearer (Studio, Agent). Beide führen zum selben
    `ICurrentUser`.
  - Plain ASP.NET Core, kein Duende BFF (Lizenz).

```mermaid
sequenceDiagram
    participant B as Browser (Web-App)
    participant A as API
    participant K as Keycloak
    B->>A: GET /bff/login
    A-->>B: 302 zu Keycloak
    B->>K: Login
    K-->>B: 302 zu /signin-oidc mit Code
    B->>A: Code
    A->>K: Code gegen Tokens tauschen
    A-->>B: Session-Cookie (HttpOnly, SameSite=Strict)
    B->>A: POST /graphql mit Cookie und X-CSRF
    A-->>B: Daten
```

- **Studio:** OIDC Authorization Code + PKCE über den System-Browser mit Loopback-Redirect (RFC 8252). Tokens
  liegen verschlüsselt über Electrons `safeStorage`, Refresh nur im `main`-Prozess.

```mermaid
sequenceDiagram
    participant M as Studio (main)
    participant S as System-Browser
    participant K as Keycloak
    participant A as API
    M->>S: Login-URL mit PKCE öffnen
    S->>K: Login
    K-->>M: Redirect auf http://127.0.0.1:<port> mit Code
    M->>K: Code + Verifier gegen Tokens tauschen
    M->>M: Tokens in safeStorage
    M->>A: POST /graphql mit Bearer
    A-->>M: Daten
```

- **Agent:** spricht über das Studio bzw. mit dem Token des Users mit `/mcp`. Er darf genau, was der User in der
  Kampagne darf.
- Profil gehört der Anwendung, verknüpft über `sub` (ADR-009). Rechte (Rolle in der Kampagne, Freischaltung
  lizenzierter Bücher) entscheidet die Domain, die API gibt sie als `viewerCan…` aus.

## Tests

| Projekt | Inhalt |
|---|---|
| `DmTool.<Projekt>.Tests` | Unit Tests pro Projekt (Domain, Application, Infrastructure, Server) |
| `DmTool.ArchitectureTests` | ArchUnitNET: Layering, Assembly-Referenzen, Konventionen, Identity, Entry Points, Datum/Zeit (Vorlage: `WorldBuilder.ArchitectureTests`) |
| `DmTool.IntegrationTests` | Repositories und API (`WebApplicationFactory`) gegen MongoDB aus Testcontainers (`Testcontainers.MongoDb`) |
| `DmTool.Testing` | Geteilte Bogus-Faker (`WorldFaker`, `CampaignFaker`, …) und Helfer wie `MutableClock` |

- Framework: xUnit v3 (`xunit.v3`), Runner `xunit.runner.visualstudio`.
- Testdaten: Bogus. Faker, die mehr als ein Testprojekt braucht, liegen in `DmTool.Testing`.
- Mocking: NSubstitute mit `NSubstitute.Analyzers.CSharp`. Auto-Mocking über
  `AutoFixture.AutoNSubstitute`, nur als Container für den System under Test, die Daten kommen von Bogus.
- Testcontainers-Fixture als xUnit-Collection (Vorlage `PostgresFixture`/`PostgresCollection`).
- Frontend: Vitest und Testing Library in den Packages und Apps.

## Aspire (AppHost)

Vorlage `WorldBuilder.AppHost/AppHost.cs`:

- Ressourcen: `mongo` (Replica Set, Data Volume, persistent), `keycloak` mit eigener PostgreSQL, `mailpit`,
  `server`, `web` (`AddViteApp`). Das Studio läuft ausserhalb von Aspire und zeigt auf die lokale API.
- Secrets als Aspire-Parameter, Realm-URL als eine Konstante für alle.
- Publish: ein Container pro Web-App und API (ADR-005), Kubernetes-Manifeste über
  `AddKubernetesEnvironment` (wie im World Builder), siehe Deployment.

## Deployment

Alles läuft auf einem Kubernetes-Cluster. Terraform stellt die Infrastruktur bereit, Aspire erzeugt die
Workloads.

```mermaid
flowchart LR
    User((Browser)) --> Ingress
    StudioApp((Studio)) --> Ingress
    subgraph Cluster["Kubernetes-Cluster"]
        Ingress["Ingress + cert-manager"]
        Web["web<br/>nginx, statisch<br/>≥ 2 Pods"]
        API["server<br/>≥ 2 Pods"]
        KC["keycloak<br/>≥ 2 Pods"]
        Job["migrate<br/>Job"]
    end
    Mongo[("MongoDB<br/>Atlas oder auf Hetzner")]
    PG[("PostgreSQL<br/>nur Keycloak")]
    Ingress -- "/" --> Web
    Ingress -- "/graphql, /mcp, /bff" --> API
    Ingress -- "auth.…" --> KC
    API --> Mongo
    Job --> Mongo
    KC --> PG
```

### Aufteilung

| Was | Womit | Wo |
|---|---|---|
| Cluster, Node Pools, Registry, MongoDB, PostgreSQL, DNS, Ingress-Controller, cert-manager, Secrets | Terraform | `infrastructure/` |
| Deployments, Services, Ingress-Regeln, ConfigMaps der App | Aspire (`aspire publish`, Kubernetes-Umgebung) | generiert aus `DmTool.AppHost` |

- CI/CD mit GitHub Actions: Build, Tests, Schema-Diff und Container-Images auf jedem PR, Deploy von `main`.
- Terraform-State remote (HCP Terraform wie im World Builder), `plan` auf jedem PR, `apply` nur von `main`
  (Vorlage `.github/workflows/terraform.yml`).

### Anbieter

Der Kubernetes-Anbieter ist noch offen: DigitalOcean, ein eigener Rechner bei Hetzner oder Bare Metal. Davon
hängt ab, wo die Datenbanken laufen:

| Cluster | MongoDB | PostgreSQL (Keycloak) |
|---|---|---|
| DigitalOcean | MongoDB Atlas (Free Tier M0), Terraform-Provider `mongodbatlas` | DigitalOcean Managed PostgreSQL |
| Hetzner | auf Hetzner, im Cluster über einen Operator (z. B. MongoDB Community Operator), Replica Set mit 3 Membern | auf Hetzner, im Cluster über CloudNativePG |
| Bare Metal | MongoDB Atlas (Free Tier M0) *(Annahme)* | im Cluster über CloudNativePG |

- Atlas M0 ist ein Replica Set, Transaktionen gehen also. Grenzen: 512 MB Speicher, geteilte Ressourcen, keine
  Backups. Backups machen wir selbst per `mongodump` als CronJob, bis wir auf eine bezahlte Stufe gehen.
- Laufen Datenbanken im Cluster, brauchen sie Persistent Volumes, Backups in einen Object Storage und eigene
  `PodDisruptionBudget`s.
- Die Web-App ist nach dem Vite-Build nur noch statische Dateien (der BFF liegt in der API) und läuft als
  nginx-Container.

### Rolling Updates

- Jedes Deployment: `RollingUpdate` mit `maxUnavailable: 0`, `maxSurge: 1`, mindestens zwei Replicas,
  `PodDisruptionBudget`.
- Readiness über `/health`, Liveness über `/alive`. Graceful Shutdown: `preStop`-Pause, damit das Ingress den
  Pod austrägt, bevor er stoppt.
- Während eines Rollouts laufen alte und neue Version gleichzeitig gegen dieselbe Datenbank. Jede Änderung
  muss das aushalten.
- Hintergrundarbeit (z. B. Mail-Outbox) darf nicht mehr eine einzige Replica annehmen wie im World Builder:
  Einträge werden atomar beansprucht (`FindOneAndUpdate` mit Lease), sodass jede Replica sie abarbeiten
  kann, aber keine doppelt.

### Keine Breaking Changes

**Daten (MongoDB): Expand and Contract**

1. *Expand:* Neues Feld oder neue Form dazu. Der Code liest alte und neue Form, schreibt die neue.
2. *Migrate:* Ein idempotenter Migrations-Job (Kubernetes-Job vor dem Rollout) schreibt bestehende Dokumente
   um. Erledigte Migrationen stehen in einer Collection `migrations`.
3. *Contract:* Erst in einem späteren Release, wenn kein Pod und kein Dokument mehr die alte Form braucht,
   wird sie entfernt.

- Jedes Dokument trägt eine `schemaVersion`.
- Indizes werden idempotent angelegt, nie in einem Schritt umbenannt oder ersetzt.
- Umbenennen ist immer: neues Feld dazu, migrieren, altes Feld später entfernen.

**API (GraphQL, MCP): nur additiv**

- Felder, Argumente, Typen und MCP-Tools kommen dazu. Was wegfallen soll, wird erst `@deprecated` (MCP: als
  veraltet markiert).
- Abgebaut wird, sobald es zwei Wochen lang keine Nutzung mehr gab. Dafür zählt die API jeden Aufruf eines
  veralteten Felds oder Tools als Metrik (OpenTelemetry, mit Client und Version als Tag). Ein Dashboard zeigt
  pro veraltetem Element den letzten Aufruf.
- Neue Argumente sind optional, Enums bekommen nur neue Werte, und Clients müssen unbekannte Werte vertragen.
- CI vergleicht das exportierte `schema.graphql` mit dem von `main` und bricht bei Breaking Changes ab
  (z. B. `@graphql-inspector/cli diff`).
- Das Studio ist installiert und hinkt hinterher. Die API nennt eine `minimumStudioVersion`, das Studio
  aktualisiert sich über `electron-updater` und sperrt sich erst unterhalb dieser Version. Bis dahin muss die
  API ältere Studios bedienen. Die Zwei-Wochen-Regel gilt auch hier: Ruft ein altes Studio ein veraltetes
  Feld noch auf, bleibt es.

**Keycloak:** Realm-Änderungen nur additiv (neue Clients, Rollen, Scopes). Ein Client oder eine Rolle wird
erst entfernt, wenn kein Release mehr sie nutzt.

## Offene Punkte

- `electron-vite` muss Vite ≥ 7 unterstützen (wegen `next-yak`). Sonst Studio direkt mit Vite und
  `vite-plugin-electron` bauen.
- Lokaler Cache im Studio: wann, und ob auch Offline-Schreiben (Konflikte beim Sync) dazugehört.
- Kubernetes-Anbieter: DigitalOcean, eigener Hetzner-Rechner oder Bare Metal.
- Wohin die Metriken für die Nutzung veralteter APIs gehen (Datadog, Grafana, Aspire-Dashboard reicht nicht).
