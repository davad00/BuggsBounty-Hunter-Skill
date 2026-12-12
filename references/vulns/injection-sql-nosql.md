# SQL and NoSQL injection

## Mechanism you must be able to explain
User input is concatenated into a query so that it changes the query's structure, not just its data. SQL: quote characters or operators break out of a string or numeric literal. NoSQL (MongoDB and similar): operators in JSON (`{"$ne": null}`, `$gt`, `$regex`, `$where`) or parsed query-string objects (`user[$ne]=x`) change matching logic. ORMs and query builders are vulnerable when raw fragments are used (`ORDER BY`, column names, `LIKE`, raw `WHERE`).

## Where to look
Search, sort and filter parameters, `id` fields, login forms, JSON bodies, headers (`X-Forwarded-For`, `User-Agent`, `Referer` logged to DB), cookies, GraphQL arguments, report/export builders, `ORDER BY` and column selectors, second-order input stored then used in a later query.

## How to confirm (non-destructive)
1. Syntax probe: `'`, `"`, `\`, `)`, and numeric tests (`1 AND 1=1` vs `1 AND 1=2`). Look for error differences, status changes, length and content differences.
2. Boolean-based: two requests differing only in a true/false condition produce stable, different responses. Repeat several times.
3. Time-based: `SLEEP(5)`, `pg_sleep(5)`, `WAITFOR DELAY '0:0:5'`, with a 0-second control. Account for network jitter by comparing multiple runs.
4. Error-based or UNION: retrieve harmless metadata (`@@version`, `version()`, `current_user`, `database()`), not user tables.
5. Identify the DBMS from behavior (comment syntax, functions, error strings). Payloads are DBMS-specific.
6. NoSQL: send operator payloads in JSON and in query-string form, compare to a normal request; test login bypass on your own account only.
7. Use sqlmap only after you have a confirmed injection point, with conservative settings (`--level 1 --risk 1`, no `--os-shell`, no `--dump`, respect rate limits and scope).

## Escalate and chain
Authentication bypass, data read from other tables (minimal proof), file read/write and command execution on some DBMS configurations (stacked queries, `xp_cmdshell`, `INTO OUTFILE`, `COPY ... PROGRAM`). Claim only what you demonstrated and what privileges the DB user has (shown by harmless queries).

## Legitimate impact claims
Which data is readable by the DB user, whether it is read-only or writable, and whether the injection is authenticated. One row of your own data is enough proof.

## False positives
- A single `'` produces a generic 500 that is not related to the DB (input validation error).
- Time differences caused by rate limiting or load.
- WAF block pages mistaken for injection behavior.
- Parameter echoed back with a quote and no query effect.

## Prior art

`node scripts/search-h1.mjs sql`, `references/data/h1-top-by-weakness/sql-injection.md`.

