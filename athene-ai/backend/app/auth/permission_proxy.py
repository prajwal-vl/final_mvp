"""
Permission proxy enforcing real-time access control.

Zero-copy principle: Permissions are checked in real-time at query time.
No permission data is ever cached or persisted. Each request independently
validates access against the identity provider.

Design pattern:
  - Base PermissionProxy class provides demo in-memory implementation.
  - Subclass and override `check_permissions` to integrate with
    Okta, Auth0, Azure AD, or any SCIM/OAuth2-compliant IdP.
  - The user's original JWT token is passed through so the IdP can
    evaluate the request in the context of the user's full session.
"""

from typing import Any, Dict, List, Optional


class PermissionProxy:
    """
    Real-time permission checker.

    Override `check_permissions` for production identity provider integration.
    The demo implementation uses an in-memory permission map.
    """

    def __init__(self) -> None:
        # Demo in-memory permission map.
        # Structure: {user_id: {resource_type: [resource_ids]}}
        self._demo_permissions: Dict[str, Dict[str, List[str]]] = {
            "user_1": {
                "slack_channel": ["general", "engineering", "random"],
                "drive_folder": ["shared_docs", "engineering_specs"],
            },
            "user_2": {
                "slack_channel": ["general", "marketing"],
                "drive_folder": ["marketing_assets"],
            },
            "alice": {
                "slack_channel": ["general", "engineering", "random"],
                "drive_folder": ["shared_docs", "engineering_specs"],
            },
            "bob": {
                "slack_channel": ["general", "marketing"],
                "drive_folder": ["marketing_assets"],
            },
        }

    async def check_permissions(
        self,
        user_id: str,
        resource_type: str,
        resource_id: str,
        action: str = "read",
    ) -> bool:
        """
        Check if a user has permission to access a specific resource.

        To integrate with a real identity provider (Okta, Auth0, etc.),
        replace the in-memory lookup with an API call:

        ```python
        import httpx
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"https://{your_okta_domain}/oauth2/v1/authorize",
                headers={"Authorization": f"Bearer {user_token}"},
                json={"resource": resource_id, "action": action}
            )
            return resp.status_code == 200
        ```
        """
        user_perms = self._demo_permissions.get(user_id, {})
        allowed_resources = user_perms.get(resource_type, [])
        return resource_id in allowed_resources

    async def filter_permitted(
        self,
        user_id: str,
        resource_type: str,
        resource_ids: List[str],
    ) -> List[str]:
        """Filter a list of resource IDs to only those the user can access."""
        permitted: List[str] = []
        for rid in resource_ids:
            if await self.check_permissions(user_id, resource_type, rid):
                permitted.append(rid)
        return permitted

    async def get_permitted_resources(
        self,
        user_id: str,
        resource_type: str,
    ) -> List[str]:
        """Return all resource IDs of a given type that the user can access."""
        user_perms = self._demo_permissions.get(user_id, {})
        return user_perms.get(resource_type, [])


class OktaPermissionProxy(PermissionProxy):
    """
    Example of extending PermissionProxy for Okta/Auth0 integration.

    ```python
    # In app/main.py, replace the default proxy:
    # from .auth.permission_proxy import OktaPermissionProxy
    # permission_proxy = OktaPermissionProxy()
    ```

    This class shows the extension pattern. Uncomment and implement
    the actual API call for production use.
    """

    async def check_permissions(
        self,
        user_id: str,
        resource_type: str,
        resource_id: str,
        action: str = "read",
    ) -> bool:
        """
        Real IdP permission check.

        Steps:
        1. Extract the user's access token (passed via user_context).
        2. Call the IdP's authorization endpoint with the resource and action.
        3. Return the boolean result.
        """
        # import httpx
        # async with httpx.AsyncClient() as client:
        #     resp = await client.post(
        #         "https://your-okta-domain.okta.com/oauth2/v1/authorize",
        #         headers={"Authorization": f"Bearer {user_token}"},
        #         json={
        #             "resource": f"{resource_type}:{resource_id}",
        #             "action": action,
        #         },
        #     )
        #     return resp.status_code == 200
        raise NotImplementedError(
            "Replace with real IdP integration. "
            "See class docstring for details."
        )
