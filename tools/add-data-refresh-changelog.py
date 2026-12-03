import datetime
import sys
from pathlib import Path

CHANGELOG = Path(__file__).resolve().parent.parent / "CHANGELOG.md"
FIRST_ENTRY = "\n## v"


def main():
    version = sys.argv[1]
    if version.startswith("0."):
        return
    today = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    text = CHANGELOG.read_text(encoding="utf-8")
    position = text.index(FIRST_ENTRY)
    entry = "\n## v" + version + " — " + today + "\n\n- Game data refreshed from the Battle.net API and the wowsims database.\n"
    CHANGELOG.write_text(text[:position] + entry + text[position:], encoding="utf-8")


main()
