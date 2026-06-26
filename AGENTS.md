# Agent Governance - MicroCatalog

**Last Updated**: 2026-06-24
**Status**: ✅ Active
**Phase**: MVP foundation and backend baseline development

---

## 🤖 Agent Guidelines

### Preferred Agent Profiles

- **subagent_general**: Use for general development tasks requiring write access
- **subagent_explore**: Use for codebase exploration and research
- **deep-review**: Use for complex architectural decisions
- **fast-fix**: Use for quick bug fixes and small feature additions

### Agent Working Directory

- **Base Path**: `/home/dev13/my-project/sites/hold/microcatalog`
- **Allowed Directories**: `backend/`, `frontend/`, `docs/`, `tests/`
- **Restricted Directories**: `.git/`, `node_modules/`, `.venv/`, `__pycache__`

### Key Constraints

- **MVP Focus**: Keep implementation simple and focused
- **No Global Installs**: Use project-local dependencies only
- **Testing Required**: All changes must pass tests
- **Code Quality**: Must pass quality checks
- **Security First**: No hardcoded secrets

---

## 🚦 Decision Rules

### When to Use `subagent_general`

- Backend API implementation
- Frontend UI development
- Database schema changes
- Feature implementation
- Integration work

### When to Use `subagent_explore`

- Understanding MVP architecture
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

## 📋 Execution Checklist

### Pre-Development

- [ ] Read relevant code
- [ ] Understand MVP scope
- [ ] Check for simplicity
- [ ] Review implementation approach

### During Development

- [ ] Keep implementation simple
- [ ] Write/update tests
- [ ] Follow MVP patterns
- [ ] Implement proper error handling

### Post-Development

- [ ] Run quality checks
- [ ] Run tests
- [ ] Verify MVP functionality
- [ ] Update documentation

---

## 🚨 Critical Rules

### NEVER

- Over-engineer solutions
- Add features outside MVP scope
- Commit `.env` files or secrets
- Skip tests
- Ignore code quality

### ALWAYS

- Keep implementation simple
- Focus on MVP completion
- Write tests
- Follow existing patterns
- Maintain code quality

---

## 📊 Quality Gates

### Must Pass Before Merge

- ✅ Backend tests passing
- ✅ Frontend tests passing
- ✅ Code quality checks
- ✅ Linting clean
- ✅ Type checking clean

---

## 🆘 Troubleshooting

### Build Failures

```bash
# Clear caches
rm -rf node_modules .venv

# Reinstall dependencies
pnpm install
```

---

## 📚 Project-Specific Resources

### Key Files

- **Backend Config**: `backend/package.json`
- **Frontend Config**: `frontend/package.json`
- **Database**: Drizzle schema and migration files
- **Environment**: `.env.example`

### Important Commands

- **Backend**: `pnpm dev:backend`
- **Frontend**: `pnpm dev:frontend`
- **Tests**: `pnpm test`
- **Lint**: `pnpm lint`

---

_This governance document ensures focused MVP development for the MicroCatalog project._
