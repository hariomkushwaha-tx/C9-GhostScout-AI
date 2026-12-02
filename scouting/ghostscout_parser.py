"""
C9 GhostScout AI — PyCharm Telemetry & Utility Collision Parser
Run inside PyCharm or CLI:
    python scouting/ghostscout_parser.py match_events.json
"""

from __future__ import annotations
import json
import math
import sys
from collections import Counter
from pathlib import Path
from typing import Any


def detect_utility_overlaps(
    events: list[dict[str, Any]],
    window_sec: float = 4.5,
    proximity_px: float = 110.0,
) -> list[dict[str, Any]]:
    """Detects spatial-temporal opponent utility stacks (Euclidean + timestamp)."""
    overlaps: list[dict[str, Any]] = []
    seen_pairs: set[tuple[int, int]] = set()

    for i, ev in enumerate(events):
        if ev.get("team", "opp") != "opp":
            continue
        for j, other in enumerate(events):
            if i >= j or other.get("team", "opp") != "opp":
                continue
            pair = (i, j)
            if pair in seen_pairs:
                continue

            dist = math.hypot(
                float(other.get("x", 500)) - float(ev.get("x", 500)),
                float(other.get("y", 400)) - float(ev.get("y", 400)),
            )
            dt = abs(float(other.get("ts", 0)) - float(ev.get("ts", 0)))

            if dist <= proximity_px and dt <= window_sec:
                seen_pairs.add(pair)
                cx = round((float(ev.get("x", 500)) + float(other.get("x", 500))) / 2)
                cy = round((float(ev.get("y", 400)) + float(other.get("y", 400))) / 2)
                overlaps.append(
                    {
                        "callout": ev.get("callout") or ev.get("zone") or "Choke Stack",
                        "x": cx,
                        "y": cy,
                        "radius": 66,
                        "category": "utility",
                        "intensity": min(0.96, round(0.72 + (1 - dist / proximity_px) * 0.24, 2)),
                        "frequencyText": f"Collision ({round(dist)}px, {dt:.1f}s window)",
                    }
                )
    return overlaps


def build_ghostscout_payload(raw_match: dict[str, Any]) -> dict[str, Any]:
    events = raw_match.get("events", [])
    zone_counts = Counter(
        e.get("callout") or e.get("zone", "Mid")
        for e in events
        if e.get("team", "opp") == "opp"
    )
    top_zone, top_hits = zone_counts.most_common(1)[0] if zone_counts else ("A Main", 1)
    overlaps = detect_utility_overlaps(events)

    return {
        "map": raw_match.get("map", "ascent"),
        "opponentTeam": raw_match.get("opponentTeam", "Scrim Opponent"),
        "opponentTag": raw_match.get("opponentTag", "OPP"),
        "roundNumber": raw_match.get("roundNumber", 14),
        "c9Side": raw_match.get("c9Side", "Defense"),
        "tacticalNote": (
            f"Primary pressure on {top_zone} ({top_hits} events). "
            f"Detected {len(overlaps)} utility collision window(s)."
        ),
        "events": overlaps or events[:6],
        "players": raw_match.get("players", []),
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python scouting/ghostscout_parser.py <input_match.json|--stdin>")
        sys.exit(0)

    if sys.argv[1] == "--stdin":
        raw_text = sys.stdin.read()
        data = json.loads(raw_text or "{}")
    else:
        src = Path(sys.argv[1])
        data = json.loads(src.read_text(encoding="utf-8"))

    result = build_ghostscout_payload(data)
    print(json.dumps(result, indent=2))
