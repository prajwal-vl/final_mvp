"""
Abstract base connector for all external tool integrations.

Zero-copy principle:
  Every connector MUST query the live API on every call.
  No caching, no storing of response content.
  Only metadata (IDs, names, timestamps, URLs) may be returned to the
  federated engine for aggregation.

  Connectors receive the user's original JWT token (user_context["original_token"])
  and should forward it to the external API so that all operations are
  executed with the user's own credentials and permissions.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional


class BaseConnector(ABC):
    """
    Pluggable connector interface.

    Each connector wraps the API of an external tool (Slack, Google Drive,
    Salesforce, Notion, Jira, etc.).

    To create a new connector:
      1. Subclass BaseConnector.
      2. Implement `name`, `search`, and `get_metadata`.
      3. Register it in ConnectorRegistry.
    """

    @abstractmethod
    async def search(
        self,
        query: str,
        user_context: Dict[str, Any],
        **kwargs: Any,
    ) -> List[Dict[str, Any]]:
        """
        Search the external tool with the given query.

        Args:
            query: Natural language query from the user.
            user_context: Dict with user_id, email, groups, original_token.
            **kwargs: Tool-specific scoping (channel_id, folder_id, etc.).

        Returns:
            List of metadata-only result items. Each item should contain:
              - id: str (resource identifier)
              - source: str (tool name, e.g., "slack")
              - summary: str (human-readable summary — NOT full content)
              - url: str (link to the original resource)
              - timestamp: str (ISO 8601)
        """
        ...

    @abstractmethod
    async def get_metadata(
        self,
        resource_id: str,
        user_context: Dict[str, Any],
    ) -> Optional[Dict[str, Any]]:
        """
        Fetch metadata for a specific resource.

        Returns metadata about the resource (name, type, timestamps,
        sharing info) WITHOUT fetching or returning the content body.
        """
        ...

    @property
    @abstractmethod
    def name(self) -> str:
        """Unique identifier for this connector (e.g., 'slack', 'google_drive')."""
        ...
