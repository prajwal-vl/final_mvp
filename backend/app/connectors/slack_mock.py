"""
Mock Slack connector for demo and testing.

Zero-copy principle:
  This simulator creates fresh mock data on every call — nothing is stored.
  In production, replace with the real Slack API client:

  ```python
  import slack_sdk
  class SlackConnector(BaseConnector):
      async def search(self, query, user_context, **kwargs):
          client = slack_sdk.WebClient(token=user_context["original_token"])
          result = client.search_messages(query=query)
          return [
              {
                  "id": m["ts"],
                  "source": "slack",
                  "channel": m["channel"]["name"],
                  "user": m.get("user", ""),
                  "timestamp": m["ts"],
                  "summary": m.get("text", "")[:200],    # Truncated — metadata only
                  "url": m.get("permalink", ""),
              }
              for m in result["messages"]["matches"]
          ]
  ```
"""

from typing import Any, Dict, List, Optional

from .base import BaseConnector


class SlackMockConnector(BaseConnector):
    """Mock Slack connector that returns synthetic channel data."""

    @property
    def name(self) -> str:
        return "slack"

    async def search(
        self,
        query: str,
        user_context: Dict[str, Any],
        **kwargs: Any,
    ) -> List[Dict[str, Any]]:
        channel = kwargs.get("channel", "general")

        # ── Fresh mock data created per call (zero-copy) ───────────── #
        mock_data: Dict[str, List[Dict[str, Any]]] = {
            "general": [
                {
                    "id": "msg_1",
                    "source": "slack",
                    "channel": "general",
                    "user": "carol@example.com",
                    "timestamp": "2025-12-01T09:00:00Z",
                    "summary": "Q4 planning meeting scheduled for Dec 15",
                    "url": "https://mock-slack.slack.com/archives/general/msg_1",
                },
            ],
            "engineering": [
                {
                    "id": "msg_2",
                    "source": "slack",
                    "channel": "engineering",
                    "user": "dave@example.com",
                    "timestamp": "2025-12-01T10:30:00Z",
                    "summary": "New API deployment discussed — v2.3.1 rolled out to staging",
                    "url": "https://mock-slack.slack.com/archives/engineering/msg_2",
                },
            ],
            "random": [
                {
                    "id": "msg_3",
                    "source": "slack",
                    "channel": "random",
                    "user": "eve@example.com",
                    "timestamp": "2025-12-01T11:00:00Z",
                    "summary": "Office holiday party planning — poll attached",
                    "url": "https://mock-slack.slack.com/archives/random/msg_3",
                },
            ],
            "marketing": [
                {
                    "id": "msg_4",
                    "source": "slack",
                    "channel": "marketing",
                    "user": "frank@example.com",
                    "timestamp": "2025-12-01T12:00:00Z",
                    "summary": "Q1 campaign strategy brainstorm session notes",
                    "url": "https://mock-slack.slack.com/archives/marketing/msg_4",
                },
            ],
        }

        results = mock_data.get(channel, [])
        query_lower = query.lower()
        filtered = [r for r in results if query_lower in r["summary"].lower()]
        return filtered if filtered else results

    async def get_metadata(
        self,
        resource_id: str,
        user_context: Dict[str, Any],
    ) -> Optional[Dict[str, Any]]:
        mock_meta: Dict[str, Dict[str, Any]] = {
            "msg_1": {
                "id": "msg_1",
                "channel": "general",
                "user": "carol@example.com",
                "timestamp": "2025-12-01T09:00:00Z",
                "replies": 12,
            },
            "msg_2": {
                "id": "msg_2",
                "channel": "engineering",
                "user": "dave@example.com",
                "timestamp": "2025-12-01T10:30:00Z",
                "replies": 8,
            },
        }
        return mock_meta.get(resource_id)
