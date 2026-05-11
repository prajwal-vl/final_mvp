"""
Athene AI — Zero-Copy Federated Query Engine

Entry point for the FastAPI application.

Architecture:
  - Every request is authenticated via JWT.
  - JWT identity is used to query the knowledge graph for relevant data sources.
  - Permission Proxy enforces real-time access control.
  - Federated Engine queries live APIs (never cached content).
  - LLM Router optionally synthesizes results.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .api.query import router as query_router
from .api.admin import router as admin_router
from .graph.crawler import MetadataCrawler
from .graph.knowledge_graph import KnowledgeGraph


# Global state — initialized once at startup
class AppState:
    graph: KnowledgeGraph
    crawler: MetadataCrawler


state = AppState()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize services on startup, clean up on shutdown."""
    # Initialize in-memory knowledge graph
    state.graph = KnowledgeGraph()
    state.crawler = MetadataCrawler(state.graph)
    state.crawler.populate_from_mock_data()

    yield

    # No cleanup needed for in-memory graph
    # If using Neo4j, close driver connection here


app = FastAPI(
    title="Athene AI",
    description="Zero-Copy Federated Query Engine with Permission-Aware Search",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow frontend to access API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(query_router, prefix="/api/v1", tags=["Query"])
app.include_router(admin_router, prefix="/api/v1/admin", tags=["Admin"])


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "ok", "service": "athene-ai", "version": "1.0.0"}
