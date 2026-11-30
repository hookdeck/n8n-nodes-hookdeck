# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this package
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The README and [Getting started](docs/getting-started.md) say how to install
  the node on n8n Cloud and on self-hosted n8n. It is a verified community node,
  so it installs from the nodes panel on both, and self-hosted n8n can still
  install it by package name. Both pages still said it was self-hosted only. The README's count of verified platforms, 151, was
  also out of date. It now says more than 800, which is what v0.4.0 lists.
- Source Type names in the dropdown now match the names Hookdeck shows, for
  example HubSpot, PayPal and Customer.io. The node used to keep its own fixes
  for some names; it now reads them from Hookdeck's API spec. 38 new Source
  Types are listed: 360Learning, Authorize.net, Bill.com, BitGo, Brex,
  bundle.social, Chatbase, Checkr, Clockify, Dial, Facebook Messenger, FedEx,
  Flutterwave, Gusto, Instagram, Juniper Mist, Klarna, Kontent.ai, LiveKit,
  Loops, MakePlans, Marqeta, Merge, Mindbody, Monnify, PayFit, Polygon
  Technology, Pylon (usepylon.com), Render, Roblox, Sentry, Strike,
  SurveyMonkey, The Things Stack, Worldline, Worldpay, Zoho CRM and Zoho Flow.
  Workflows keep working, because each Source Type's value is unchanged.
- 8 more Source Types are listed: Close (close.com), Dolby OptiView Real-Time
  (Millicast), Employment Hero, Microsoft Teams, Outseta, Paylocity, Samsara and
  SpotDraft.

### Removed

- The Hookdeck Outpost Source Type. It was a hidden copy of Managed that
  Hookdeck never finished: a source created with it got a token Hookdeck never
  returned. Hookdeck is retiring the type, so it will reject new Hookdeck
  Outpost sources and turn existing ones into Managed sources. A workflow that
  picked Hookdeck Outpost should pick Managed instead, with Webhook Secret left
  empty: Hookdeck generates a Managed source's token itself.

### Fixed

- Okta's secret now goes in the field Hookdeck verifies Okta with. The node sent
  it as `webhook_secret_key`, which Hookdeck's Okta form briefly used, but
  Hookdeck requires Okta's Authentication Secret in `api_key`, so it dropped the
  secret and refused the source when the workflow was published.

- Fiserv, Formstack, Grafana and Vapi now accept a Webhook Secret. The node
  counted their optional settings, such as a custom signature header name, as
  values it needed, so it refused the secret and asked for Source Config (JSON)
  instead. It now fills the one field Hookdeck requires. Two of them can still
  need more than the secret, set through Source Config (JSON): Fiserv needs a
  `store_name` when Fiserv's payloads don't carry `storename`, and Grafana needs
  a `timestamp_header` when the contact point sends a timestamp header.

- Property Finder now offers the Webhook Secret Key field. The node didn't find
  Property Finder's settings in the API spec, so it offered no secret field,
  although Hookdeck requires one to verify Property Finder's webhooks.

## [0.4.0] - 2026-11-05

### Added

- 666 more platforms in **Source Type**, which now lists all 817 that Hookdeck
  supports, among them Auth0, Bitbucket, Calendly, Clerk, incident.io, Jira,
  Klaviyo, Notion, PostHog, Vanta and Zapier. 527 of them take a single
  **Webhook Secret**. 132 need several values, such as Deepgram, Google
  Pub/Sub and Supabase, and Azure Event Grid, Better Stack, Ordinal and SendGrid
  Inbound Parse offer a choice of verification scheme. One **Webhook Secret**
  cannot express either, so their verification goes in **Options → Source
  Config (JSON)**. Docker Hub, Scaleway Topics and Events and WordPress.com take
  no secret, and Hookdeck does not verify them. In each case the node says so at
  publish if you fill in **Webhook Secret**, rather than sending something
  Hookdeck would reject or silently drop.
- Platforms that write their name in lower case, such as beehiiv, dbt Cloud and
  n8n, appear with a capital first letter (Beehiiv, Dbt Cloud, N8n), because
  n8n's verification rules require every option to be title-cased.

### Changed

- [Getting started](docs/getting-started.md) now says how n8n stores the API
  key, and covers the routes other than pasting it into the editor: external
  secrets, credential overwrites on self-hosted, and n8n's public API and CLI.
  It also says why `$env` is not one of them.

### Fixed

- **AWS SNS** and **ShipStation** sources the trigger creates are now verified.
  Hookdeck checks both platforms' signatures with keys it fetches itself, but
  only for a source created with verification switched on. The node never
  switched it on for AWS SNS, and for ShipStation only when **Webhook Secret**
  held a public key, so those sources accepted unsigned requests. It now
  switches it on whenever **Webhook Secret** is empty. ShipStation no longer
  uses the public key it once asked for, so a new ShipStation source with one
  filled in now stops at publish with "SHIPSTATION does not take a verification
  secret". Clear the field and publish again. To
  turn verification off, set **Options → Source Config (JSON)** to
  `{"auth": null}`. An existing source you picked from the list is not changed
  unless **Update Existing Source** is on.

## [0.3.0] - 2026-09-09

### Fixed

- The trigger says, while you are configuring it, when it will not apply the
  source settings you are looking at. Picking an existing source from the list
  adopts it exactly as Hookdeck has it — Source Type, Verification and the
  secret fields are ignored unless **Options → Update Existing Source** is on —
  and the only sign of that used to be a warning logged after publish. The
  fields stay editable rather than being greyed out or hidden, because n8n
  resets a greyed-out field to its default and drops a hidden one when the
  workflow saves, and either would take a webhook secret you had just typed.

### Added

- **Source → Get or Create** on the Hookdeck Event Gateway node now asks the
  same questions the trigger does: Source Type, Verification, and the labelled
  secret fields for HMAC, API key, basic auth and platform schemes. Creating a
  verified Stripe source used to mean hand-writing
  `{"auth_type":"STRIPE","auth":{"webhook_secret_key":"..."}}` into Source
  Config (JSON), while the trigger two nodes away had a field for it. Source
  Config (JSON) is still there for schemes the fields cannot express, and still
  wins where they overlap.

### Changed

- The README now covers what the package is, why you would use it and how to
  get started; the reference material it used to carry (every trigger option,
  the CLI route, signature verification, the action node's operations and the
  reliability contract) moved to `docs/`. The documentation links on both
  nodes and on the credential now point at those pages rather than README
  anchors that no longer exist.

## [0.2.1] - 2026-09-02

### Fixed

- Both nodes listed a `Developer Tools` codex category, which is not one of the
  categories n8n supports. The n8n editor dropped it silently, so it never put
  the nodes anywhere.
- `version` in `package.json` now tracks what is on npm. It read `0.1.0` while
  npm served `0.2.0`, because the publish workflow took the version from the
  release tag instead of the repository. Releases now bump `package.json` in a
  PR before the release is created, and the workflow refuses a tag that
  disagrees with it.
- A Hookdeck error that carries its reason in `data` rather than `message` now
  reads as a sentence instead of a raw JSON body. Configuring **Delivery
  Groups** on a project where the feature is not enabled used to fail on publish
  with `{"level":"info","handled":true,...}` in front of the actual reason,
  which looks like a broken node rather than a feature you have to ask for. It
  now says `Delivery groups are not enabled for this organization`.

### Changed

- Both nodes are filed under **Communication** as well as **Development**, which
  is where n8n files event transports: AMQP, MQTT, AWS SNS and AWS SQS all carry
  both. Nothing about the nodes changes, only where the nodes panel lists them.
- Both nodes carry search aliases, so the nodes panel finds them for `webhook`,
  `event`, `ingest`, `reverse proxy`, `queue`, `retry` and `replay`, and the
  trigger additionally for `tunnel` and `localhost`. Searching for what you are
  trying to do is how anyone looks for a node they cannot yet name.
- **Delivery Group Key** says in its description that delivery groups are an
  early access feature, and what publishing does if your organization does not
  have them. Previously the first sign was a failed publish.
## [0.2.0] - 2026-08-21

### Changed

- Development only, no effect on a published workflow:
  `@n8n/scan-community-package` `0.31.0` → `0.32.0` and `@n8n/node-cli`
  `0.42.2` → `0.44.5`. The scanner in `0.32.0` is what reports the trigger's AI
  tool entry as an error; on `0.31.0` it was required instead, and a caret range
  on a `0.x` version could not reach the new minor, so `npm run scan` kept
  passing against the older rule.

### Removed

- The **Hookdeck Event Gateway Trigger** no longer appears in an AI Agent's tool
  list. It was never usable there — a trigger waits for Hookdeck to deliver an
  event, so an agent that picked it got a tool that could not be called — but
  n8n generated a `Hookdeck Event Gateway Trigger Tool` entry alongside it
  anyway, and an agent with a long tool list could waste a turn on it. Nothing
  to do: existing workflows keep working, and the trigger itself is unchanged.

  The **Hookdeck Event Gateway** action node is still usable as a tool, which is
  the one you want an agent calling — it lists and counts events, reads issues
  and returns a source's URL.

  This removes the generated `hookdeckEventGatewayTriggerTool` node type. That
  is normally a MAJOR change, but no working workflow can depend on a tool that
  could never be called. If you did wire it into an agent, it will show as an
  unrecognised node and can be deleted.

## [0.1.0] - 2026-08-12

First release. `0.0.1` was a placeholder published by hand to claim the package
name so trusted publishing could be configured, and is deprecated.

### Added

- **Hookdeck Trigger** node. On publish it upserts a Hookdeck connection whose
  destination is this workflow's webhook URL, and tears it down on deactivation.
  Supports 151 source types, HMAC / API key / basic auth verification for
  generic sources, and a JSON escape hatch for schemes the fields cannot express.
- Connection rules applied by default, whether or not Options is opened: five
  exponential retries a minute apart on `500-599` and `429`, and a 60 second
  deduplication window.
- Acknowledgement modes. **Async Retry** answers on receipt; **Sync** holds the
  response until the workflow finishes so a failed run returns 5xx and
  Hookdeck's retry rules apply to the run itself.
- Deactivation **pauses** the connection by default, holding queued events for
  the next activation, rather than deleting it and cancelling them.
- Delivery metadata exposed on every item as `hookdeck` — event ID, attempt
  count, attempt trigger, and `isLastAttempt` for dead-letter branching —
  alongside `body`, `headers` and `query`.
- Signature verification over the raw request bytes, rejecting unsigned or
  mis-signed deliveries with `401`. Bodies that are not valid UTF-8 are rejected
  with `400`, outside the retry range so they fail once.
- Self-healing: if the n8n instance moves host or path, the next activation
  detects the mismatch and re-points the connection instead of duplicating it.
- **Hookdeck** node covering Attempts, Connections, Destinations, Events,
  Issues, Requests and Sources, including Get Source URL and cursor-following
  "Return All".
- **Update Existing Source** option on the trigger, to deliberately apply the
  node's Source Type and Verification to a source that already exists.
- `npm run generate:source-types` and `npm run check:source-types`, which
  generate `SourceTypes.ts` from Hookdeck's OpenAPI schema and detect drift. A
  weekly scheduled workflow runs the check.
- `npm run verify:load`, which loads the built package the way n8n does and
  checks what a rename breaks: declared paths, exported class names, codex node
  types, icons, and credential wiring. Runs in CI.
- Live integration tests (`npm run test:integration`), which run the trigger's
  provisioning against a real Hookdeck project to confirm an existing source
  survives it. Skipped unless `HOOKDECK_EG_API_KEY` is set.
- **Get Count** on Attempt, Connection, Destination, Event, Issue and Source,
  taking the same filters as Get Many. Both nodes are usable as agent tools, and
  without it an agent asking "how many failed events?" received one page and
  reported its length as the total. Connection, Destination, Issue and Source
  count exactly via `/count`; Events have no count endpoint, so they are counted
  by paging to a ceiling and returned as `isAtLeast: true` with `countedUpTo` —
  a floor that says it is a floor, rather than a page size stated as a fact.
- **Source → Get or Create** on the Hookdeck Event Gateway node, returning the
  source's public URL as workflow data. The URL cannot exist before the source
  does, so this is the way to obtain it without leaving n8n. It gets before
  creating, so it is safe to re-run and never overwrites an existing source.
- A hint in the trigger's output pane, beside n8n's "Listening for test event",
  saying to keep `hookdeck listen` running. That panel's own text is not
  configurable by a community node, and this is the moment a local n8n needs it.
- A notice on the trigger explaining that a local n8n needs `hookdeck listen`
  running, and that clicking "Execute step" creates a second connection an
  already-running CLI is not attached to. Both notices sit directly above the
  Source field they describe.
- Test connections on the CLI route are disabled rather than deleted when the
  listen window closes, so a running `hookdeck listen` stays attached across
  test runs instead of needing a restart every time. Disabled rather than
  paused, because a paused connection holds events and would deliver the
  backlog on the next test run.
- A link to Hookdeck's create-a-source page beside the trigger's Source field,
  and in the setup notice.
- Two importable example workflows in `examples/`, both run against a real n8n:
  an idempotency gate keyed on `hookdeck.idempotencyKey`, and a dead-letter
  branch routed on `hookdeck.isLastAttempt`.
- Delivery through the Hookdeck CLI when n8n is not reachable from the public
  internet. Activation used to fail with instructions to set up a tunnel; the
  node now provisions a `CLI` destination instead and logs the `hookdeck ci` and
  `hookdeck listen` commands to run. Deliveries are signed identically, so
  signature verification and the workflow's item are unchanged. Applies to any
  unreachable instance, not only local development.
- Delivery Rate Limit and Delivery Group are reported as not applied on the CLI
  route, where Hookdeck does not support them.

### Changed

- Both nodes and the credential are named for the Event Gateway rather than for
  Hookdeck as a whole, leaving room for nodes covering Hookdeck's other
  products: display names **Hookdeck Event Gateway**, **Hookdeck Event Gateway
  Trigger** and **Hookdeck Event Gateway API**, types `hookdeckEventGateway`,
  `hookdeckEventGatewayTrigger` and `hookdeckEventGatewayApi`. Done before the
  first release because these are recorded in saved workflows and credentials.
- The credential is explicit that it takes the API key of a single Event Gateway
  project, and that an Outpost key will not work.
- The trigger now binds to an existing source by ID instead of describing it
  inline in the upsert. Previously, activating a workflow applied the node's
  Source Type and Verification to any source of that name — so publishing
  against an existing verified source rewrote it to the node's defaults
  (`WEBHOOK`, no verification), affecting every other connection fed by it.
  Existing sources are now adopted as they are, and the workflow log names each
  setting that did not apply — including verification entered against a source
  of the same type, which reaches Hookdeck under neither the old behaviour nor
  the new one. Set **Update Existing Source** to opt back in to the old
  behaviour.
- Source type display names now come from the OpenAPI schema, correcting vendor
  casing on 24 of them (`Docusign` → `DocuSign`, `Whatsapp` → `WhatsApp`,
  `Gocardless` → `GoCardless`, and so on).
- `@n8n/node-cli` is pinned to `^0.42.2` rather than floating on `*`, so a build
  is reproducible. The lockfile records the pin too; it had kept `*` at the root,
  leaving the pin half applied.
- Incremental TypeScript compilation is off. It wrote `tsconfig.tsbuildinfo`
  into `dist`, and with the file moved elsewhere `rm -rf dist` no longer
  invalidated it, so a rebuild reported success and emitted nothing. A full
  build takes under two seconds.

### Fixed

- A malformed signature header is refused rather than raising. `verifySignature`
  split a value typed `string`, but `getHeaderData()` returns
  `IncomingHttpHeaders`, where a value may be `string[]` — and the cast hid that
  from the compiler. An array, number or object reached `.split` and threw,
  answering `500`, which sits inside the provisioned `500-599` retry rule, so a
  forged request was retried roughly ten times. All nine hostile headers probed
  now return `401`. Latent rather than live, since Node joins duplicate custom
  headers into a string.
- A delivery that can never succeed now says so. When n8n does not expose the
  raw request body and Verify Signature is on, every delivery fails and is
  retried on schedule — correct, because an operator fix recovers the events,
  but previously silent. The cause and the two ways out are logged once.
- The published package contains only the nodes and the credential. `files`
  listed `dist` wholesale, and `n8n-node build` copies every `**/*.{png,svg}` in
  the repository into `dist` — so a README screenshot and TypeScript's build
  state made up 505kB of the 714kB placeholder release. Now 207kB unpacked.
- `scripts/verify-package-load.mjs` checks the packed file list, not just
  `dist`. Every path it resolves — node, credential, codex and icon — has to be
  in what npm would actually publish, so adding a node without extending `files`
  fails here rather than installing as an empty package. It also warns on
  anything packed outside `dist/nodes` and `dist/credentials`, and on any file
  over 100kB.
- The publish workflow can run. A step-level `if: ${{ secrets.NPM_TOKEN != '' }}`
  is not a valid expression — `secrets` is not an available context there — and
  GitHub responds by refusing to validate the file, so the workflow never ran at
  all. A release would have created the tag, run nothing, and published nothing.
  actionlint runs in CI now, because the publish workflow cannot check itself.
  The token step that expression guarded is gone entirely: npm exchanges the
  Actions OIDC token itself, so there was nothing for it to do.

[Unreleased]: https://github.com/hookdeck/n8n-nodes-hookdeck/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/hookdeck/n8n-nodes-hookdeck/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/hookdeck/n8n-nodes-hookdeck/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/hookdeck/n8n-nodes-hookdeck/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/hookdeck/n8n-nodes-hookdeck/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/hookdeck/n8n-nodes-hookdeck/releases/tag/v0.1.0
