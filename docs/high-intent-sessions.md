# High-intent sessions, version 2

The portfolio helps visitors decide whether to work with the author. The primary goal is a professional connection. Reading supports that decision. This measures portfolio visits, independently of how buyers use the admin product.

## Metric choice

Compare counts per rolling 30 days. These are judgement scores from 1 (weak) to 5 (strong), pending validation.

| Candidate | Visitor value | Clarity | Predictive potential | Actionable | Measurable | Resistant to inflation |
| --- | --- | --- | --- | --- | --- | --- |
| High-intent sessions | 4 | 4 | 4 | 5 | 4 | 4 |
| Sessions with an accepted enquiry | 5 | 5 | 2 | 3 | 4 | 4 |
| Page views | 1 | 2 | 1 | 2 | 5 | 1 |

Use high-intent sessions to estimate active evaluation. Enquiries are a separate outcome. Extra navigation steps can inflate views.

## Counting

Use the dashboard period and audience, defaulting to 30 days and likely human plus uncertain. Count each eligible tab session started in the period once. New tracking starts a new session after 30 idle minutes. Exclude automated traffic and signed-in admin activity. Report pre-v2 sessions separately as missing coverage.

Any one of these signals qualifies before the first accepted enquiry, or at any point if there is no enquiry. Use recorded event ID order, including within a second.

| Signal | Exact rule | What the portfolio owner can improve |
| --- | --- | --- |
| CV served | A linked cv_served action for a standard or personalised PDF | CV relevance and access |
| Contact considered | A contact_cta action followed by at least 10 recorded active seconds on /contact | Clarity of the invitation and contact page |
| Work compared | At least 60 recorded active seconds on each of two distinct case study paths | Case study relevance and discovery of related work |
| Case study unlocked | A server-confirmed case_unlock action after a correct password | Access to private work |

Only fresh unlocks count. Failed attempts and remembered access never qualify. Signed access lasts up to 30 days. Subsequent tracked visits on that browser can show the label even without revisiting the study. A label describes a credential, not a verified person. Analytics stores a keyed reference and resolves the current label in admin. Removing the password removes its label from historical journeys. Old anonymous cookies do not identify a password.

Sum recorded attention across repeat visits to the same path in one session. Signal totals can overlap. Intent is independent of reading depth. A visitor can go straight to the CV. A single article read, scroll depth, CV preview, download click or external redirect alone never qualifies.

High-intent rate divides qualifying sessions by eligible sessions. Subsequent enquiry rate divides qualifying sessions with a later contact_submission by qualifying sessions. Hide each rate below 20 denominator sessions. Count direct enquiries in total converted sessions even without prior intent. An accepted form establishes neither email delivery nor lead quality.

## Content effectiveness

Apply the dashboard audience and session-start window first. Find the earliest qualifying event in the full session before selecting content groups or paginating. Order events by database ID, including events in the same second. The qualifying page is the page that served the PDF, Contact when it reaches the attention threshold, or the second distinct case study to reach the study threshold.

| Page metric | Count once per session and page |
| --- | --- |
| Eligible views | A version 2 or newer session with a recorded page view on this path |
| High-intent sessions | An eligible view anywhere in a session that qualified, including after qualification |
| Direct intent | The first qualifying event occurred here after a recorded view of the page |
| Assisted intent | The page was viewed before the first qualifying event on a different page |
| Intent contribution rate | Direct plus assisted intent divided by eligible views. Withhold below 20 eligible views |
| Direct enquiry or PDF | The first accepted enquiry or first successful CV PDF response occurred here. Each outcome is independent and can be recorded without a page view |
| Assisted enquiry or PDF | A recorded view preceded the first event for that outcome on another page |
| Onward exploration | A different path was viewed later in the session. This measure also supports older page-view records |

Example: an article precedes a CV response on About, then a case study precedes an enquiry on Contact. The article assists intent, the PDF and the enquiry. About receives direct intent and PDF credit and assists the enquiry. The case study appears in a high-intent session and assists only the enquiry. Contact receives direct enquiry credit.

Direct and assisted credit are mutually exclusive per page, session and outcome. Multiple pages can assist the same outcome. Never sum page counts to estimate unique sessions. Missing views, delayed events and unlinked actions limit attribution. These sequences establish timing, not causation.

## Visitor journey stages

Each journey receives the first matching stage in this table. A journey is a tab session with at least one recorded page. The stage is separate from the audience classification and the stored engagement level.

| Priority | Stage | Rule |
| --- | --- | --- |
| 1 | Enquiry | At least one accepted contact submission, with or without prior intent |
| 2 | High intent | At least one of the four qualifying signals above, with no accepted enquiry |
| 3 | Meaningful engagement | Stored engagement level is engaged or deep, with no higher stage |
| 4 | General browsing | Remaining journeys, including visited and explored |

Stages count journeys once. Keep the first qualifying signal, page, time and distinct qualifying signals even when an enquiry takes priority. Count an enquiry after intent only when the first qualifying event preceded the first accepted enquiry. A direct enquiry can skip earlier stages. Do not treat a browsing or engaged stage as evidence of abandonment.

Use the same audience, session start window and report cutoff as the intent overview. Calculate from the full recorded history for the selected journeys before truncating display lists. Pre-v2 journeys retain their recorded engagement and any accepted enquiry, with intent marked unavailable. Remembered password access alone never qualifies.

The high-intent overview includes journeys that later converted. To compare counts, include both high-intent journeys and enquiry journeys with prior intent across all pages of results. The overview can also include sessions without a recorded page.

## Journey filters

Stage matches the highest recorded stage. Signal matches any qualifying signal, including a later signal before the first accepted enquiry. Select any number of tags. Match any selected value within each group and require both groups to match. All clears only its own group. For example, select Enquiry received and Case study unlocked to find enquiries preceded by a fresh unlock. To include all sessions with that signal, leave the stage at All.

Filters apply only to visitor journeys. Count matching sessions once before pagination and keep the selected audience and period.

## Drop-off analysis

Use all sessions started in the selected period and audience with measurement version 2 or later. Use the same event order and qualification rules as the overview. Journey pagination and tags do not limit this calculation.

A session is complete after at least 30 minutes without recorded activity, measured from the server's last seen time. Count more recent sessions separately as active. Exclude them from both sides of each rate and from last-page and last-signal counts. This is an inactivity estimate. Late events can change the result.

- High intent without enquiry counts completed sessions that qualified and had no accepted contact submission in the same session.
- Contact without enquiry counts completed sessions with a recorded /contact page view and no accepted submission. A click alone does not count. A view gives no evidence that the visitor started the form.
- Divide each count by all completed sessions in its own group, including those with an enquiry. Show counts alone below 20 completed sessions per group. Count repeat visits once per session. Report the overlap separately and never add the two counts together.

For completed high-intent sessions without an enquiry, assign one last page and one last signal independently by recorded event ID. Use the final page view, or unknown if none was recorded. Use the most recent successful CV delivery, fresh unlock, Contact attention threshold crossing or second distinct study qualification. Repeat deliveries and fresh unlocks count for ordering. Remembered access does not qualify. Each breakdown sums to the same number of sessions.

These measures describe the last recorded activity. They cannot establish why a visitor left. A CV download can itself be a successful outcome. Off-site contact and enquiries in another session are outside this attribution.

## Conversion attribution

Use the same audience, session start period and tracking coverage as Professional interest. Include active sessions, so rates can change as more events arrive. Report older sessions separately as excluded. Count one conversion at the first accepted contact_submission in a tracked tab session, independent of email delivery. The overview counts accepted forms and can therefore show a higher number. Do not link activity across tabs, password labels or later visits.

For each of the four signals, count sessions that recorded it before conversion, or by the report time for unconverted sessions. Divide converted sessions with that signal by all sessions with that signal. Apply the same calculation overall, with intent and without intent. Suppress each rate below 20 sessions in its own denominator.

Each signal can receive credit once per converted session. These counts overlap. First and last credit go separately to the earliest and latest qualifying events by recorded ID. Each of these two distributions sums to conversions with prior intent. One event can receive both credits. Repeated CV deliveries and fresh unlocks can change last credit.

Assign each eligible converted session to exactly one path.

| Path | Prior engaged content | Prior high intent |
| --- | --- | --- |
| Direct | No | No |
| Content only | Yes | No |
| Intent only | No | Yes |
| Content and intent | Yes | Yes |

For content, reconstruct each non-Contact page's engagement from events before the first enquiry. Apply the same engaged or deep thresholds used by the tracker, including stored extension rules. Repeat visits contribute to that page. A page view alone or activity spread across several pages below their thresholds does not qualify. Contact attention can qualify as intent independently.

Direct means no qualifying activity was recorded before submission. It says nothing about the referral source. Delayed event delivery can affect attribution. These associations cannot show that an action caused an enquiry.

## Conversion funnel

Use the same eligible sessions, first accepted enquiry and event order as conversion attribution. Count total reach independently for sessions, engaged content, high intent and enquiries. Reach can increase between steps because visitors can skip steps. Never infer drop-off by subtracting adjacent reach counts.

| Step entered | Advanced | Skipped ahead |
| --- | --- | --- |
| Session started | Content engagement before intent or enquiry | Intent first, or a direct enquiry |
| Content engagement first | High intent before enquiry | Enquiry without prior intent |
| High intent, by any route | Accepted enquiry | None |

Use the first qualifying signal. Content must meet the page engagement threshold strictly before that signal to enter the engagement step. If the same event establishes both milestones, intent takes precedence. Later engagement before enquiry counts toward content reach and attribution without moving the session backwards. Contact page activity alone does not count as content engagement.

A session with no further milestone remains pending at its furthest step until 30 minutes of inactivity. It then counts as dropped at that step only. A drop describes recorded activity and cannot establish why a session ended.

For each step, resolved sessions equal entries minus pending sessions. Divide advanced, skipped and dropped counts separately by resolved sessions. These three rates sum to 100% before rounding. Suppress rates below 20 resolved sessions at that step. Overall enquiry rate uses all eligible sessions, including active sessions, as in conversion attribution.

All enquiries reconcile to direct enquiries plus enquiries after engagement without intent plus enquiries after intent. Journey tags and pagination do not affect these totals.

## Time to conversion

Use one observation per eligible session with an accepted enquiry. Summarise all conversions and each of the four attribution paths separately. Stop at the first submission in recorded event ID order, even when events share a timestamp. Use the same reporting cutoff, period and audience as the funnel.

- Elapsed seconds run from the recorded tab session start to the first accepted submission, including pauses. Same-second submissions count as zero. Missing or negative intervals are excluded only from elapsed time. Report the number of timed sessions.
- Active seconds sum attention recorded before submission across all pages, including Contact. The tracker batches attention. Late samples are excluded, and recorded seconds may differ from elapsed time. Keep both measurements independent.
- Page views count every recorded view, including returns and Contact. Distinct pages count each viewed path once. An action alone does not establish a page view.
- Engaged pages count distinct non-Contact paths that met their content engagement threshold before submission, including engagement after intent. Use only the full pre-enquiry totals, never the additional pre-intent snapshot. Rank these paths by converted sessions, counting each session once per path. Several pages can contribute to one session.

Use medians to limit the effect of unusually long visits. Average the middle pair for even samples. An empty sample has no median. Include zero recorded attention, views or engaged pages in their respective medians and report how many sessions had evidence for each. Missing activity can reflect tracking gaps. The rankings describe associations and cannot establish causation.

## Acquisition attribution

The unit is a tracked tab session. Use engagement_sessions.source for acquisition, the same start period and audience as the other dashboard reports, and one channel per session. The separate legacy unique-view report deduplicates by content and visitor for 30 days and cannot supply session totals.

### Audit findings

The former browser trackers used different referrer rules. Substring tests could mislabel unrelated domains. They ignored campaign tags and reused the document referrer after inactivity. A server-side action could arrive before the first page view and permanently assign Direct. The analytics request's Referer generally identifies the current site page, so it is unsuitable for recovering a missing external referrer.

### Entry rules

Record the first browser source for a session. Preserve it across navigation, reloads and later campaign links in that tab. A server-only action starts with Source unavailable until a valid browser batch supplies evidence. Rejected or replayed batches cannot change the source. A new session after 30 idle minutes in an open document starts Direct. A fresh external landing can supply a new source.

| Channel | Evidence |
| --- | --- |
| Campaign | A non-empty utm_source, utm_medium or utm_campaign on entry, unless the referrer is internal. Use the first value for each key. Recognised sources take priority over email or social medium labels. Other tags receive Campaign · Other. |
| LinkedIn | Untagged linkedin.com or lnkd.in referrals, including subdomains. |
| Search | Recognised Google, Bing, DuckDuckGo, Yahoo Search, Ecosia or Brave Search hosts. The list in acquisition.ts is explicit. Other domains remain referrals. |
| Referral | Another valid external hostname. Strip www, path, query and fragment. |
| Direct | No external evidence, including internal navigation, withheld referrers and untagged links from apps. This does not prove someone typed the URL. |
| Unknown | Missing browser evidence, malformed sources or historical Other sources. |

Campaign labels identify broad sources only. Never send raw UTM values, campaign names or referrer URLs in the source field. A tagged LinkedIn link counts once under Campaign with the label Campaign · LinkedIn. A referrer alone cannot prove whether a visit was paid. Source data is a browser-supplied estimate.

Classify historical labels and hostnames at read time with acquisitionChannel. Preserve previously stored Direct labels. Missing campaign and referrer data cannot be reconstructed. Do not infer a source across tabs or from a password label.

### Source performance

Group selected sessions by normalised source and by channel. These are two views of the same sessions. Sum the underlying counts before calculating channel or overall rates. Order rows by session count, then by name. Keep Direct, unknown and tagged sources separate.

| Metric | Counting rule |
| --- | --- |
| Engagement rate | Sessions classified engaged or deep divided by all selected sessions, including older tracking. Count deep sessions separately as a subset. |
| High-intent rate | Sessions that qualified before the first enquiry divided by eligible sessions. |
| Conversion rate | Eligible sessions with at least one accepted enquiry divided by eligible sessions. |
| Subsequent enquiry rate | Qualified sessions followed by an enquiry divided by high-intent sessions. |
| Enquiries | All linked accepted forms, including repeated submissions. |
| CV downloads | Successful linked PDF deliveries. Exclude clicks, redirects and previews. Delivery cannot confirm that someone saved the file. |
| Case study unlocks | Fresh successful case-study unlocks. Exclude remembered access. |

Eligibility requires measurement version 2 or later for intent and conversion. Include ongoing sessions. Each rate needs 20 sessions in its own denominator. Keep raw counts for smaller samples.

For downloads and unlocks, return both the action count and the number of sessions with at least one such action. Count actions up to the report time, including those after an enquiry. Only earlier actions can contribute to the first enquiry. Unlinked events have no source attribution.

### Geographic performance

Use the same sessions, action counts and rate definitions as source performance. Combine all sources for each recorded country or territory before calculating rates. Use the first valid location supplied by the hosting provider for a session. Treat it as an estimate of the connection location. It cannot establish a visitor's residence or nationality.

Normalise UK to GB. Keep missing, invalid, aggregate and ambiguous obsolete codes in a separate unavailable group with counts only. Never infer country from language or referral domain. Known and unavailable session counts must sum to the selected audience. Country coverage is the share with a usable location, shown only for at least 20 selected sessions.

Order countries by session count, then name. Retain small counts and withhold each rate until its own denominator reaches 20 within that country, audience and period. For example, 20 tracked sessions can support an engagement rate while only 3 high-intent sessions cannot support a subsequent enquiry rate. A missing rate is not zero. The threshold limits volatility but does not establish a statistically significant difference. Avoid ranking countries by conversion rate or treating unknown locations as a country.

## Period comparisons

Use one report time at UTC second precision and the same audience in both windows. A day is 24 hours. For 7, 30 or 90 days, compare the rolling period ending at report time with the immediately preceding period of equal length. Include a session starting exactly at the shared boundary only in the current period. Include the report second and exclude future starts. All time has no comparison.

Require evidence of tracking at or before the earlier start. Check each aligned 24-hour interval across both windows for at least one likely-human or uncertain session start anywhere on the site. Do not use bot traffic as evidence. An empty interval makes coverage unverified and suppresses comparisons, even if traffic was simply quiet. Recorded activity cannot rule out shorter outages. This conservative check can suppress long-range comparisons on low-traffic sites.

Require a single measurement version across the selected audience in both windows. Historical schemas with no version field use a single legacy rule set. A new metric also needs a comparable definition and known coverage in both windows. Missing history must never become a zero baseline.

- Require at least 20 selected sessions in each window. Keep raw totals when comparison is unavailable.
- For counts, require at least 20 occurrences in each window. Report the difference divided by the previous count as a percentage. Never divide by zero.
- For rates, require at least 20 observations in each rate's own denominator in both windows, including within any segment. Subtract the previous rate from the current rate and express the result in percentage points. Zero successes with sufficient observations is a measured zero.
- Calculate before rounding. A missing comparison differs from a measured zero change. These thresholds do not establish statistical significance.

### Performance trends

Group sessions by their start time. Attribute linked activity through the report time to that same session, even when an action falls in the next interval. Use the source report's count and eligibility rules. Current sessions can still acquire activity. These reports describe session cohorts, not the dates of individual events.

Provide aligned rolling 24-hour points for both windows of a 7, 30 or 90 day selection. Include starts at the report second in the last current point. For all time use UTC calendar months from the first tracked month, including the partial first and current months. Do not compare all time with another period.

A point without selected sessions is a gap. A point with sessions and no recorded actions retains its zero counts. Apply the sample minimum separately to every point's rates. Recalculate period rates from summed counts, never from averages of daily percentages. Keep period values and suppress changes when comparison checks fail.

### Individual content, channel and source trends

Use the same windows and coverage checks for each segment. Include items seen in either period, even if they fall outside the displayed rankings. Apply the session minimum again within each segment. Missing days in a segment leave gaps in its series. Only site-wide gaps block coverage.

Normalise the original session source before grouping by source and channel. Each session belongs to one source and one channel. Derive rates from pooled counts.

Identify a page by its recorded type and page key. Use the latest recorded title. Include articles, case studies and registered detail types such as services. Count engagement on that page once per session. For intent, enquiries and CV downloads, require a recorded view under version 2 or later before the first corresponding milestone. Credit a direct contribution on the same page and an assist on an earlier page. Divide their sum by eligible viewing sessions. Count successful unlocks on the case study separately from distinct unlocking sessions. Several pages can contribute to one outcome, so do not sum page contributions to estimate site totals.

## Actionable insight rules

Stage 8.1 defines eligibility only. Keep the raw reports available even when no suggestion qualifies. The following thresholds are initial product choices. Review them against actual enquiry outcomes before adjusting them.

Use a common report time, date range and audience. Require Stage 7 comparison coverage even for peer comparisons. Exclude all time and uncertain-only selections. Describe combined data as sessions including uncertain traffic. Require equivalent tracking for the specific metric and full availability of the subject over the period being assessed. When a publication date, access change or tracking change makes coverage uncertain, leave metricCovered false.

Count distinct tab sessions, never actions or people. Use the full inventory, independent of table pagination. For pages, use the median number of sessions per other comparable page to assess reach. Compare against at least two other pages of the same type with equivalent access and tracking. Pool their sessions once per session, excluding sessions that visited the subject. Use at least 20 subject sessions and 40 reference sessions. For time comparisons use 20 completed sessions in each period.

| Candidate | Evidence required | Suggested investigation |
| --- | --- | --- |
| Weak engagement | At least 1.5 times median reach and engagement at least 10 percentage points below peers | Check the opening and whether it meets the expectation set by the link |
| Underexposed content | At most half median reach and engagement at least 10 points above peers | Review internal links and placement |
| Enquiry contribution | Share of eligible viewing sessions that preceded a first accepted enquiry at least 5 points above peers in both periods | Review the page and the routes that lead to it |
| High-intent drop-off | Share of completed high-intent sessions without an enquiry at least 10 points above the preceding period | Review final pages and routes to Contact |
| Contact drop-off | Share of completed Contact sessions without an enquiry at least 10 points above the preceding period | Check form errors and the information requested |
| Valuable source | Identifiable source with at most 20% of eligible sessions and a high-intent rate at least 10 points above remaining eligible traffic | Inspect the referring link or campaign |

For engagement, count sessions engaged or deep on the relevant pages. For enquiries, count direct and assisted contributions once per session, after the page view. For drop-off, remove active sessions from both samples before evaluation. Missing enquiries do not prove abandonment. Exclude unidentifiable source labels from recommendations.

Require five successes in the higher-rate group and five non-successes in the lower-rate group. Require non-overlapping 95% Wilson intervals for the two rates. Apply all checks before rounding. This screens out noisy differences. Repeated visits, many comparisons and overlapping periods across successive reports prevent interpreting the result as a guarantee or proof of cause. Do not show a confidence score. Each future suggestion must provide the observation, both counts and denominators, the comparison basis and one action to investigate.

### Content opportunities

Use the enabled extensions' published inventories and published case studies. Exclude unfinished case studies, drafts, scheduled content before release, and category-only entries. Separate password-protected studies from public studies. Each page must have two comparable peers. Include fully observed pages with zero sessions in the reach median. For the pooled engagement rate, a session that engaged with several peers contributes one success. Exclude the entire session from that reference if it also visited the subject. Reach uses each page's own distinct session count before that exclusion.

Availability observation starts at database upgrade or insertion. A change to the URL, publication status, access mode, schedule or service eligibility restarts observation. The recorded extension re-enable time and scheduled release also restrict the usable period. The platform cannot reconstruct earlier access history. A title edit preserves observation. Enquiry comparisons require the same eligible inventory across both periods, with a recorded page view before the first accepted submission for credit. A page visited after the enquiry still counts as a view but receives no credit.

The read-only calculation returns qualifying pages with their evidence. It does not save findings or modify the dashboard.

### Conversion opportunities

Compare the share of completed sessions without an accepted enquiry with the preceding equal period. Run two independent checks, one for sessions that qualified as high intent and one for sessions with a Contact page view. A click alone does not qualify as a view. Use the same 30-minute inactivity cutoff at report time for both periods. Assign later actions to the session's start period, including an enquiry after the period boundary.

Each group needs 20 completed sessions in each period. Apply the shared coverage, event-count and interval checks and require an increase of at least 10 percentage points. Return both periods' counts and the overlap of high-intent and Contact sessions without an enquiry. Never add the findings together. Use them to investigate the route to Contact or the form experience. They do not establish that someone tried to submit the form or that the visit failed.

### Acquisition opportunities

Compare each normalised source with all other eligible sessions in the selected period. Remove the source's eligible and high-intent counts from the corresponding totals before calculating the reference rate. Use the preceding period only to check tracking coverage. Apply the same audience and qualification rules as Acquisition effectiveness. Count a qualifying session once, regardless of how many signals it recorded before the first enquiry.

Only recommend identifiable sources. Direct, unknown sources and Campaign · Other remain in the benchmark but cannot receive recommendations. Keep tagged and untagged visits separate. Pool aliases before checking thresholds.

Require at least 20 eligible sessions for the source and 40 for the remaining traffic. The source can account for at most 20% of eligible traffic. Its high-intent rate must exceed the remaining traffic's rate by at least 10 percentage points and pass the shared event and interval checks. Return the source's share of eligible sessions and its share of all high-intent sessions alongside the underlying counts. Order findings by the largest percentage-point difference first. These associations suggest where to investigate distribution. They cannot establish the effect of increasing traffic or spending more.

### Dashboard prioritisation

Display the first three qualifying findings below Engagement overview. Keep additional findings in a disclosure. Keep the panel visible. Explain unavailable comparisons and show both period counts when collecting evidence. If comparisons ran but no finding qualified, state that no opportunity met the thresholds. The period and audience apply to all findings. Journey filters and content pagination do not change them.

Prioritise increases in drop-off, then repeated enquiry contributions, then engagement gaps, then acquisition opportunities. Within each tier sort by absolute percentage-point difference, then subject sample size, then a stable identifier. This is an editorial order for investigation, not an estimate of financial impact. Provide one observation, supporting counts and rates, and a suggested action with a link for each finding.

## Validation

### Stage 9.1 — Do qualifying sessions lead to more recorded enquiries?

Use this policy for analysis only. Keep the four version 2 triggers, tracking, dashboard counts and qualification thresholds unchanged. The outcome is the first accepted contact form submission in the same tab session. Delivery, lead quality, offline contact and commercial outcomes require separate evidence.

1. Use the same selected audience and session-start periods as the overview, before journey filters or pagination. Use one report cutoff for both periods. Count only eligible sessions with at least 30 minutes of inactivity by that cutoff. Exclude active sessions from both groups, even if they have enquired. Assign a completed session to its start period even when its later events cross the boundary.
2. Use intentTimeline and order by event ID. Only triggers strictly before the first accepted enquiry count. Without an enquiry, use all recorded triggers up to the cutoff. Count a session once per comparison, regardless of repeated actions or submissions.
3. Compare any qualifying signal against none. For each individual signal compare sessions with it against all other eligible completed sessions without it, including those with other signals. A direct enquiry counts as a conversion in the group without the signal. Never use all sessions as a reference that includes the signal group.
4. A session can contribute to several individual analyses. Do not sum them or assign exclusive credit. For combinations, use the exact set of distinct pre-enquiry signals and compare against the remaining sessions. Treat combinations as exploratory.
5. Divide converted sessions by completed sessions in each group. Report counts even if the rate is unavailable. Withhold a rate below 20 sessions or for missing signal coverage. A measured zero is valid. Never substitute zero for missing history.

### Evidence required for a directional finding

Use a selected 7, 30 or 90 day window and its immediately preceding equal window. Require verified coverage for the specific trigger and enquiry in both periods, unchanged measurement rules and no unverified days. A version number alone cannot establish the start of tracking for a later addition such as unlocks. If coverage is unknown, withhold the finding. All-time and uncertain-only results are descriptive. Keep combined and likely-human results separate and label conclusions for their own audience.

Apply these initial thresholds independently in **each** period.

| Check | Minimum |
| --- | --- |
| Completed sessions with signal | 20 |
| Completed sessions without signal | 40 |
| Sessions with an accepted enquiry across both groups | 10 |
| Absolute difference in unrounded enquiry rates | 2 percentage points |
| Separation | The two 95% Wilson score intervals must not overlap or touch |

Report higher or lower only when both periods pass in the same direction. Otherwise retain the reason for withholding a conclusion. Insufficient evidence does not establish equal rates. These are conservative reporting choices, not a formal significance test. Repeated visitors, multiple comparisons, differing time to act and the proximity of Contact to submission can influence the comparison. Do not infer causation, individual intent or revenue. Never change qualification automatically.

The policy lives in src/lib/intentValidation.ts. Review these thresholds against real enquiry volume before using the results to change the metric.

### Stage 9.2 — Subsequent enquiry rates by signal

The readIntentEnquiryRates function returns current and previous counts, fractional rates and a comparison decision per signal. Each denominator contains completed eligible sessions. The numerator counts sessions in that group with an accepted enquiry. In the signal group the event order guarantees the enquiry followed qualification. The reference group includes direct enquiries and sessions that qualified on other signals alone.

There is no deployment history for individual events. Use the earliest recorded non-automated event under the current measurement version as conservative evidence of availability. Require an accepted enquiry and the relevant event by the start of each window. Use a served PDF, a successful case-study unlock, case-study attention, or both a Contact CTA and Contact attention. This can withhold a rate when tracking was available but unused. It cannot detect every interruption. Also check site-wide daily activity and audience measurement consistency separately for each window.

Missing coverage suppresses both rates in the affected window. The 20-session display threshold applies to each group independently. A previous gap can block a finding while leaving a covered current rate visible. All-time has no fixed start and returns counts only. The calculation reads existing events and does not update the dashboard.

### Stage 9.3 — Combinations of signals

Evaluate all six pairs, four triples and the set of four. Count each completed session in at most one exact combination. Ignore repeats, signal order and events after the first enquiry. Compare each set with every other eligible completed session, including direct enquiries, single signals and larger sets. Require coverage of all four signals and enquiries to distinguish absence from missing tracking.

Keep counts and the validation decision for every set. Rank only sets with a higher subsequent enquiry rate that passes Stage 9.1 in both periods. Subtract the reference rate from the combination rate in each period and use the smaller percentage-point difference as the score. Equal scores have equal weight. An empty ranking means no combination met the evidence requirements.

This is exploratory. Each set has a different reference group. Testing eleven sets can produce chance findings, and the ranking cannot establish that the leading combination outperforms the others in a direct comparison or predicts future behaviour.

### Stage 9.4 — Manual enquiry review

Record one current decision per accepted submission. Unreviewed is the default and can be restored. Exclude unreviewed records from quality judgements. A relevant request fits the offer. An irrelevant request does not fit or is spam. Qualified means a suitable opportunity with an agreed next step. Converted means a confirmed engagement or job. A converted enquiry is distinct from the dashboard's existing form conversion.

Review submitted and failed notifications alike. Unblock a blocked message before review. Changing a decision neither sends a notification nor changes the recorded analytics events. No historical session links are inferred from names, email addresses or timestamps.

### Stage 9.5 — Attribution in Conversion effectiveness

Store the server-generated event key on the accepted submission only when the same session recorded that Contact submission. The key is unique and cannot be reassigned. Missing analytics, admin activity and honeypot requests leave the submission unlinked. No contact details enter the signal reports.

Use the first accepted enquiry per completed eligible session. A subsequent form cannot replace the first decision, even after deletion. Reclassification updates the quality breakdown on the next dashboard read. Missing or deleted submissions count as unlinked when an event exists. Forms with no tracked event remain outside session reporting. Review decisions never change signal qualification or historical form conversion counts.

The thresholds are hypotheses. Compare later enquiry rates by signal and audience over complete tracking periods. Check direct enquiries and manually assess enquiry quality before setting targets. Recorded order can differ from action order because attention arrives in batches. External CV hosting, older tracking without linked CV events, direct contact visits, off-site replies and cross-tab visits can understate intent. Time on a locked case study can overstate it. Avoid comparing periods with different signal coverage.
