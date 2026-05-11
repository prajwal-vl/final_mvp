# Athene AI — Zero-Copy Federated Query Engine

Athene AI is an open-source enterprise AI platform built on four core principles:

1. **Zero-Copy Architecture** — Query original data sources in real-time. Never store or cache document content.
2. **Permission-Aware Federated Search** — Every query carries the user's original JWT. Results are filtered by real-time permissions from the identity provider.
3. **Metadata-Only Knowledge Graph** — A lightweight graph storing only entity relationships (users, groups, resources). No document text, no embeddings.
4. **Multi-LLM Router** — Supports OpenAI, Anthropic, and local models (Ollama) with configurable routing.

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│                        Client                           │
│  (Frontend UI / curl / any HTTP client)                  │
└─────────────────────┬────────────────────────────────────┘
                      │ POST /api/v1/query {query, jwt}
                      ▼
┌──────────────────────────────────────────────────────────┐
│                   Athene Backend (FastAPI)                │
│                                                          │
│  ┌──────────┐   ┌──────────────┐   ┌──────────────────┐ │
│  │  JWT     │   │  Permission  │   │  Knowledge       │ │
│  │  Decoder │──▶│  Proxy       │   │  Graph           │ │
│  └──────────┘   └──────┬───────┘   │  (Metadata only)  │ │
│                        │           └────────┬─────────┘ │
│                        ▼                    │            │
│  ┌──────────────────────────────────────────┘            │
│  │  Federated Query Engine                                │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐              │
│  │  │ Slack    │ │ Google   │ │Salesforce│  ...          │
│  │  │Connector │ │ Drive    │ │Connector │              │
│  │  │          │ │Connector │ │          │              │
│  │  └──────────┘ └──────────┘ └──────────┘              │
│  └─────────────────────┬────────────────────────────────┘ │
│                        ▼                                  │
│  ┌──────────────────────────────────────────────────┐     │
│  │           LLM Router                             │     │
│  │  ┌────────┐  ┌──────────┐  ┌────────┐  ┌─────┐  │     │
│  │  │ OpenAI │  │ Anthropic│  │ Ollama │  │Mock │  │     │
│  │  └────────┘  └──────────┘  └────────┘  └─────┘  │     │
│  └──────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────┘
```

**Data Flow:**
1. Client sends query + JWT → FastAPI endpoint
2. JWT is decoded → user identity (sub, email, groups)
3. Knowledge Graph is consulted → finds relevant tools/contexts based on user's group memberships and resource access
4. Permission Proxy checks real-time access → filters resources by user's permissions
5. Federated Engine queries each relevant connector's live API using the user's original token
6. Results are aggregated (metadata only — no document content stored)
7. Optional: LLM Router synthesizes results into a natural-language answer
8. Response returned to client — nothing persisted

## Quick Start

### Prerequisites
- Python 3.11+
- Docker & Docker Compose (optional, for containerized run)

### Run with Docker (recommended)

```bash
docker compose up --build
```

This starts:
- Backend API at `http://localhost:8000`
- Frontend UI at `http://localhost:8080`

### Run without Docker

```bash
# Backend
cd backend
python -m venv venv
venv\Scripts\activate     # Windows
# source venv/bin/activate  # Mac/Linux
pip install -r requirements.txt
python -m app.main

# Frontend (separate terminal)
# Serve frontend directory with any HTTP server
```

### Generate a Test JWT

```bash
cd scripts
pip install pyjwt
python generate_jwt.py
# Output: A valid JWT token for user_1 (Alice)
```

### Test the API

```bash
# Generate a token first
$token = python scripts\generate_jwt.py --compact

# Query the API
$body = @{query="Q4 planning";jwt=$token} | ConvertTo-Json
Invoke-RestMethod -Uri http://localhost:8000/api/v1/query -Method Post -Body $body -ContentType "application/json"
```

Or open the frontend at `http://localhost:8080` and use the UI.

## Project Structure

```
athene-ai/
├── backend/
│   ├── app/
│   │   ├── auth/           # JWT decoding, Permission Proxy
│   │   ├── federated/      # Query engine & result aggregator
│   │   ├── graph/          # Metadata knowledge graph & crawler
│   │   ├── connectors/     # Pluggable data source connectors
│   │   ├── llm/            # Multi-LLM router
│   │   ├── api/            # REST endpoints
│   │   ├── models/         # Pydantic schemas
│   │   ├── config.py       # Settings (env-based)
│   │   └── main.py         # FastAPI app entry point
│   ├── tests/              # Unit tests
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/               # Testing UI
│   ├── index.html
│   ├── app.js
│   └── style.css
├── scripts/                # Utility scripts
│   ├── generate_jwt.py
│   └── seed_graph.py
├── docker-compose.yml
├── run.sh
├── AGENTS.md
└── LICENSE
```

## Configuration

All configuration is via environment variables with prefix `ATHENE_`:

| Variable                | Default            | Description                          |
|------------------------|--------------------|--------------------------------------|
| `ATHENE_JWT_SECRET`    | `athene-demo-secret`| Secret key for JWT verification       |
| `ATHENE_JWT_ALGORITHM` | `HS256`            | JWT signing algorithm                 |
| `ATHENE_LLM_PROVIDER`  | `mock`             | LLM provider: openai, anthropic, ollama, mock |
| `ATHENE_OPENAI_API_KEY`| ``                 | OpenAI API key                        |
| `ATHENE_ANTHROPIC_API_KEY`| ``              | Anthropic API key                     |
| `ATHENE_OLLAMA_BASE_URL`| `http://localhost:11434` | Ollama server URL              |
| `ATHENE_OLLAMA_MODEL`  | `llama2`           | Ollama model name                     |

## How to Extend

### Add a New Connector

1. Create `backend/app/connectors/my_tool.py`:

```python
from .base import BaseConnector

class MyToolConnector(BaseConnector):
    @property
    def name(self) -> str:
        return "my_tool"

    async def search(self, query, user_context, **kwargs):
        # Use user_context["original_token"] to call the tool's API
        # Return metadata-only results
        pass

    async def get_metadata(self, resource_id, user_context):
        pass
```

2. Register in `connectors/registry.py`:

```python
from .my_tool import MyToolConnector
self.register(MyToolConnector())
```

3. Add metadata for the connector to the crawler in `graph/crawler.py`

### Integrate a Real Identity Provider

Subclass `PermissionProxy` in `auth/permission_proxy.py`:

```python
class OktaPermissionProxy(PermissionProxy):
    async def check_permissions(self, user_id, resource_type, resource_id, action="read"):
        # Call Okta /authz endpoint with the user's original token
        ...
```

Update `app/main.py` to use your subclass.

### Use Neo4j Instead of In-Memory Graph

Subclass `KnowledgeGraph` in `graph/knowledge_graph.py` and override methods to use Cypher queries. See the `Neo4jKnowledgeGraph` example class.

## Testing

```bash
cd backend
pip install -r requirements.txt
python -m pytest tests/ -v
```

## License

Apache 2.0
