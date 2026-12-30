# Professional Presence: Audit and Delivery Plan

Status: local development, 30 December 2026. This document is not a completion claim or a publication instruction.

## Boundaries

- Preserve the published snapshot, canonical profile and Library records, UUID relationships, ratings, certifications, evidence, external URLs and visibility choices.
- Keep PDF and public-web presentation independent. Templates change presentation, never canonical content, permissions or publication state.
- Retain the current indicator-based design as a selectable existing design. New ATS-oriented layouts must not delete user-assessed ratings.
- Do not publish projects, expand public contact exposure, migrate production or deploy this new scope without separate approval.
- The requested private Europass PDF could not be retrieved: the authorized download returned `Missing or invalid access token`. Its visual comparison remains blocked; the supplied description is not treated as an inspected reference.

## Verified Ownership

| Concern | Existing owner | Constraint |
| --- | --- | --- |
| Profile schema and labels | `assets/data/control-center/cv.json`, `operations/cv-model.js` | Extend structured settings and canonical records; do not introduce a second profile model. |
| Layout normalization and presets | `operations/cv-presentation.js`, `cv-presentation-layout.js`, `cv-layout-presets.js`, `cv-layout.js` | Reuse the existing independent public/PDF channels and shared controls. |
| Public and document HTML | `operations/cv-public-profile.js`, `cv-document.js`, shared `cv.css` | Honor section order, hidden entries, contact projections and shared icon tokens. |
| PDF export | `operations/cv-pdf.js`, `cv-pdf-vector.js`, `cv-fonts.js` | Preserve searchable text, embedded fonts, SVG vectors and meaningful link annotations. |
| Print and preview | `operations/shared/agreement-pdf-view.js` | Both consume the generated PDF; browser print currently renders its pages to canvas. Do not equate this print path with a tagged/vector print spool. |
| Save and publish | `operations/cv.js`, existing backend profile RPCs | Revision-checked draft save and explicit publication remain distinct. |
| Experience skills | `operations/cv-experience-skills.js`, backend migration `202612280007` | Reference existing canonical skill IDs; never create a second taxonomy or fill links automatically. |
| Portfolio | `operations/portfolio-model.js`, `portfolio-editor.js`, `portfolio-view.js`, `portfolio.json` | Extend ordered content blocks, Library file references and explicit published snapshots. |
| Public deployment | `scripts/build-operations.mjs`, `profile/index.html`, `public-cv.js` | Sanitized allowlist only; anonymous profile client never restores a staff session. |
| Permissions and evidence | Existing profile/Portfolio/Library SQL migrations and isolation suites | Preserve owner scope, recruiter permissions, file ownership and publication projection. |

Paths beginning `operations/` refer to `assets/js/layers/control-center/operations/`.

## Prioritized Gap Matrix

| Priority / capability | Current behavior and weakness | Value and proposed increment | Acceptance gate |
| --- | --- | --- | --- |
| P0: skills text and table formats | Skills use the same compact/full-width indicator family as languages. A name-only ATS presentation is not independently selectable. | Add per-output skills presentation modes and a rating-visibility setting, retaining original data and the existing default. | Save/reopen round-trip; public/PDF independently selectable; no invented zero rating; hidden skills and hidden sections stay hidden; long and sparse records wrap. |
| P0: professional PDF presets | Original, Editorial, Compact and Spacious already control typography/spacing with computed Custom state. They are not validated professional-A4 or ATS templates. | Extend the existing preset owner with Signature, Professional A4 and ATS-oriented settings after required renderer controls exist. Preserve the current preset IDs and behavior. | Applying/resetting affects only the selected channel and declared fields; original profile data/media/privacy unchanged; manual changes detect Custom; original layout fixture remains unchanged. |
| P0: PDF page layout | A4 and paragraph pagination exist. Margins come from fixed `pdfLayout.margin`; no page-number renderer was found. | Add bounded per-output margins and optional page numbers in existing PDF settings, with consistent HTML preview and reserved footer space. | Long multi-page, sparse one-page, maximal text/QR/photo settings; no clipped glyphs, orphan section heading, overlap or empty trailing page; all content extractable in order. |
| P0: faithful export and print | Preview/download/print share PDF generation. Print waits for every rendered page. Browser print uses raster canvases; source export uses selectable text/vector assets. | Keep one generated source PDF. Expand equality/readiness tests across editor, saved snapshot, anonymous profile and printed output. | Same saved layout yields identical layout semantics; native print has populated pages with matching page count; download remains searchable/selectable with SVG form objects. |
| P0: PDF accessibility and Unicode | Embedded fonts and link annotations exist. No tagged structure tree or script-shaping proof was found. | Audit language/glyph coverage, reading order and logical document tags before claiming accessible PDF or universal Unicode/ATS compatibility. | Extract representative multilingual text; inspect every rendered page; validate logical structure with an appropriate checker; no PDF/UA claim without evidence. |
| P1: reusable named templates | Presets are structured data, but no user-named template inventory exists. | Store bounded presentation-only named templates per account using existing preference ownership; no content or private media copied into reusable templates. | Create/rename/delete/reset; independent variants; invalid/foreign fields rejected; published content unchanged until explicit update. |
| P1: language competencies | Recognized language names and one proficiency label exist, not five CEFR competencies. | Add optional listening/reading/spoken interaction/spoken production/writing levels, preserving legacy language labels and indicators. | Old records render identically; no inferred levels; accessible table/list modes; editor, public projection and PDF agree. |
| P1: canonical evidence relations | Certifications create canonical skills with sources; Experience references existing skills. Education and Portfolio do not yet have equivalent canonical-ID skill fields. | Extend the existing relationship pattern to education/projects; separate self-assessment from linked evidence. | Deletion/rename/hidden-source behavior tested; no duplicate skill records; foreign IDs rejected; no automatic proficiency changes. |
| P1: additional professional sections | Existing schema covers experience, education, skills, certifications, languages and projects. | Add useful volunteering, publications, awards and optional digital competencies through the existing section registry, then consider bounded custom sections. | Stable IDs, visibility/order, empty-state suppression, validation, save/public/PDF coverage; no fabricated dates/results. |
| P1: public discoverability | Anonymous profile routing works. Shell is intentionally `noindex,nofollow`; project deep links are query-based and do not have individual server-generated share metadata. | Add explicit owner opt-in before indexing, canonical profile/project URLs and publication-derived title/description/share metadata through the actual hosting layer. | Unpublished/hidden content absent from response and metadata; index opt-in reversible; deep-link reload works; no staff shell/session exposed. |
| P1: Portfolio case studies | Ordered text/headings, images, galleries, documents, safe videos and website/application showcases exist, with draft/public snapshots. Narrative is free-form. | Add optional structured context/problem, role, process, outcomes and credits using existing block/data owners. Link canonical skills/evidence rather than duplicate them. | Complete and sparse case studies; no required fabricated outcomes; draft remains private; public/PDF summaries follow explicit visibility and ordering. |
| P1: Portfolio collections | Category/tags, featured ordering and larger-collection text search exist; no collection entities/filter navigation. | Introduce bounded canonical collections only if project reuse needs stable grouping; begin with filters over existing category/tags. | No copied project records; filter keyboard accessibility; URL/reload consistency; hidden projects never enter counts/results. |
| P1: media/accessibility/performance | Library images lazy-load; galleries have captions/alt text and full-size viewer; allowlisted video is click-to-load. Main/public bundles remain large. | Measure cold-load and split existing heavy PDF/media dependencies at their owner boundaries; add media dimensions/responsive derivations where supported. | No external player request before consent; bounded cumulative layout shift; original files retained; keyboard/dialog focus and reduced motion verified. |
| P2: public variants and tailored applications | Public and PDF layout channels exist; multiple job-specific content selections do not. | Reuse canonical IDs with per-variant selection rather than copy biographies, experience or skills into separate profile records. | Editing canonical data updates intended variants; publication selection remains explicit; no hidden sensitive contact detail is inherited. |

## Delivery Sequence

Priority update: private motivation and cover letters are the first usable deliverable for January 2027 outreach. Projects work is safely isolated in a separate checkpoint; the sequence below resumes after the letter workflow passes its gates. No outreach, account exposure, production migration or deployment is authorized by this roadmap.

1. Local skills format/rating controls, backend validation and independent public/PDF tests.
2. PDF margins/page numbers and named professional presets using those controls; actual private-reference comparison when access is available.
3. Repeated export/save/reopen/public-snapshot checks, long-document visual review and accessibility/Unicode assessment.
4. CEFR and remaining canonical evidence relations, then useful missing professional sections.
5. Portfolio narrative, collections, deep-link metadata and measured media performance improvements.

Each increment must pass its local checks before integration. A successful prior production release does not authorize publishing this new scope.

## Verification Evidence and Limitations

- Local first increment adds independent Skills formats (existing indicators, vertical text list and table) and optional rating display. Ratings, UUIDs, evidence and Experience links remain canonical; text layouts intentionally use text rather than decorative logos.
- Original preset restores the existing indicator format. Changing Skills format or rating display is detected as Custom; the other output channel is not modified.
- A read-only local check found the web links footer remaining below PDF mode. The view switch now preserves and hides web-only surface visibility, restoring the selected footer scope on return; its regression passed on all four device/browser projects.
- Local source checks passed 249 tests. The five-page A4 Skills table fixture passed text/link/privacy/bounds checks and was rendered and visually inspected on every page, including continuing descriptions and repeated table headers.
- The broader icon/contact/public/PDF/print regressions passed 69 tests; seven environment-specific checks were intentionally skipped. Separately, all 12 new Skills browser checks passed across desktop Chrome, Safari, tablet and mobile, exercising editor Save/reopen, explicit public snapshot update, evidence links, independent output settings and multi-page export.
- The disposable backend passed 155 migrations and 80 isolation suites plus agreement-rebinding concurrency checks. The new presentation migration remains local and has not been applied to the live service; real-account saving of these new settings requires the approved rollout sequence.
- Exact default PDF drawing streams match the approved preceding release. Local generated test PDFs and screenshots are QA artifacts, not production profile content.
- Approved preceding release: `8975a08`; GitHub Actions run 188 passed validation, desktop, Safari, tablet, mobile and deployment. The live shell and content-hashed main/public/Portfolio assets matched the tested build on 30 December 2026.
- Approved backend: `61f2127`; Portfolio and Experience-skill validation migrations were separately approved and verified. This roadmap requires no change to user content.
- The local anonymous public profile opened successfully. No new profile data was saved or published during this read-only check.
- Existing regressions cover source PDF/vector assets, public-route isolation, print readiness, profile layouts, Portfolio media, Skills applied and database isolation. They do not prove every future capability in this plan.
- The actual Europass PDF, current signed-in staff round-trip and future tagged-PDF conformance still require direct verification; none is marked complete here.

## Official Workflow References

- [Europass CV creation](https://europass.europa.eu/en/create-europass-cv): reusable profile content, tailored CVs, download and Library sharing.
- [Europass digital tools](https://europass.europa.eu/en/europass-digital-tools): supporting documents, cover letters and extensible professional sections.
- [LinkedIn Experience](https://www.linkedin.com/help/linkedin/answer/a593695): skills associated with experience and reflected in the Skills inventory.
- [Behance project creation](https://help.behance.net/hc/en-us/articles/204483684-Guide-Create-Publish-A-Project): media composition, content ordering, cover/title and explicit publication.
- [Behance embedded media](https://help.behance.net/hc/en-us/articles/204484594-Guide-Embedding-Media): mixed media and externally hosted showcases.

These are workflow comparisons, not permission to copy branding/assets or claims that this product exceeds those services.

## January Outreach: Private Letters

Existing owners are `operations/cv-internal-documents.js`, `cv-internal-document-model.js`, `cv-internal-document-pdf.js`, `account-library.js`, `assets/data/control-center/internal-documents.json`, the existing signature component and backend internal-document RPCs. Existing private drafts, revision checking, versioned exports, duplicate-as-variant, signature selection and independent live preview remain the foundation.

The current local increment adds Cover letter as a real type; Original, Professional letter and Compact correspondence layouts; safe editable HTTPS professional-profile links in the header, footer or after the body; optional clickability; and explicit account-identity/profile-link selection. The published URL is derived through `profile-link.js` from the account's published record, never hardcoded to one person. Layout changes preserve letter text, recipient, contact identity, artwork and signature. New fields require an additive, separately approved rollout before real-account use.

Acceptance: select type and opportunity/recipient; write and review the actual content; choose or edit contact identity and profile link; apply/customize/reset layout; inspect the same generated PDF; save privately; reopen with all choices intact; download searchable A4 output; verify multi-page bounds, signature/footer placement, links and special characters. No invented accomplishments, automatic application, email send or public-profile update. Named user templates, richer history selection and canonical fact insertion remain follow-up work rather than completion claims.

## Cross-Product Dependencies

The following inventory is source-audited, not a live-service certification. Configured domains were read from actual repository configuration; DNS, TLS and provider activation were not changed or verified.

| Surface / capability | Canonical owners | Dependency and acceptance |
| --- | --- | --- |
| Studio: `studio.artanrecords.com` | `artanrecords-studio/CNAME`, `app/editor.js`, `app/artist-pages.js`, `content/editor.json` | Fixed artist sections and bounded custom pages are not yet a general website builder. Extend the existing structured editor rather than copy standalone pages. Test edit/reorder/hide, reserved slugs, revision isolation and explicit publication. |
| Shared design and responsive previews | Studio `app/design-manifest.json`, `app/graphics.js`, `app/editor-showcase.js`; Artanrecords `docs/assets/data/artists/editor.json`, `artist-design.js`, `tools/sync-surfaces.mjs` | Reuse approved token/schema distribution. Verify deterministic propagation, desktop/tablet/mobile, keyboard operation and legacy output. Do not edit pinned mirrors as owners. |
| Standalone artist site: `artandavoodi.com` | `artandavoodi/docs/CNAME`, `tools/build-site.mjs`, `docs/assets/js/layers/site/artist/homepage.js`, `music/`, `gallery/`, `music-release/document.js` | Inventory includes homepage/hub/press, release details, gallery collection/viewer continuity and concert routes/calendar export. Composition and interaction parity through Studio controls remains to be demonstrated, not assumed from similarly named fields. |
| Public artist rendering | `artanrecords/docs/assets/js/layers/site/artist-platform.js`, `artist-gallery.js`, `artist-concerts.js` | Extend this existing public renderer/block contract with Studio controls; preserve standalone content authority until an explicit migration. Test routes, publication filtering, captions/alt text, event timezones, metadata and calendar files. |
| Store: `store.artandavoodi.com` | `artan-store/web/config.json`, `web/catalogue.js`, `product-editions.js`, `bag.js`, `customer-features.js`, `customer-library.js`, `support.js`, `address-book.js` | Existing catalogue/customer workflows are not equivalent to Studio's creator drafts. Checkout is configured disabled/test mode; selling/withdrawals are not established as live. Preserve product/order identifiers and test tenant catalogue, ownership, entitlements and sandbox webhooks before commercial activation. |
| Creator commerce and domains | Studio `app/commerce.js`, `app/domains.js`, `app/domain-values.js`; backend creator-commerce and domain-settings migrations | Request/status UI is not proof of provisioning. Owner verification, host binding, TLS, routing, rollback and error handling must be built and tested before activation. No DNS, payments, billing or hostname activation without approval. |
| Shared professional profile | Current Control Center profile/PDF/Library owners and backend staff-profile RPCs; Studio `app/workspace-access.js`, `app/account.js` | Keep one canonical account-owned professional record and a versioned shared renderer/editor/PDF contract. Add narrowly scoped Studio self-service access; never grant staff membership or relax staff-review permissions to enable it. Independent domain publication snapshots may reference canonical facts but must not become dual editable owners. |
| Professional hub: `artan.live` | `artan-live/docs/CNAME`, `docs/assets/js/layers/site/cv.js`, `docs/assets/data/cv/` | Preserve existing routes and facts. It is not demonstrated as Studio's profile backend; require an explicit compatibility adapter/migration. |
| Initial-HTML SEO and localization | Standalone `tools/site/render.mjs`, `tools/build-site.mjs`; Store `tools/seo.mjs`; Artanrecords public renderer | Dynamic metadata alone does not establish crawler-visible parity. Test initial HTML, canonical/title/description/share image and language fallback before claiming searchable or multilingual support. |

Secure shared-profile gate: owner in both surfaces sees the same canonical facts; concurrent revisions fail safely; Studio membership grants no staff-review, internal documents, jobs or finance permissions; another creator/anonymous reader cannot retrieve drafts, private fields or private media; domain-specific unpublish and revocation work independently. Existing live sites remain unchanged.

## Distinct Professional Projects

Projects is not a Portfolio rename. Existing `projects` records are legacy Portfolio content and must stay intact. The planned `engagements` key presents as Projects and holds professional contract, research, collaboration and operational work with accurate organization/client attribution, title, role/contribution, dates/status/precision, location/remote, concise context/description/outcomes, URL/evidence, existing canonical skill references and optional validated relationships to Experience/Portfolio. Do not infer direct employment from an end-client relationship or populate real entries automatically.

Reuse section registry, per-output visibility/order, generic entry editor, canonical Skills IDs and Library evidence. Acceptance covers independent Projects/Portfolio editing and rendering, sparse legacy records, save/reopen/snapshot update, hidden data, valid references, dates and compact searchable PDF. The partial foundation is checkpointed separately and is not included in the active letter build.

## Publication Discoverability Contract

This is a queued architectural feature, not a change to the current owner's exposure. Keep publication state independent from draft existence and per-section visibility.

| Choice | Required behavior | Acceptance |
| --- | --- | --- |
| Private | No anonymous profile, metadata, media or document content; owner and explicitly authorized internal access only | Anonymous/cross-account denied; draft and private evidence absent from public endpoints, HTML, feeds and sitemap. |
| Unlisted / link only | Intentional anonymous published snapshot, no discovery/sitemap entry; crawler-visible `noindex` and appropriate `X-Robots-Tag` for served PDFs/non-HTML | Existing links preserved; do not robots-block the crawler from reading `noindex`; label clearly that link holders can access and noindex is not access control. |
| Public and searchable | Explicit owner confirmation; stable clean canonical slug route; approved rendered HTML, accurate metadata/OG/structured data, sitemap/discovery | No private/hidden data in initial HTML or metadata; duplicate token routes canonicalize correctly; opt-out/unpublish and cache invalidation tested. |

Existing profiles retain their current semantics. New records default private or safely unlisted, never searchable. Artan's current profile must not be opted in automatically. Search Console instructions should be optional guidance for a verified property, URL inspection and sitemap submission; no automated submissions, artificial backlinks, ranking promises or claims to act for Google. Deindexing may take time and private content requires access controls, not crawler instructions.

Verified primary guidance on 30 December 2026: [Google noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing) requires crawl access to read the directive; [robots meta and X-Robots-Tag](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag) covers non-HTML resources such as PDF; [robots.txt guidance](https://developers.google.com/search/docs/crawling-indexing/robots/intro) distinguishes crawl management from preventing index inclusion. The current static hosting/publication owner must be upgraded deliberately for per-profile response headers and rendered metadata; do not simulate these with client-only tags.

## Revised Phases

1. Private motivation/cover-letter workflow and regression evidence; obtain separate rollout approval when checks pass.
2. Resume PDF/Edit Layout templates, margins/page numbers and actual reference comparison, then distinct Projects and document-history/template improvements.
3. Implement publication/discoverability architecture and a secure shared-profile access/distribution boundary.
4. Deliver Studio parity in bounded blocks: artist composition, media/gallery/events, initial-HTML metadata/localization, then reviewed tenant commerce.
5. Domain provisioning and monetization remain separate approval-gated activation work, not implied by source feature parity.

## Letter Integration And Rollback Gate

Local verification: 252 source checks, 124 document/browser checks and four registered-Motion artwork checks passed. The latter verifies the recovered SVG in both themes across Chrome, WebKit, tablet and mobile. The document migrations passed 157 migrations, 82 disposable isolation suites and concurrency checks. These are local/fixture results, not proof of a production migration or a real user's saved letter.

The new document fields and `cover-letter` category require backend migration `202612280009` before exposing new creation/save controls in production. It is additive and transactional; it rewrites no historical source, signature, published profile or export. Keep the compatibility validator/readers after any new records are saved. A rollback must retain those readers and accepted fields; reverting to an older client that drops unknown category/link fields is not a safe content-preserving rollback. No destructive down migration is provided.

Compatibility finding: new documents previously inherited the published profile URL even when the owner had not selected it. A read-only check of the connected validator rejected a synthetic Proposal with `profileUrl` and accepted the identical source without it; migration `202612280009` was not applied. New creation now leaves that optional link absent until the owner selects it. Explicitly selected links are preserved, never stripped during save or retry. A `22023` rejection keeps the draft open and reports that its settings were rejected instead of suggesting a blind retry. Existing open drafts must not be reloaded or resubmitted during diagnosis; enabling their new fields still requires the separately approved database rollout.

Archive sets an archived flag, increments the revision and retains a historical version; it does not delete the source or its exported PDFs. The local increment adds an owner-only archived inventory and Restore action, preserving source content, historical exports, file visibility and links. Normal and lost-response restore paths passed eight device/browser checks within the full 120-check document regression; backend isolation also passed. No actual owner letter was archived, restored or deleted during verification. Migration `202612280010` remains unapplied to production.

## Next Phase: Existing Mail Layer

The canonical existing transport is `tools/icloud-mail.mjs`, coordinated by `tools/mail-service.mjs` and the private Mac service in `server.mjs`; templates belong to `operations/email-template.js`, `communications.js` and the existing communications/email-branding/mail configuration. Continue through these owners, not a second mailing system. No Apple Mail settings, credentials or external sends were changed in the audit.

Existing controls include trusted-origin and active-owner checks, server-resolved enquiry recipients, exact configured From matching, durable send references/receipts, uncertainty holds and receipt-only reconciliation. Provider acceptance must remain distinct from inbox delivery. Existing styling is a branded HTML card, not the requested plain correspondence style.

Required next increment: a governed ordinary-correspondence variant using 11pt Helvetica Neue with Helvetica/Arial sans-serif fallback, natural paragraph spacing, left alignment, no forced bold/decorative formatting and equivalent plain text. Branded headers/footers remain optional; no remote tracking images/fonts. Sender identity, signature and purpose are explicit, with legal names only where needed. Never substitute an unavailable From alias.

Before sending, preview the exact resolved From, To, Reply-To, subject, body, signature, attachments and original thread. Current transport has no `In-Reply-To`/`References` support and no private-document attachment resolver. Add validated identifiers and server-owned document/version references to the same immutable send snapshot, authorization and duplicate-attempt fingerprint. Do not accept arbitrary filesystem paths or download URLs. Any changed recipient/content requires renewed review; ordinary replies stay compact; no duplicate signature is appended behind the user's preview.

Acceptance uses mocked transport only: alias failure, threading headers, HTML/text equivalence, private attachment ownership/version/size, mobile/contrast, no remote assets, lost-response receipt recovery and prevention of duplicate sends. External test mail and actual outreach require separate approval.

## Read-Only Production Baseline

The linked project was identified and a current health/database snapshot was read without changing schema, configuration or capacity. The reported CPU notice time is not the measured spike interval; the proposed historical investigation window is separate from the current snapshot. CLI health and database counters do not establish historical CPU percentage or API-error rates. Provider historical metrics must be obtained before assigning cause or recommending an upgrade; a healthy current status alone does not disprove an earlier spike.

## Queued Public Copy Alignment

After the GitHub checkpoint and January-critical letters, audit the actual content owners of the official artist site and standalone professional site, then provide before/after wording and local previews. The approved professional title is Product & Systems Designer; personal profile copy uses the supplied first-person voice, while editorial/press copy may remain third person. Retain the artist site's music identity, catalogue and verified specifics rather than turning it into a corporate CV. Neuroartan wording should accurately describe developing ICOS for structured thinking, cognitive observability and reflective intelligence, without invented claims. Preserve links, privacy, publishing choices and hidden Portfolio content; this queue entry authorizes no automatic public copy deployment.
