"""
Mock Google Drive connector for demo and testing.

Zero-copy principle:
  Fresh mock data on every call — no stored content.
  Real implementation pattern shown in the class docstring.
"""

from typing import Any, Dict, List, Optional

from .base import BaseConnector


class GoogleDriveMockConnector(BaseConnector):
    """
    Mock Google Drive connector.

    Real implementation (install google-api-python-client):
    ```python
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    class GoogleDriveConnector(BaseConnector):
        async def search(self, query, user_context, **kwargs):
            creds = Credentials(token=user_context["original_token"])
            service = build("drive", "v3", credentials=creds, cache_discovery=False)
            results = service.files().list(
                q=f"name contains '{query}'",
                fields="files(id, name, mimeType, modifiedTime, owners)",
            ).execute()
            return [
                {
                    "id": f["id"],
                    "source": "google_drive",
                    "name": f["name"],
                    "mimeType": f["mimeType"],
                    "timestamp": f["modifiedTime"],
                    "owner": f["owners"][0]["emailAddress"],
                    # NO file content fetched or returned
                }
                for f in results.get("files", [])
            ]
    ```
    """

    @property
    def name(self) -> str:
        return "google_drive"

    async def search(
        self,
        query: str,
        user_context: Dict[str, Any],
        **kwargs: Any,
    ) -> List[Dict[str, Any]]:
        folder = kwargs.get("folder", "shared_docs")

        # ── Fresh mock data per call (zero-copy) ───────────────────── #
        mock_files: Dict[str, List[Dict[str, Any]]] = {
            "shared_docs": [
                {
                    "id": "file_1",
                    "source": "google_drive",
                    "name": "Company Overview",
                    "mimeType": "application/pdf",
                    "owner": "admin@example.com",
                    "timestamp": "2025-11-01T08:00:00Z",
                    "size": "2.4 MB",
                    "url": "https://mock-drive.google.com/file_1",
                },
                {
                    "id": "file_2",
                    "source": "google_drive",
                    "name": "IT Security Policy",
                    "mimeType": "application/pdf",
                    "owner": "admin@example.com",
                    "timestamp": "2025-10-15T12:00:00Z",
                    "size": "1.1 MB",
                    "url": "https://mock-drive.google.com/file_2",
                },
            ],
            "engineering_specs": [
                {
                    "id": "file_3",
                    "source": "google_drive",
                    "name": "Q4 Planning Doc",
                    "mimeType": "application/vnd.google-apps.document",
                    "owner": "alice@example.com",
                    "timestamp": "2025-11-15T10:00:00Z",
                    "size": "45 KB",
                    "url": "https://mock-drive.google.com/file_3",
                },
                {
                    "id": "file_4",
                    "source": "google_drive",
                    "name": "Architecture Overview",
                    "mimeType": "application/vnd.google-apps.document",
                    "owner": "alice@example.com",
                    "timestamp": "2025-09-20T16:00:00Z",
                    "size": "3.2 MB",
                    "url": "https://mock-drive.google.com/file_4",
                },
            ],
            "marketing_assets": [
                {
                    "id": "file_5",
                    "source": "google_drive",
                    "name": "Brand Guidelines 2025",
                    "mimeType": "application/vnd.google-apps.document",
                    "owner": "bob@example.com",
                    "timestamp": "2025-10-20T14:30:00Z",
                    "size": "8.7 MB",
                    "url": "https://mock-drive.google.com/file_5",
                },
            ],
        }

        results = mock_files.get(folder, [])
        query_lower = query.lower()
        filtered = [f for f in results if query_lower in f["name"].lower()]
        return filtered if filtered else results

    async def get_metadata(
        self,
        resource_id: str,
        user_context: Dict[str, Any],
    ) -> Optional[Dict[str, Any]]:
        all_files: Dict[str, Dict[str, Any]] = {
            "file_1": {
                "id": "file_1",
                "name": "Company Overview",
                "owner": "admin@example.com",
                "version": 3,
            },
            "file_3": {
                "id": "file_3",
                "name": "Q4 Planning Doc",
                "owner": "alice@example.com",
                "version": 12,
            },
        }
        return all_files.get(resource_id)
