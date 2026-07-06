# Agent Governance - MicroCatalog

**Last Updated**: 2026-07-06
**Status**: Active
**Phase**: SaaS transformation (Freemium + ZarinPal) — see `docs/ROADMAP-FULL.md`

---

## Agent Guidelines

### Preferred Agent Profiles

- **subagent_general**: Backend API, frontend UI, database changes, features
- **subagent_explore**: Codebase exploration, research, pattern analysis
- **deep-review**: Architectural decisions, security-sensitive work
- **fast-fix**: Bug fixes, minor improvements

### Agent Working Directory

- **Base Path**: `/home/dev13/my-project/sites/hold/microcatalog`
- **Allowed Directories**: `backend/`, `frontend/`, `docs/`, `tests/`
- **Restricted Directories**: `.git/`, `node_modules/`, `.venv/`, `__pycache__`

### Key Constraints

- No global installs — project-local dependencies only
- All changes must pass tests and quality checks
- No hardcoded secrets
- Follow existing code patterns

---

## Decision Rules

### When to Use `subagent_general`

- Backend API implementation
- Frontend UI development
- Database schema changes
- Feature implementation
- Integration work

### When to Use `subagent_explore`

- Understanding architecture
- Researching implementation patterns
- Analyzing dependencies

### When to Use `deep-review`

- Major architectural decisions
- Database schema modifications
- Security-sensitive implementations

### When to Use `fast-fix`

- Simple bug fixes
- Minor UI improvements
- Documentation updates

---

## Execution Checklist

### Pre-Development

- [ ] Read relevant code
- [ ] Understand feature scope
- [ ] Check for simplicity
- [ ] Review implementation approach

### During Development

- [ ] Write/update tests
- [ ] Follow existing patterns
- [ ] Implement proper error handling

### Post-Development

- [ ] Run quality checks
- [ ] Run tests
- [ ] Verify functionality
- [ ] Update documentation

---

## Critical Rules

### NEVER

- Over-engineer solutions
- Add features outside scope
- Commit `.env` files or secrets
- Skip tests
- Ignore code quality
- Display sensitive information in outputs or logs
- Hardcode credentials in scripts or documentation

### ALWAYS

- Write tests
- Follow existing patterns
- Maintain code quality
- Protect sensitive information
- Use placeholders for sensitive data in documentation

---

## Quality Gates

### Must Pass Before Merge

- Backend tests passing
- Frontend lint/typecheck clean
- No regressions in existing features
- Deployed and verified on VPS

---

## Project Resources

### Key Files

- **Backend Config**: `backend/package.json`
- **Frontend Config**: `frontend/package.json`
- **Database**: Drizzle schema and migration files
- **Roadmap**: `docs/ROADMAP-FULL.md`
- **Environment**: `.env.production.example`

### Important Commands

- **Backend**: `pnpm dev:backend`
- **Frontend**: `pnpm dev:frontend`
- **Tests**: `pnpm test`
- **Lint**: `pnpm lint`
- **Deploy**: `pnpm deploy:production` (یا `./ops/deploy/push-and-deploy.sh --env production`)
- **Deploy guide**: `DEPLOY.md` — راهنمای VPS + دامنه + TLS
