"""
JWT decoding and user identity extraction.

Zero-copy principle: We decode the JWT to extract identity information,
but we NEVER store or cache the token or its payload beyond the request
lifecycle. The original token is preserved in user_context["original_token"]
so it can be forwarded to downstream data source APIs (federated queries
execute with the user's original credentials).
"""

from typing import Any, Dict

import jwt

from ..config import settings


class JWTDecoder:
    """
    Decodes and validates JWT tokens.

    Expected token payload:
    {
        "sub": "user_1",           # User ID
        "email": "alice@example.com",
        "name": "Alice",
        "groups": ["engineering", "all_employees"],
        "roles": ["engineer"]
    }
    """

    def decode(self, token: str) -> Dict[str, Any]:
        """
        Decode a JWT token and return user identity.

        Raises PermissionError if the token is invalid or expired.
        """
        try:
            payload = jwt.decode(
                token,
                settings.jwt_secret,
                algorithms=[settings.jwt_algorithm],
            )

            user_context = {
                "user_id": payload.get("sub"),
                "email": payload.get("email"),
                "name": payload.get("name"),
                "groups": payload.get("groups", []),
                "roles": payload.get("roles", []),
                # Preserve the original token so connectors can forward it
                # to external APIs (zero-copy: we never store it permanently).
                "original_token": token,
            }
            return user_context

        except jwt.ExpiredSignatureError:
            raise PermissionError("Token has expired")
        except jwt.InvalidTokenError as e:
            raise PermissionError(f"Invalid token: {e}")
