"""
Centralized configuration using pydantic-settings.

All settings are overridable via environment variables with the ATHENE_ prefix.
Example: ATHENE_JWT_SECRET=my-secret, ATHENE_LLM_PROVIDER=openai
"""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # JWT
    jwt_secret: str = "athene-demo-secret"
    jwt_algorithm: str = "HS256"

    # LLM Provider: openai, anthropic, ollama, mock
    llm_provider: str = "mock"
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama2"

    # Graph provider: memory, neo4j
    graph_provider: str = "memory"
    neo4j_uri: str = ""
    neo4j_user: str = ""
    neo4j_password: str = ""

    class Config:
        env_prefix = "ATHENE_"


settings = Settings()
