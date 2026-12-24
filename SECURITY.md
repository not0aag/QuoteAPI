# Security

Report vulnerabilities privately to the repository owner. Do not open a public issue for an unpatched security problem.

API keys are hashed at rest. Demo keys in `.env.example` are for local development and must be rotated in any public deployment. Set `API_KEY_PEPPER` in production.
