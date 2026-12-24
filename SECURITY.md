# Security

Report vulnerabilities privately to the repository owner. Do not open a public issue for an unpatched security problem.

API keys are hashed at rest. Local demo keys are generated at seed time and written to `data/demo-keys.local.json`, which is gitignored. Set `API_KEY_PEPPER` in production.
