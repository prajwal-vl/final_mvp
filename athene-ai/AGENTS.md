# Athene AI — AGENTS.md

This file contains metadata and conventions for AI agents working on this project.

## Conventions

- **Testing**: Use `pytest` from the `backend/` directory with `python -m pytest tests/ -v`
- **Linting**: Use `ruff check .` from the `backend/` directory
- **Type checking**: Use `mypy app/` from the `backend/` directory
- **Code style**: Follow PEP 8, use type hints throughout
- **Dependency management**: Update `backend/requirements.txt` when adding new dependencies
- **Zero-copy**: Never store document content, message text, or file bodies. Only metadata.
- **Permissions**: Always pass `user_context["original_token"]` to connector calls
- **Async**: Use `async/await` for all I/O operations (API calls, DB queries)

## Key Design Decisions

1. **In-memory graph by default**: No Neo4j required for demo. Swap to Neo4jKnowledgeGraph for production.
2. **Permission proxy pattern**: All permission checks go through PermissionProxy. Mock for demo, real IdP for production.
3. **Connector registry**: Singleton pattern. All connectors auto-register on import.
4. **JWT carries user identity and groups**: The token payload must include `sub`, `email`, `name`, `groups`, and `roles`.
