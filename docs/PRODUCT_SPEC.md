# Product specification

RESET supports a personal transformation program with private user accounts. A user configures a start date, duration, timezone, units, daily routines, goals and enabled modules. The daily view combines program progress, scheduled routines, pinned metrics, weekly completion, recent entries, workout plans and an optional note.

The generic parameter engine provides editable kinds, options, validation bounds, aggregations, schedule days, reminders and historical rule versions. Calendar dates remain editable. An unrecorded day and a day with an explicit zero are separate states.

The dedicated views support sleep and naps, smoking events and baseline-based savings, manual phone usage, body measurements and workout sets, nutrition totals and meals, a reading library, care inventory, private behavior and journaling. The analytics view reports deterministic statistics from available entries without predicting or attributing outcomes.

A personal-data backup includes the profile, tracking definitions, rules, observations and domain records in JSON v1. CSV contains both tracking entries and lifestyle records. Photo uploads use a private bucket with expiring links. A JSON v2 backup includes private photos and can restore them in addition to the v1 data. Identical imports to the same photo category and date are deduplicated. The app shell has an offline fallback for navigation and requires connectivity to read and write personal data.

Weekly and monthly check-ins use the last chosen weekday within each interval. The target interval controls aggregation separately. Weekday overrides apply to daily targets. A paused parameter retains observations and historical completion states.

The reading library associates each cover with a specific book. The manual current page controls the bookmark and progress bar. Session totals count session pages and durations. Nutrition calculations prefer the user's manual daily total when supplied and otherwise use the detailed meals for that metric and date.
