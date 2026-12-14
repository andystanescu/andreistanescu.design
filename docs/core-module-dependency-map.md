# Core, Services and Insights dependency map

This map describes the current application before physical extraction. The feature switches hide unavailable features and protect their stored data, but they do not remove source files from the Next.js build. A Core-only build is not yet an installation without add-on files.

## Ownership and existing boundaries

| Area | Core responsibility | Services contribution | Insights contribution |
| --- | --- | --- | --- |
| Categories | Category records, ordering, aliases and case-study assignments | At most one service associated with a category; disabling it retains both records | Article-category assignments use Core category IDs and legacy aliases |
| Database | Connection, transaction and Core schema in `src/lib/db.ts` | `service_items`, its schema additions and `src/modules/services/migration.ts` | Article schema and category migration in `src/modules/insights/migration.ts` |
| Public content | Home, About, Work, shared navigation, footer and sitemap | Services listing/detail routes and homepage section | Article listing/detail routes, Home and About sections, related reading and evidence |
| Administration | Authentication, dashboard, navigation, content transfer and category management | Category service toggle/editor, service pages and service counts | Article editor, draft/published lists, dashboard and content picker entries |
| Transfer | Import/export transaction, media and Core categories | Service records keyed by category name | Articles and category assignments; articles can appear as evidence references |

The installed extension registry supplies Insights and Services migration hooks. The database owns the initialization transaction and invokes the hooks in order; each extension owns its schema and legacy starter content. Insights also owns its guarded article-content backfills. Category callbacks let Services update ordering and protect its data during deletion while it remains registered. The Core initializer accepts the registered extensions and has no Insights-specific enablement argument.

## Coupling that blocks a Core-only artifact

### Routing and access

- The public Services and Insights routes, admin pages and admin API routes are thin adapters to their respective implementations under `src/modules/services` and `src/modules/insights`. These adapters must still be omitted when distributing without their extensions.
- `src/proxy.ts` guards extension-contributed admin/API route prefixes using persisted ownership and retains its admin authentication checks. Removed and disabled owners remain unavailable. Claims are recorded when an extension is registered after the ownership migration; public pages and data access have additional checks. Removing a route must preserve both authorization and the unavailable response; hiding a link alone is insufficient.
- The public menu and footer use extension page ownership and footer contributions for Services and Insights. Insights contributes its compact-footer link, and Core uses the same enabled, visible-page contribution in the public footer and its admin preview. Saved page order and visibility remain in Core; ownership markers hide extension pages if their owner is absent. The footer editor obtains its controls and preview links from enabled extensions, and saves their settings without changing disabled extensions. Services and Insights contribute their own published sitemap paths and homepage link ownership. Homepage destination claims persist when their owner is removed, so saved links remain hidden until it is reinstalled. Claims can only be recorded for extensions registered after the corresponding ownership migration.

### Core composition and shared UI

- Home and About consume enabled section contributions for Services and Insights. Their section components and styles live under the owning extension; Insights also supplies the Latest Insights section used by Work, Approach and Services. Services- and Insights-specific public components and admin controls live under their respective extensions. Insights supplies its hero collage images through a data contribution, while Core supplies case studies and the profile image.
- Related-reading article options and lookups, homepage value evidence and article tag suggestions are contributed by Insights; Core retains saved references and case-study data.
- The case-study editor, Work listing, admin navigation preview and service template picker use Core-owned filter pills. Work and Insights share the Core-owned single-row overflow filter bar; their filtering logic remains local to each feature.
- The design-system library collects optional examples and source files from installed extensions. Services and Insights supply previews of their actual components and usage code. The current site composition still registers both extensions; source tracing includes the application files present in the build.
- Homepage and About section labels and components come from enabled extension contributions, shared by the public pages and their editors. Homepage grouping is also contributed. Saved order and visibility remain in Core when a contribution is disabled. Other extension routes and integrations still need separation for a physically separate Core distribution.

### Data, categories and administration

- `src/lib/db.ts` delegates Services schema, seed and category migration to its registered extension; Insights migrations use the same registry. Service record access, hero copy, section content and section settings live under `src/modules/services`; article data access lives under `src/modules/insights`. The current site composition still statically imports both extensions.
- Category edits and deletion notify registered extension hooks. Insights and Services supply persisted safeguards for their retained associations when disabled or absent. Upgrade migrations retain protection for legacy tables. The application composition still imports extension contributions.
- Core owns the shared category form and ordered category list. Services registers its editor, list and dedicated-page toggle providers, which are invoked only when enabled; Core retains a category-only save path and list without querying Services tables. The toggle operation and handler live in Services, while its existing route delegates through the registry. Extension-owned pages are excluded from the generic page editor by their persisted ownership, rather than by a Services-specific list. The installed-extension composition still registers Services and must become part of a separate distribution.
- Dashboard content names, edit links, article counts and article attention checks come from enabled extension contributions. Desktop and mobile admin navigation share registry-provided entries; Core retains Categories when Services is unavailable.
- Services supplies its page-path and evidence-click tracking configuration, engagement thresholds and dashboard reporting labels. Thresholds and reporting metadata are retained in Core-owned compatibility tables, including legacy defaults on upgrade, so event processing and historical dashboard groups remain consistent when Services is disabled or removed. Dashboard reports use stored page paths and event details; historical content-type identifiers remain shared compatibility rules.

### Transfer and cross-feature references

- Services and Insights contribute export options and record import/export handlers through the extension registry. Core retains streaming, media collection, staged-file recovery and version-1 compatibility checks, including rejection when the owning extension is unavailable. Insights retains its legacy top-level article format, category linking and missing-media report; article evidence references resolve through its contribution.
- Imports currently reject files containing an unavailable add-on rather than silently dropping data. Preserve that behavior, transactional rollback, legacy transfer compatibility, pending category assignments and media reporting when moving transfer handlers behind extension interfaces.
- Services evidence combines Core case studies with an optional article contribution from Insights. Disabled or absent Insights does not query article tables; category IDs and aliases remain Core-owned.

## Recommended first implementation slice

1. **Done:** Services schema, seed and category callbacks, and Insights schema, seed and article backfills run through the registered extensions in the existing transaction. In-memory initialization tests cover neither extension, each extension alone and both together. This tests registration, not a physically separate application artifact.
2. **Checked with limits:** An isolated production build succeeded with the Services module, its registration and its public/admin/API route adapters omitted. Insights remained installed. The test used the repository's existing dependencies through a junction, with an isolated Turbopack root and build database. A fresh disposable database supported the public site and category creation without a Services table. A synthetic upgrade fixture retained service content, blocked deletion of its linked category, and showed historical service activity in the dashboard. Authentication and the absent toggle route were also checked. This is not yet an independently installable Core distribution or a packaged artifact.
3. Define a real distribution composition and move the remaining Services routes, UI and integrations into the add-on. Core now protects retained Services records during category deletion even when the extension is physically absent, including legacy tables without category links.
4. **Partly done:** Shared filter UI is Core-owned; Services contributes its public navigation ownership, footer links, category controls and content transfer. Migrate the remaining Services page and admin/navigation settings integrations in small slices, then repeat the physical-absence check.
5. Apply the same process to Insights, including the cross-module evidence and category cases, and verify both modules independently and together.

### Insights physical-absence check

An isolated production build succeeded with Insights source, registration and public/admin/API route adapters omitted while Services remained installed. The test reused repository dependencies through a junction; it was not a packaged or independently installed distribution.

On a fresh test database, Core and Services pages loaded, category creation and authentication worked, category export succeeded, and an article-bearing import was rejected. No Insights tables were created. A synthetic upgrade database retained its four articles and category assignment; deletion of the associated category was blocked, export remained available, and article-bearing import was rejected. Removed Insights routes returned 404.

That check exposed an Insights link on a fresh installation because Core seeded an unowned page. Insights now seeds its own page and sections; a guarded migration records ownership for legacy installations with article data or the original default page. Saved pages, section edits and destinations remain intact. New installations start without sample case studies, articles or services. A second Insights-free production build and fresh-database check confirmed that Home, About, Work and Services no longer render an Insights link and that case-study and service tables are empty. Automated initialization tests cover Insights removal and reinstatement; the physical-absence check did not exercise every cross-extension integration.

Do not publish the extracted domain utilities as the complete Core product. A full distribution also needs neutral first-run content, an allowlisted artifact and verified install/upgrade/transfer paths, as described in [core-packaging.md](core-packaging.md).
