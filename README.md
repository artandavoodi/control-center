# Neuroartan Control Center

## Development Registration

Every major or minor development change must be committed in its owning repository and registered through the central [development-history policy](docs/development-registration.md). The central repository registry owns discovery; commit SHA owns deduplication. Private repository ingestion is not yet connected; do not expose private data or copy source assets to register changes.

## Management and Design Sources

Documents have explicit internal/confidential/sensitive classifications and searchable tags. Brand and reporting-branch checks are enforced in the database; confidentiality is a separate permission, not a cosmetic label. Vacancy drafts never publish automatically. Public careers hosting, applicant intake and browser-based GitHub source publishing are not active; see [the publication boundary](docs/deployment/careers.md).

The shared close control is a checksum-verified snapshot of the website owner files, not a local imitation. Tokens and icons are indexed from their canonical registries. To register a new authored SVG, edit its source and run `node scripts/register-icons.mjs <registry-relative-path.svg>`; this targeted path does not prune unrelated assets. The build rejects mismatched source/mirror artwork and versions design assets to prevent stale placeholders. The registry UI is read-only and does not claim to write to GitHub.

## Staff console

### Agreements

#### Reusable Review Checklist

`operations/shared/review-checklist.js` owns the reusable review-step renderer.
Workflow owners provide stable step IDs, labels, registered icons, evidence states
(`pending`, `complete`, `blocked`), review actions and optional confirmation callbacks.
The shared stylesheet owns alignment, spacing and status colors. A confirmation
becomes checked only after its callback confirms a successful save; failed saves
restore its previous state. Evidence-only checks cannot be manually overridden.
Artist text completion is tied to the saved content digest, not a browser click.
Hiring, partnership and investment workflows must supply their own scoped storage,
permissions, review requirements and server-side issuing authority; the component
does not grant access, execute a contract or constitute legal approval.

The Artanrecords Operations workspace has a dedicated **Agreements** inventory,
separate from general documents, email templates and payout/tax applications.
It reuses the private document authority, requires confidential-document access,
and preserves agreement classification when records are edited. Tier templates
take their allocations from the committed Artanrecords commercial register via
`node scripts/sync-agreements.mjs --sync`; do not edit the generated snapshot.

First request contract details for a verified Studio applicant. The artist uses
**Studio > Agreements > Legal identity**, confirms the existing account email,
and enters personal or company contracting details. A saved address can be copied
only for the artist to check. Birthplace, birth date, identity documents and bank
or tax information are not collected by this form. Submitted corrections create
immutable versions; scoped reviewers can request corrections or approve the exact
submitted version for drafting. Approval can prefill recipient placeholders in a
draft and records the source version and digest. Copying the Studio link does not
send an email, and this intake does not sign a contract or activate a tier.

Draft import currently accepts plain text and Markdown, not PDF/Word attachments.
Legal party details, rights, dates, term, territory, payment conditions and legal
review must be completed before issuance. Production signing, binding offers and
the executed-document archive remain disabled. A separate non-binding rehearsal
runs a test-details request, review, immutable invitation, per-section initials,
bounded PNG signature records for artist and label, final review and a readable PDF copy.
It reuses the common agreement-version authority, hashes images server-side,
preserves the real legal-details request, and cannot grant access or approve a tier.
Both surfaces consume the committed shared rehearsal controls; Studio verifies
its snapshot before building. Drawn signatures and raster uploads are cropped on
the user's device with a reviewable preview and optional light-background removal.
The PDF includes the fixed terms, verified signature images, initials and activity;
it is not a cryptographic PDF signature or qualified signature. Delivery email is
not connected. Final tier approval requires the
existing server-verified signed-agreement evidence for the matching active tier.

Offered signing tasks open automatically. The guided reader follows the fixed
section order and requires all initials before submission. Signature preparation
is always reachable without completing initials first. The label can prepare its
signature while waiting, but recording remains blocked until the artist signs.
Continue scrolls to the next section; reduced motion
uses immediate navigation. All sections remain visible in one continuous document.
Open document enters a full-screen native dialog; closing it preserves unsent input.
The top toolbar downloads the evidence PDF or renders it locally with PDF.js,
without an external viewer or document upload. Signature capture has Draw, Type
and Upload modes in a separate dialog; choosing an image does not submit consent.
Scrive is a UX reference only, not an integration or storage destination. Artist signer
names come from the reviewed immutable intake version, not an editable alias.
Submitted signatures cannot be edited. Legal-identity corrections require a
reviewer to close and reissue the identity request, preserving the earlier record.

HEIC/HEIF signature photos are converted locally with the pinned `heic-to` CSP
decoder (LGPL-3.0, https://github.com/hoppergee/heic-to); no conversion service is
contacted. The original photo is not stored: only the reviewed, cropped PNG is
submitted with signing consent. Existing 10 MB, 20-megapixel and normalized PNG
limits still apply. Control Center checks the artist-signed queue every 15 seconds
while visible and when its notification feed opens; the notice opens Signing & archive.

### Local Development

Owners can choose **Local Development** alongside Design systems, then **All brands** or a specific brand. Run `npm run dev:operations` on the trusted Mac to enable registered preview launches. The private inventory is resolved from the local governance vault; it is never deployed in the public client. Only websites with registered custom domains are listed. Archived, private-governance and non-website repositories remain in the private inventory, not the interface. Preview launches never publish changes, replace occupied ports or accept browser-supplied commands.

Online access requires a private Tailscale connection, an awake Mac and an explicitly configured `CONTROL_PREVIEW_PRIVATE_ORIGIN`. The online panel accepts only a private HTTPS `.ts.net` connector. Every API action independently verifies the active owner through Supabase. Individual remote preview URLs must also be configured privately; another device must never be sent to its own localhost. Tailscale installation and device sign-in are not accomplished by deploying this client. See the private Local Website Servers guide for activation and inventory ownership. Do not expose the server through Funnel or a public tunnel.

The Mac origin is an account-private profile preference, not JWT metadata or an access grant. New browsers must explicitly consent before credentials are sent to the saved Mac; remembering that consent is optional and account-scoped. This is a browser preference, not device attestation or a replacement for authentication. Updates use the same approved connection while retaining owner checks, fixed registered actions, idempotency and publication confirmation. Preview status is checked periodically, and the localhost address is separately available for copying on the host Mac. Artan Davoodi groups its artist website and Artan Store; Artan groups artan.live and Control Center.

Permanent address: `https://control.artan.live/`. The public client is built with
`npm run build`; only the `_site` allowlist is deployed. Repository contents,
private configuration, legacy document controls and governance registries are
not deployment inputs. Run `npm run dev:preview` for the local staff client.

Identity is verified against the existing shared Store/Studio account project.
An ordinary account grants no staff access. Server-enforced scopes separately
control artist queue visibility, username review, tier review, audit visibility
and staff management. Department and office labels are not access grants.
The initial owner must be verified and provisioned by an explicitly authorized
database operation; the client cannot create an owner or promote itself.

The Store repository owns the backend migrations and isolation tests. Username
and tier decisions are recorded atomically with their audit entry. Operational
tier approval is not contract acceptance, artist financial entitlement or payout
permission. The Neuroartan verification connector, Store order/support controls,
staff invitations and cross-project federation are not activated by this console.

Do not use the former service-role local API. It has been removed from the preview
server. A previously committed legacy credential must be revoked in Supabase;
removing its file from current Git tracking does not remove the historical exposure.

Sovereign orchestration, registry, runtime, propagation, and ecosystem authority for the Neuroartan platform.

## Core Responsibilities

- Runtime orchestration
- Cross-platform propagation
- Token authority
- SVG authority
- Registry synchronization
- Studio orchestration
- Swift runtime exports
- Website runtime exports
- Ecosystem SDK generation
- Diagnostics and governance

## Canonical Authorities

### Tokens
registry/tokens

### Icons
registry/icons/source

### Runtime
dsc/runtime

### Studio
studio

### Propagation
registry/propagation

## Platform Structure

## Global Design References

Settings and Help use the Studio artist-profile tab source: horizontal icon tabs,
caption sizing, shared spacing and roving keyboard focus. Panel interiors consume
the pinned Studio action/settings styles and the canonical Appearance fragment,
radio lists, dropdown and color picker. Control Center omits the artist-canvas
effects it cannot render; it does not expose nonfunctional controls. Settings keeps
one screen-reader heading rather than a repeated visible title.

Appearance uses the canonical Neuroartan theme engine and the same Silver, Gold and Platinum preset data and color resolver as Studio. `scripts/sync-design.mjs` pins the engine; `scripts/sync-appearance.mjs` pins committed Studio sources and verifies their checksums during every build. Staff may choose System, Light, Dark or a preset, adjust contrast and customize the six shared colors. These are visual preferences only, not artist entitlements or permissions. The pre-paint bundle restores the browser preference before loading; active staff can save their own complete state through `control_center_set_appearance_state`, with legacy mode support retained. Unsupported account synchronization is reported rather than silently claimed.

Submission lists open one private record at a time through the shared record directory, including reviewed and historical records. A selected record clears its original list-only hidden state before opening; owner forms retain their decisions and permissions. Existing fixed signing records are reopened rather than duplicated. Artist corrections update eligible drafts, not already issued or signed versions.

Component references use `component:field/password`, `component:button/close` and the other IDs in `assets/data/control-center/components.json`. Each definition names the existing implementation owner and binds related canonical token IDs; previews never save credentials, preferences or staff records. The toggle stylesheet is an exact, checksummed snapshot of the Neuroartan primitive, not a local reinterpretation. Refresh shared snapshots with `node scripts/sync-design.mjs --sync` after an intentional upstream change.

Organization charts use native nested lists with connected top-down branches. Position templates remain separate from actual staff reporting assignments. Private photos are requested only for the current user; other staff photographs are not exposed by the directory. Branch controls support keyboard activation, and each chart supports horizontal keyboard/touch scrolling.

Each reporting chart has bounded layout zoom, a 100% reset and a compact semantic view at 70% and below. Names, assigned roles, direct-report controls and the current-account marker remain visible. Every card has a portrait or registered profile-icon placeholder at 85% and above, including unfilled positions. Reset, Find me and the state-switching layout control are borderless registered icons with accessible labels and tooltips. Visual identity never implies an appointment or expands photo-access permissions.

Charts with more than six nodes default to compact layout: the root is centered above a responsive grid of direct-report branches. Each branch names its reporting parent; department and office descendants remain grouped beneath it with short nested guides. The Compact layout control switches back to the wider diagram and resets zoom to 100% so text stays readable; no staff or reporting data is changed by layout selection.

The shared workspace renderer shows the assigned directory name above the position, with only a green dot before the current person's position. Role-plan identity can bind only to verified CEO ownership or a unique department/office manager assignment on that exact unit. Executive titles without a durable assignment remain unassigned; names are never used to infer appointments. Other staff use a profile silhouette until a separately authorized directory-photo access policy exists; private profile uploads are not exposed through this display rule.

### Position Planning

`scripts/build-roles.mjs` imports only public leadership role descriptions from the Neuroartan website into a sanitized snapshot; private personnel files are never deployed. Organization distinguishes position templates from actual staff appointments. Cross-brand adaptations, department/office heads and reporting links are proposed plans, not approved appointments or permissions. Authorized users may prepare a vacancy form from a template, but must review and save it explicitly; publication remains a separate audited action.

Design systems are shared across all brands; a brand workspace never owns a separate copy of the registry. Colors, Typography and Motion & interaction are filtered views of the same canonical tokens. Permissions for private brand records do not change when viewing global design sources.

Icon publication includes both full mirrors (`registry/propagation/icon-targets.js`) and renamed consumer assets (`registry/propagation/icon-aliases.json`); Studio aliases remain owned by `content/account.json` in its repository. Synchronization preflights edited artwork, updates checksum manifests and verifies copied bytes. Register any new renamed consumer here rather than creating an untracked copy. The private publisher includes these consumer repositories and refreshes Studio's pinned distribution before final validation; a source-only update is not a completed publication. Hosting deployment remains a separate result, never implied by a successful repository push.

Copy references from the registry: `icon:core/actions/create/plus` resolves through `registry/icons/manifests/icon-manifest.json` to its `registry/icons/source/` SVG; `token:--color-primary1` resolves through `registry/tokens/manifests/runtime-tokens.json`. `motion:close-control` resolves to the shared Neuroartan close primitive listed in the generated index. Agents must resolve these IDs before editing and never edit generated mirrors. IDs are path/name-based and must not be renamed without an explicit migration. Search tags are derived from canonical names; they do not grant access or represent approval. A vector-available status means artwork exists, not that it has undergone design approval.

Token previews use the current theme and canonical CSS variables. Reduced motion is respected. Clipboard failures show a selectable reference instead of claiming a successful copy.

- Website → visual/runtime source layer
- Control Center → orchestration/registry authority
- ICOS Runtime → native execution/runtime layer
