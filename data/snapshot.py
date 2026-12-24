"""Select at most one changed, successfully refreshed data set per UTC month."""
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess


def observations(file, raw):
    data = json.loads(raw)
    if file == "market":
        return data["prices"], data["news"]
    return {symbol: {k: v for k, v in record.items() if k != "checked"}
            for symbol, record in data.items()}


def due(month):
    state = Path(".refresh/status.json")
    if not state.is_file():
        return False
    status = json.loads(state.read_text())
    if status.get("errors") != [] or status.get("lastBuild", "")[:7] != month:
        return False
    prior = subprocess.check_output([
        "git", "log", "-1", "--format=%s",
        "--grep=^Archive Meridian data for " + month + "$"
    ])
    if prior.strip():
        return False
    for file in ("market", "financials", "consensus"):
        path = Path("src", file + ".json")
        previous = subprocess.check_output(["git", "show", "HEAD:" + str(path)])
        if observations(file, previous) != observations(file, path.read_bytes()):
            return True
    return False


if __name__ == "__main__":
    month = datetime.now(timezone.utc).strftime("%Y-%m")
    if due(month):
        print("snapshot=" + month)
