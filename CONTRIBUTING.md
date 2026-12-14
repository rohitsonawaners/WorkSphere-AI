# Collaboration & Git Workflow

## Branches
- `main`: Stable, demo-ready branch.
- `develop`: Integration branch where feature PRs are merged.
- `feature/<module-name>`: Feature branches (e.g., `feature/p2-attendance`, `feature/p2-leave-ui`).
- `fix/<short-name>`: Bug fixes.

## Daily Workflow
```bash
git checkout develop
git pull origin develop
git checkout -b feature/p2-attendance

# Work in small, focused commits
git add .
git commit -m "feat(attendance): add daily check-in API"
git push -u origin feature/p2-attendance
```
Open a Pull Request on GitHub targeting `develop` (or `main` if working with a single-branch workflow).

## Team Rules
1. Never commit `.env` files, API keys, or database credentials. Update `.env.example` when adding new variables.
2. Run `npm test` and `npm run build` before opening a PR.
3. Keep PRs focused on one module at a time and split frontend/backend work across separate files to avoid merge conflicts.
4. Update `docs/API.md` whenever adding or modifying API endpoints.
