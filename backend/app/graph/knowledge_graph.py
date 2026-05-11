"""
Metadata-only knowledge graph.

Zero-copy principle:
  This graph stores ONLY entity identifiers and their relationships (edges).
  No document content, no message text, no file bodies, no embeddings.
  Think of it as a lightweight "phone book" of your data sources:
  - Nodes: User, Group, Document, Channel, Folder, Record
  - Edges: MEMBER_OF, OWNS, CONTAINS, HAS_ACCESS, BELONGS_TO

The graph's purpose is to answer one question:
  "Given this user, which data sources/contexts should we query?"
"""

from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Set


class NodeType(str, Enum):
    USER = "user"
    GROUP = "group"
    DOCUMENT = "document"
    CHANNEL = "channel"
    FOLDER = "folder"
    RECORD = "record"


class EdgeType(str, Enum):
    MEMBER_OF = "member_of"
    OWNS = "owns"
    CONTAINS = "contains"
    HAS_ACCESS = "has_access"
    RELATED_TO = "related_to"
    BELONGS_TO = "belongs_to"


@dataclass
class Node:
    id: str
    type: NodeType
    properties: Dict[str, Any] = field(default_factory=dict)


@dataclass
class Edge:
    source: str
    target: str
    type: EdgeType
    properties: Dict[str, Any] = field(default_factory=dict)


class KnowledgeGraph:
    """
    In-memory implementation of the metadata knowledge graph using adjacency lists.

    For production, swap with Neo4jKnowledgeGraph (see below) which
    translates these operations to Cypher queries against Neo4j.
    """

    def __init__(self) -> None:
        self._nodes: Dict[str, Node] = {}
        self._edges: List[Edge] = []
        # Adjacency: {node_id: {edge_type: {neighbor_ids}}}
        self._adjacency: Dict[str, Dict[str, Set[str]]] = {}

    # ------------------------------------------------------------------ #
    # Mutation methods
    # ------------------------------------------------------------------ #

    def add_node(
        self,
        node_id: str,
        node_type: NodeType,
        properties: Optional[Dict[str, Any]] = None,
    ) -> Node:
        """Add or update a node (entity) in the graph."""
        node = Node(id=node_id, type=node_type, properties=properties or {})
        self._nodes[node_id] = node
        if node_id not in self._adjacency:
            self._adjacency[node_id] = {}
        return node

    def add_edge(
        self,
        source: str,
        target: str,
        edge_type: EdgeType,
        properties: Optional[Dict[str, Any]] = None,
    ) -> Edge:
        """Add a directed relationship between two nodes.

        For undirected queries, we mirror the edge in adjacency.
        """
        edge = Edge(
            source=source,
            target=target,
            type=edge_type,
            properties=properties or {},
        )
        self._edges.append(edge)

        # Mirror adjacency for efficient traversal in both directions
        if edge_type.value not in self._adjacency[source]:
            self._adjacency[source][edge_type.value] = set()
        self._adjacency[source][edge_type.value].add(target)

        if edge_type.value not in self._adjacency[target]:
            self._adjacency[target][edge_type.value] = set()
        self._adjacency[target][edge_type.value].add(source)

        return edge

    # ------------------------------------------------------------------ #
    # Query methods
    # ------------------------------------------------------------------ #

    def get_node(self, node_id: str) -> Optional[Node]:
        """Look up a node by its ID."""
        return self._nodes.get(node_id)

    def get_neighbors(
        self,
        node_id: str,
        edge_type: Optional[EdgeType] = None,
    ) -> List[str]:
        """Get all neighbor IDs for a node, optionally filtered by edge type."""
        if node_id not in self._adjacency:
            return []
        if edge_type:
            return list(self._adjacency[node_id].get(edge_type.value, set()))
        result: Set[str] = set()
        for neighbors in self._adjacency[node_id].values():
            result.update(neighbors)
        return list(result)

    def get_nodes_by_type(self, node_type: NodeType) -> List[Node]:
        """Get all nodes of a specific type."""
        return [n for n in self._nodes.values() if n.type == node_type]

    def find_connected_tools(self, user_id: str) -> List[Dict[str, Any]]:
        """
        Discover which tools and contexts are relevant for a given user.

        Traversal pattern:
          USER --MEMBER_OF--> GROUP --HAS_ACCESS--> {Channel, Folder, Document}

        This is a BFS from the user node, collecting all reachable resources.

        Returns a list of dicts with:
          - resource_id: str
          - resource_type: str
          - edge_type: str
          - properties: dict
        """
        resources: List[Dict[str, Any]] = []
        visited: Set[str] = set()
        to_visit: List[str] = [user_id]

        while to_visit:
            current = to_visit.pop(0)
            if current in visited:
                continue
            visited.add(current)

            node = self._nodes.get(current)
            if not node:
                continue

            for edge_type_str, neighbors in self._adjacency.get(current, {}).items():
                for neighbor_id in neighbors:
                    if neighbor_id not in visited:
                        to_visit.append(neighbor_id)
                    neighbor = self._nodes.get(neighbor_id)
                    if neighbor:
                        resources.append(
                            {
                                "resource_id": neighbor_id,
                                "resource_type": neighbor.type.value,
                                "edge_type": edge_type_str,
                                "properties": neighbor.properties,
                            }
                        )

        return resources


class Neo4jKnowledgeGraph(KnowledgeGraph):
    """
    Extension point for Neo4j-backed graph.

    To use, override the query methods to execute Cypher statements
    via the neo4j Python driver:

    ```python
    from neo4j import GraphDatabase

    class Neo4jGraph(Neo4jKnowledgeGraph):
        def __init__(self, uri, user, password):
            self.driver = GraphDatabase.driver(uri, auth=(user, password))

        async def find_connected_tools(self, user_id):
            async with self.driver.session() as session:
                result = await session.run("""
                    MATCH (u:USER {id: $user_id})-[:MEMBER_OF]->(g:GROUP)-[:HAS_ACCESS]->(r)
                    RETURN r.id AS resource_id, r.type AS resource_type,
                           r.properties AS properties
                """, user_id=user_id)
                return [dict(r) for r in await result.fetch()]
    ```
    """

    pass
