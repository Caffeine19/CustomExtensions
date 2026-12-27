# Xiaomi MiMo Usage Changelog

## [Token Plan API] - {PR_MERGE_DATE}

- Fetch usage from the official MiMo Token Plan API using a dedicated `tp-` API key — no cookie needed (see the [MiMo API docs](https://mimo.mi.com/docs/en-US/api/asset/credits-get)).
- Show the plan code, credit quota, billing-period reset time and auto-renew status when using the API.
- Fix the cookie fallback endpoint (the old `platform.xiaomimimo.com` URL returned 404; the console API now lives on `mimo.mi.com/platform`).
