"""
Federated Query Engine — the core of Athene AI.

Zero-copy principle:
  This engine coordinates queries across multiple live data sources.
  It NEVER touches, caches, or stores document content. It only:
    1. Resolves which tools/contexts are relevant via the knowledge graph.
    2. Checks real-time permissions via the PermissionProxy.
    3. Forwards the query to each relevant connector's live API.
    4. Passes the user's original JWT token so connectors authenticate
       as the user, preserving downstream permission models.

Permission-aware design:
  Every connector call includes the user's original token. If a resource
  is not accessible to the user, the connector's API will return an
  authorization error — no server-side filtering is needed (though
  PermissionProxy provides an additional safeguard layer).
"""

from typing import Any, Dict, List

from ..auth.permission_proxy import PermissionProxy
from ..connectors.registry import ConnectorRegistry
from ..graph.knowledge_graph import KnowledgeGraph
from .aggregator import ResultAggregator


class FederatedQueryEngine:
    """
    Coordinates multi-source federated queries.

    Usage:
        engine = FederatedQueryEngine(graph, permission_proxy)
        results = await engine.query("Q4 planning", user_context)
    """

    def __init__(
        self,
        graph: KnowledgeGraph,
        permission_proxy: PermissionProxy,
    ) -> None:
        self.graph = graph
        self.permission_proxy = permission_proxy
        self.connectors = ConnectorRegistry()
        self.aggregator = ResultAggregator()

    async def query(
        self,
        query_text: str,
        user_context: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Execute a federated query across all relevant data sources.

        Steps:
          1. Consult the metadata graph to find relevant tools/contexts.
          2. For each discovered resource, check the user's permission.
          3. Call each connector's search with appropriate scoping.
          4. Aggregate and return results.

        Args:
            query_text: The user's natural language query.
            user_context: Decoded JWT payload with user_id, groups, etc.

        Returns:
            Dict with 'results' (list) and 'sources_queried' (list).
        """
        # ── Step 1: Discover relevant resources from the graph ─────── #
        connected_resources = self.graph.find_connected_tools(
            user_context["user_id"]
        )

        # Group resources by tool (connector name)
        tool_map: Dict[str, List[Dict[str, Any]]] = {}
        for resource in connected_resources:
            tool_name = resource.get("properties", {}).get("tool", "")
            if tool_name:
                tool_map.setdefault(tool_name, []).append(resource)

        # ── Step 2: Query each connector live (zero-copy) ──────────── #
        results: List[Dict[str, Any]] = []
        sources_queried: List[str] = []

        for tool_name, resources in tool_map.items():
            try:
                connector = self.connectors.get(tool_name)
            except KeyError:
                continue  # No connector for this tool — skip

            sources_queried.append(tool_name)

            # The resource properties tell us the scoping parameter.
            # E.g., for Slack channels → channel name; for Drive → folder name.
            scoping_key = self._resolve_scoping_key(tool_name)

            for resource in resources:
                resource_type = resource["resource_type"]
                resource_id = resource["resource_id"]
                resource_props = resource.get("properties", {})

                # ── Permission check (real-time) ─────────────────── #
                permitted = await self.permission_proxy.check_permissions(
                    user_id=user_context["user_id"],
                    resource_type=resource_type,
                    resource_id=resource_id,
                )
                if not permitted:
                    continue

                # ── Query the live API ────────────────────────────── #
                scope_value = resource_props.get(
                    scoping_key,
                    resource_props.get("name", resource_id),
                )
                try:
                    connector_results = await connector.search(
                        query=query_text,
                        user_context=user_context,
                        **{scoping_key: scope_value},
                    )
                    for r in connector_results:
                        r["source"] = tool_name
                        r["scope"] = scope_value
                    results.extend(connector_results)
                except Exception as exc:
                    results.append(
                        {
                            "source": tool_name,
                            "scope": scope_value,
                            "error": str(exc),
                            "summary": f"Error querying {tool_name}/{scope_value}: {exc}",
                        }
                    )

        # ── Step 3: Aggregate results ──────────────────────────────── #
        aggregated = self.aggregator.aggregate(results)

        return {
            "results": aggregated,
            "sources_queried": sources_queried,
        }

    @staticmethod
    def _resolve_scoping_key(tool_name: str) -> str:
        """Map tool names to their scoping parameter names.

        This maps the graph's property names to the connector kwargs.
        """
        mapping = {
            "slack": "channel",
            "google_drive": "folder",
        }
        return mapping.get(tool_name, "scope")
