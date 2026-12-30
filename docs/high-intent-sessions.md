# High-intent sessions, version 1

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

Sum recorded attention across repeat visits to the same path in one session. Signal totals can overlap. Intent is independent of reading depth. A visitor can go straight to the CV. A single article read, scroll depth, CV preview, download click or external redirect alone never qualifies.

High-intent rate divides qualifying sessions by eligible sessions. Subsequent enquiry rate divides qualifying sessions with a later contact_submission by qualifying sessions. Hide each rate below 20 denominator sessions. Count direct enquiries in total converted sessions even without prior intent. An accepted form establishes neither email delivery nor lead quality.

## Validation

The thresholds are hypotheses. Compare later enquiry rates by signal and audience over complete tracking periods. Check direct enquiries and manually assess enquiry quality before setting targets. Recorded order can differ from action order because attention arrives in batches. External CV hosting, older tracking without linked CV events, direct contact visits, off-site replies and cross-tab visits can understate intent. Time on a locked case study can overstate it. Avoid comparing periods with different signal coverage.
