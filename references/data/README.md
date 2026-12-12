> These files are generated locally by `node scripts/setup-data.mjs` and are not committed to the repository. Sources are third-party, so they are downloaded rather than redistributed.

# Data folder

| File | What it is | Source |
|---|---|---|
| `h1-reports.csv` | 15,316 disclosed HackerOne reports: program, title, link, upvotes, bounty, weakness | github.com/reddelexc/hackerone-reports `data.csv` |
| `h1-index.md`, `h1-top-by-weakness/*.md` | Top 50 per weakness by bounty, then upvotes | derived from the CSV |
| `writeup-links.md` | 4,259 titled links to writeups and resources, grouped by keyword (about 4,000 categorised, the rest in "Other writeups") | mined from bugbounty-hunter-v1 |
| `tools-from-dataset.md` | 467 GitHub tool repos with descriptions | mined from bugbounty-hunter-v1 |
| `dataset-clean.jsonl` | 4,042 writeup excerpts that passed a junk filter (`id` as `split:row`, `prompt`, `text`) | bugbounty-hunter-v1 |

## About bugbounty-hunter-v1 (huggingface.co/datasets/0xn0cta/bugbounty-hunter-v1)

All three splits were downloaded from the parquet files: train 42,194, validation 5,274, test 5,275, total 52,743 rows, matching the dataset card.

What the data is: templated questions ("How do you exploit {topic}?", about 35 templates across about 60 topics, 2,586 distinct questions) paired with a slice of a scraped web page. Some rows hold a writeup split across the `user` field (start) and the `assistant` field (continuation).

What was measured by script over all 52,743 rows:
- 72.1% of answers match patterns for CSS, JavaScript, JSON-LD or tracking script.
- 3.4% of answers are more than 10% non-ASCII (binary garbage).
- Only 4,042 rows survived the cleaning filter below.

What was read by hand: about 20 rows, from the first sample and the 15 matches shown after filtering. In those, the answer text did not answer the question that was asked. Do not rely on this as a statement about every row.

The dataset's reliable value is the writeup and tool links inside the text, plus the topic list. Do not treat any answer text as technical guidance.

## How the cleaned subset was made
A row is kept when its text (the `user` tail plus the `assistant` text) is at least 300 characters, has no CSS/JS/JSON-LD/tracking patterns, is under 3% non-ASCII, and mentions a security term (payload, exploit, bypass, vulnerab, injection, XSS, IDOR, SSRF, CSRF, RCE, bounty, attacker, CVE). It is deduplicated on the first 120 characters. Excerpts are often truncated mid-article. Text from some sources contains mojibake.

## Rebuild
Run `node scripts/setup-data.mjs` (or see `scripts/rebuild/README.md` for the manual steps).

## Licenses and use
The dataset card states MIT, but the content is scraped third-party writeups. Use the links to read the originals. Do not republish excerpts as your own work.
