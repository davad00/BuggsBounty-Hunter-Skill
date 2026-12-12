# Rebuild data

Node 18+. Work in an empty scratch folder.

1. Install the parquet reader: copy the hyparquet package into node_modules (npm i hyparquet, or unpack its tarball from the npm registry).
2. node <skill>/scripts/rebuild/fetch-dataset.mjs downloads the 3 parquet splits and writes full.json (52,743 rows). The HF rows API rate-limits at about 300 pages, so it is not used.
3. Download h1.csv: https://raw.githubusercontent.com/reddelexc/hackerone-reports/master/data.csv
4. From the same folder run node <skill>/scripts/rebuild/build.mjs and then node <skill>/scripts/rebuild/h1.mjs. They write into references/data/.

