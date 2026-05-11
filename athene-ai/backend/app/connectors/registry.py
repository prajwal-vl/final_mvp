"""
Central registry for all connectors.

The registry is a singleton that auto-registers built-in connectors
and provides methods to add new ones.

To add a new real connector:
  1. Create a class inheriting BaseConnector.
  2. Import it in this module.
  3. Call `registry.register(MyConnector())`.
"""

from typing import Dict

from .base import BaseConnector
from .slack_mock import SlackMockConnector
from .google_drive_mock import GoogleDriveMockConnector


class ConnectorRegistry:
    """
    Singleton registry of all available data-source connectors.
    """

    _instance: "ConnectorRegistry | None" = None

    def __new__(cls) -> "ConnectorRegistry":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._connectors: Dict[str, BaseConnector] = {}
            cls._instance._register_defaults()
        return cls._instance

    def _register_defaults(self) -> None:
        """Register built-in connectors."""
        self.register(SlackMockConnector())
        self.register(GoogleDriveMockConnector())

    def register(self, connector: BaseConnector) -> None:
        """Register a new connector by its name."""
        self._connectors[connector.name] = connector

    def get(self, name: str) -> BaseConnector:
        """Get a connector by name."""
        if name not in self._connectors:
            raise KeyError(
                f"Connector '{name}' not found. "
                f"Available: {list(self._connectors.keys())}"
            )
        return self._connectors[name]

    def list_available(self) -> Dict[str, str]:
        """List all registered connectors with their class names."""
        return {
            name: type(conn).__name__
            for name, conn in self._connectors.items()
        }
