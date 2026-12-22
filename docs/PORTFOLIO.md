# Personal AI Lab: project summary

A browser-only workspace I use to manage projects, follow tech news and run my job search. It is plain JavaScript (ES modules) with no runtime dependencies and no backend for the main app. Data stays in the browser and moves between devices as a JSON backup.

## Career Lab

Job posts are scattered and CV claims are easy to overstate. Career Lab collects posts, compares each one with what my repositories actually contain, and tracks applications.

- **Collects** posts from eight public job APIs and feeds, plus pasted text, HTML and schema.org `JobPosting` data. Duplicates across platforms are merged.
- **Screens and scores** with fixed rules and editable weights. Every score lists its parts and what is missing. It measures overlap with my profile, not the chance of being hired.
- **Checks evidence** by reading imports, configuration and tests in GitHub repositories. A package that is only declared does not count.
- **Builds CV versions** from facts on file and blocks export while a skill, number or project has no source.
- **Never sends anything.** It opens a mail draft after I approve the recipient and text.

An LLM is optional. When used, its input is fenced as untrusted data and its output is validated against a schema. Retries, timeouts and hourly calls are capped. The API adapters are tested against mocked responses only.

## Engineering notes

- Domain logic is pure functions, separate from rendering, covered by unit tests with Node's test runner.
- Playwright runs the full flow at four screen widths, including script-injection attempts, prompt injection in a job post, and a backup-and-restore round trip.
- Stored data is versioned. Older backups gain defaults, and data from a newer version is left untouched.

## Limits

Single user, one browser at a time, no sync, and roughly 5 MB of storage. Skill detection uses a fixed keyword list. This is a personal tool, not a hosted product.
