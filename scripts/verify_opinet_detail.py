#!/usr/bin/env python3
"""Read-only Opinet search/detail verifier; never writes project data or Git."""
from __future__ import annotations

import argparse
import json
import os
import time
from collections import Counter

from hermes_cli.opinet_prices import lookup_key, read_credentials
from scripts import fetch_opinet


DEFAULTS = {
    "south": 37.6859363,
    "north": 37.7803653,
    "west": 127.0016103,
    "east": 127.1473932,
    "radius": 5000,
    "product": "B027",
}


def retry(action, attempts: int, delay: float):
    errors = []
    for attempt in range(1, attempts + 1):
        try:
            return action(), errors
        except Exception as exc:  # diagnostic boundary: classify, never expose secrets
            errors.append(f"{type(exc).__name__}: {str(exc)[:160]}")
            if attempt < attempts:
                time.sleep(delay * attempt)
    return None, errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--attempts", type=int, default=3)
    parser.add_argument("--retry-delay", type=float, default=2.0)
    parser.add_argument("--detail-delay", type=float, default=0.25)
    parser.add_argument("--max-candidates", type=int, default=200)
    args = parser.parse_args()

    report = {
        "read_only": True,
        "credentials": "FAIL",
        "search": {},
        "details": {},
        "pass": False,
    }

    try:
        os.environ["OPINET_API_KEY"] = lookup_key(read_credentials())
        report["credentials"] = "PASS"
    except Exception as exc:
        report["credentials_error"] = f"{type(exc).__name__}: {str(exc)[:160]}"
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 1

    raw, search_errors = retry(
        lambda: fetch_opinet.search_region(
            DEFAULTS["south"], DEFAULTS["north"], DEFAULTS["west"], DEFAULTS["east"],
            DEFAULTS["radius"], DEFAULTS["product"],
        ),
        args.attempts,
        args.retry_delay,
    )
    if raw is None:
        report["search"] = {"status": "FAIL", "errors": search_errors}
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 1

    candidates = raw[:args.max_candidates]
    report["search"] = {
        "status": "PASS" if candidates else "FAIL",
        "candidate_count": len(raw),
        "tested_count": len(candidates),
        "errors": search_errors,
    }
    if not candidates:
        report["details"] = {"status": "NOT_RUN", "reason": "no_candidates"}
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 1

    failures = Counter()
    success = 0
    for raw_station in candidates:
        if args.detail_delay:
            time.sleep(args.detail_delay)
        station_id = str(raw_station.get("UNI_ID") or "")
        detail, errors = retry(
            lambda station_id=station_id: fetch_opinet.station_detail(station_id),
            args.attempts,
            args.retry_delay,
        )
        if detail is None:
            failures[errors[-1] if errors else "unknown"] += 1
        else:
            success += 1

    report["details"] = {
        "status": "PASS" if success == len(candidates) else "FAIL",
        "success_count": success,
        "failure_count": len(candidates) - success,
        "failure_reasons": dict(failures),
    }
    report["pass"] = report["credentials"] == "PASS" and report["search"]["status"] == "PASS" and report["details"]["status"] == "PASS"
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["pass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
