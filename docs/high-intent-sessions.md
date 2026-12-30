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

## Validation

The thresholds are hypotheses. Compare later enquiry rates by signal and audience over complete tracking periods. Check direct enquiries and manually assess enquiry quality before setting targets. Recorded order can differ from action order because attention arrives in batches. External CV hosting, older tracking without linked CV events, direct contact visits, off-site replies and cross-tab visits can understate intent. Time on a locked case study can overstate it. Avoid comparing periods with different signal coverage.
