"""
Metadata crawler that populates the knowledge graph.

Zero-copy principle:
  This crawler extracts ONLY metadata: file names, owners, sharing groups,
  timestamps, resource types. It NEVER reads, stores, or processes the
  actual content of documents, messages, or records.

  Each data source connector should provide a `crawl_metadata()` method
  that returns entity metadata and relationships. The crawler adds those
  as nodes and edges to the graph.
"""

from typing import List

from .knowledge_graph import EdgeType, KnowledgeGraph, NodeType


class MetadataCrawler:
    """
    Populates the knowledge graph with metadata from data sources.

    To add a new data source:
      1. Implement a connector with a `crawl_metadata()` method.
      2. Call it from `crawl_all()` and add its entities to the graph.
    """

    def __init__(self, graph: KnowledgeGraph) -> None:
        self.graph = graph

    def populate_from_mock_data(self) -> None:
        """Seed the graph with mock metadata for demo and testing.

        In production, `crawl_all()` would iterate over real connectors
        and call their `crawl_metadata()` methods.
        """
        # ── Users ──────────────────────────────────────────────────── #
        self.graph.add_node(
            "user_1",
            NodeType.USER,
            {"name": "Alice", "email": "alice@example.com"},
        )
        self.graph.add_node(
            "user_2",
            NodeType.USER,
            {"name": "Bob", "email": "bob@example.com"},
        )
        self.graph.add_node(
            "alice",
            NodeType.USER,
            {"name": "Alice", "email": "alice@example.com"},
        )
        self.graph.add_node(
            "bob",
            NodeType.USER,
            {"name": "Bob", "email": "bob@example.com"},
        )

        # ── Groups ─────────────────────────────────────────────────── #
        self.graph.add_node(
            "group_engineering",
            NodeType.GROUP,
            {"name": "Engineering"},
        )
        self.graph.add_node(
            "group_marketing",
            NodeType.GROUP,
            {"name": "Marketing"},
        )
        self.graph.add_node(
            "group_all",
            NodeType.GROUP,
            {"name": "All Employees"},
        )

        # ── Group Memberships ──────────────────────────────────────── #
        self.graph.add_edge("user_1", "group_engineering", EdgeType.MEMBER_OF)
        self.graph.add_edge("user_1", "group_all", EdgeType.MEMBER_OF)
        self.graph.add_edge("alice", "group_engineering", EdgeType.MEMBER_OF)
        self.graph.add_edge("alice", "group_all", EdgeType.MEMBER_OF)
        self.graph.add_edge("user_2", "group_marketing", EdgeType.MEMBER_OF)
        self.graph.add_edge("user_2", "group_all", EdgeType.MEMBER_OF)
        self.graph.add_edge("bob", "group_marketing", EdgeType.MEMBER_OF)
        self.graph.add_edge("bob", "group_all", EdgeType.MEMBER_OF)

        # ── Slack Channels (metadata only) ─────────────────────────── #
        self.graph.add_node(
            "slack_general",
            NodeType.CHANNEL,
            {
                "name": "general",
                "tool": "slack",
                "topic": "Company-wide announcements",
            },
        )
        self.graph.add_node(
            "slack_engineering",
            NodeType.CHANNEL,
            {
                "name": "engineering",
                "tool": "slack",
                "topic": "Engineering discussions",
            },
        )
        self.graph.add_node(
            "slack_marketing",
            NodeType.CHANNEL,
            {
                "name": "marketing",
                "tool": "slack",
                "topic": "Marketing campaigns",
            },
        )
        self.graph.add_node(
            "slack_random",
            NodeType.CHANNEL,
            {
                "name": "random",
                "tool": "slack",
                "topic": "Water cooler chat",
            },
        )

        # Group → Channel access
        self.graph.add_edge("group_engineering", "slack_engineering", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_engineering", "slack_general", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_engineering", "slack_random", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_marketing", "slack_general", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_marketing", "slack_marketing", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_all", "slack_general", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_all", "slack_random", EdgeType.HAS_ACCESS)

        # ── Google Drive Folders (metadata only) ───────────────────── #
        self.graph.add_node(
            "drive_shared_docs",
            NodeType.FOLDER,
            {
                "name": "Shared Docs",
                "tool": "google_drive",
                "owner": "admin@example.com",
            },
        )
        self.graph.add_node(
            "drive_engineering_specs",
            NodeType.FOLDER,
            {
                "name": "Engineering Specs",
                "tool": "google_drive",
                "owner": "alice@example.com",
            },
        )
        self.graph.add_node(
            "drive_marketing_assets",
            NodeType.FOLDER,
            {
                "name": "Marketing Assets",
                "tool": "google_drive",
                "owner": "bob@example.com",
            },
        )

        # Group → Folder access
        self.graph.add_edge("group_engineering", "drive_shared_docs", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_engineering", "drive_engineering_specs", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_marketing", "drive_shared_docs", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_marketing", "drive_marketing_assets", EdgeType.HAS_ACCESS)
        self.graph.add_edge("group_all", "drive_shared_docs", EdgeType.HAS_ACCESS)

        # ── Documents (metadata pointers — NO content) ─────────────── #
        self.graph.add_node(
            "doc_1",
            NodeType.DOCUMENT,
            {
                "name": "Q4 Planning Doc",
                "tool": "google_drive",
                "location": "drive_engineering_specs",
                "updated_at": "2025-11-15T10:00:00Z",
                "owner": "alice@example.com",
            },
        )
        self.graph.add_node(
            "doc_2",
            NodeType.DOCUMENT,
            {
                "name": "Brand Guidelines 2025",
                "tool": "google_drive",
                "location": "drive_marketing_assets",
                "updated_at": "2025-10-20T14:30:00Z",
                "owner": "bob@example.com",
            },
        )

        # Folder → Document containment
        self.graph.add_edge("drive_engineering_specs", "doc_1", EdgeType.CONTAINS)
        self.graph.add_edge("drive_marketing_assets", "doc_2", EdgeType.CONTAINS)
        self.graph.add_edge("user_1", "doc_1", EdgeType.OWNS)
        self.graph.add_edge("user_2", "doc_2", EdgeType.OWNS)
