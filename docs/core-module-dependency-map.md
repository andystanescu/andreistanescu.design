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

- The public Services routes, admin pages and admin API routes are thin adapters to implementations under `src/modules/services`; the adapters must still be omitted for a distribution without Services. The Insights public, admin and API routes still compile in this application even when Insights is switched off.
- `src/proxy.ts` guards extension-contributed admin/API route prefixes using persisted ownership and retains its admin authentication checks. Removed and disabled owners remain unavailable. Claims are recorded when an extension is registered after the ownership migration; public pages and data access have additional checks. Removing a route must preserve both authorization and the unavailable response; hiding a link alone is insufficient.
- The public menu and footer use extension page ownership and footer contributions for Services and Insights. Insights contributes its compact-footer link, and Core uses the same enabled, visible-page contribution in the public footer and its admin preview. Saved page order and visibility remain in Core; ownership markers hide extension pages if their owner is absent. The footer editor obtains its controls and preview links from enabled extensions, and saves their settings without changing disabled extensions. Services and Insights contribute their own published sitemap paths and homepage link ownership. Homepage destination claims persist when their owner is removed, so saved links remain hidden until it is reinstalled. Claims can only be recorded for extensions registered after the corresponding ownership migration.

### Core composition and shared UI

- Home and About consume enabled section contributions for Services and Insights. Their section components and styles live under the owning extension; Insights also supplies the Latest Insights section used by Work, Approach and Services. Insights supplies its hero collage images through a data contribution, while Core supplies case studies and the profile image.
- Related-reading article options and lookups, homepage value evidence and article tag suggestions are contributed by Insights; Core retains saved references and case-study data.
- The case-study editor, Work listing, admin navigation preview and service template picker use Core-owned filter pills. Work and Insights share the Core-owned single-row overflow filter bar; their filtering logic remains local to each feature.
- The design-system library collects optional examples and source files from installed extensions. Services and Insights supply previews of their actual components and usage code. The current site composition still registers both extensions; source tracing includes the application files present in the build.
- Homepage and About section labels and components come from enabled extension contributions, shared by the public pages and their editors. Homepage grouping is also contributed. Saved order and visibility remain in Core when a contribution is disabled. Other extension routes and integrations still need separation for a physically separate Core distribution.

### Data, categories and administration

- `src/lib/db.ts` delegates Services schema, seed and category migration to its registered extension; Insights migrations use the same registry. The current site composition still statically imports both extensions.
- Category edits and deletion notify registered extension hooks. Insights and Services supply persisted safeguards for their retained associations when disabled or absent. Upgrade migrations retain protection for legacy tables. The application composition still imports extension contributions.
- Core owns the shared category form and ordered category list. Services registers its editor and list providers, which are loaded only when enabled; Core retains a category-only save path and list without querying Services tables. Extension-owned pages are excluded from the generic page editor by their persisted ownership, rather than by a Services-specific list. The installed-extension composition still registers Services and must become part of a separate distribution.
- Dashboard content names, edit links, article counts and article attention checks come from enabled extension contributions. Desktop and mobile admin navigation share registry-provided entries; Core retains Categories when Services is unavailable.

### Transfer and cross-feature references

- Services and Insights contribute export options and record import/export handlers through the extension registry. Core retains streaming, media collection, staged-file recovery and version-1 compatibility checks, including rejection when the owning extension is unavailable. Insights retains its legacy top-level article format, category linking and missing-media report; article evidence references resolve through its contribution.
- Imports currently reject files containing an unavailable add-on rather than silently dropping data. Preserve that behavior, transactional rollback, legacy transfer compatibility, pending category assignments and media reporting when moving transfer handlers behind extension interfaces.
- Services evidence can combine case studies and articles. The Services contribution must work without Insights, and the Insights contribution must not assume Services is installed. Existing category IDs and aliases remain Core-owned.

## Recommended first implementation slice

1. **Done:** Services schema, seed and category callbacks, and Insights schema, seed and article backfills run through the registered extensions in the existing transaction. In-memory initialization tests cover neither extension, each extension alone and both together. This tests registration, not a physically separate application artifact.
2. **Checked with limits:** An isolated production build succeeded with `src/modules/services` removed, its registration removed and `SERVICES_ADDON_ENABLED=false`. This is not a Core-only distribution: Services routes, UI and other service code were still present, Insights was installed, and runtime HTTP checks were blocked by the local environment.
3. Define a real distribution composition and move the remaining Services routes, UI and integrations into the add-on. Core now protects retained Services records during category deletion even when the extension is physically absent, including legacy tables without category links.
4. **Partly done:** Shared filter UI is Core-owned; Services contributes its public navigation ownership, footer links, category controls and content transfer. Migrate the remaining Services page and admin/navigation settings integrations in small slices, then repeat the physical-absence check.
5. Apply the same process to Insights, including the cross-module evidence and category cases, and verify both modules independently and together.

Do not publish the extracted domain utilities as the complete Core product. A full distribution also needs neutral first-run content, an allowlisted artifact and verified install/upgrade/transfer paths, as described in [core-packaging.md](core-packaging.md).
