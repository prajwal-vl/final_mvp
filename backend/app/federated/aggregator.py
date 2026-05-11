"""
Result aggregator for federated search responses.

Collects results from multiple connectors, deduplicates by resource ID,
and prepares them for LLM synthesis.

Zero-copy principle:
  The aggregator handles only metadata — resource IDs, names, sources,
  summaries. No document content passes through this stage.
"""

from typing import Any, Dict, List


class ResultAggregator:
    """
    Aggregates results from multiple connector queries.

    Responsibilities:
      - Deduplicate results by resource ID.
      - Sort by timestamp (newest first).
      - Prepare a structured context for the LLM router.
    """

    def aggregate(self, results: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Deduplicate and sort results.

        Args:
            results: Raw result list from all connectors.

        Returns:
            Deduplicated, sorted list of result dicts.
        """
        # Deduplicate by resource ID
        seen: set[str] = set()
        unique: List[Dict[str, Any]] = []
        for r in results:
            rid = r.get("id", "")
            if rid and rid not in seen:
                seen.add(rid)
                unique.append(r)
            elif not rid:
                unique.append(r)

        # Sort by timestamp descending (newest first)
        def _sort_key(r: Dict[str, Any]) -> str:
            return r.get("timestamp", "")

        unique.sort(key=_sort_key, reverse=True)

        return unique

    def format_for_llm(self, query: str, results: List[Dict[str, Any]]) -> str:
        """
        Format aggregated results into a text prompt for the LLM.

        Zero-copy: Only summaries and metadata are included — never
        full document text or message bodies.
        """
        if not results:
            return f'Query: "{query}"\n\nNo results found.'

        lines = [f'Query: "{query}"', "", "Results:"]
        for r in results:
            source = r.get("source", "unknown")
            summary = r.get("summary", r.get("name", "No summary"))
            timestamp = r.get("timestamp", "")
            owner = r.get("owner", "")
            lines.append(f"  - [{source}] {summary}")
            if timestamp:
                lines.append(f"    Timestamp: {timestamp}")
            if owner:
                lines.append(f"    Owner: {owner}")

        return "\n".join(lines)
