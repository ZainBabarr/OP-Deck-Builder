"""
Scrape Bandai's official English card list and upsert every card into Postgres.

Usage:
    pip install -r requirements.txt
    export DATABASE_URL="postgresql://..."
    python scrape_cards.py                    # every set
    python scrape_cards.py --series 569101    # one set (OP-01)
    python scrape_cards.py --json cards.json  # save to a file instead of the DB

Re-run it whenever a new set releases: new card codes get inserted and
existing ones get updated (an "upsert"), so it is safe to run any time.

If Bandai changes their page layout, the selectors in parse_card() are the
only part that should need updating.
"""

import argparse
import json
import os
import re
import sys
import time
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

BASE_URL = "https://en.onepiece-cardgame.com/cardlist/"
HEADERS = {"User-Agent": "optcg-deck-ai student project (card list sync)"}
DELAY_SECONDS = 1.5  # be polite to Bandai's server


def get_series_ids(session):
    """Read the set dropdown on the card list page and return its option values."""
    html = session.get(BASE_URL, headers=HEADERS, timeout=30).text
    soup = BeautifulSoup(html, "html.parser")
    return [o["value"] for o in soup.select('select[name="series"] option') if o.get("value")]


def to_int(text):
    """'5000' -> 5000, '-' or '' -> None."""
    m = re.search(r"-?\d+", text or "")
    return int(m.group()) if m else None


def parse_card(dl):
    """Turn one <dl class="modalCol"> card block into a dict."""
    card_id = dl.get("id", "")
    info = [s.strip() for s in dl.select_one(".infoCol").get_text("|").split("|") if s.strip()]
    code, rarity, card_type = info[0], info[1], info[-1].upper()

    img = dl.select_one("img")
    src = (img.get("data-src") or img.get("src") or "") if img else ""
    image_url = urljoin(BASE_URL, src.split("?")[0]) if src and "dummy" not in src else None

    # Each stat is a block like <div class="power"><h3>Power</h3>5000</div>.
    # Reading the <h3> label keeps this working even if class names shift.
    fields = {}
    for block in dl.select(".backCol div"):
        h3 = block.find("h3", recursive=False)
        if not h3:
            continue
        label = h3.get_text(strip=True)
        value = block.get_text("\n", strip=True)
        value = value[len(label):].strip() if value.startswith(label) else value
        if label == "Attribute" and block.find("i"):
            value = block.find("i").get_text(strip=True)
        fields[label] = value

    def split(text):
        return [p.strip() for p in (text or "").split("/") if p.strip()]

    return {
        "id": card_id,
        "code": code,
        "name": dl.select_one(".cardName").get_text(strip=True),
        "card_type": card_type,
        "rarity": rarity,
        "colors": split(fields.get("Color")),
        "cost": to_int(fields.get("Cost")),
        "life": to_int(fields.get("Life")),
        "power": to_int(fields.get("Power")),
        "counter": to_int(fields.get("Counter")),
        "attribute": fields.get("Attribute") or None,
        "types": split(fields.get("Type")),
        "effect": fields.get("Effect") if fields.get("Effect") not in (None, "-") else None,
        "trigger_text": fields.get("Trigger") if fields.get("Trigger") not in (None, "-") else None,
        "set_name": fields.get("Card Set(s)") or fields.get("Information Obtained"),
        "image_url": image_url,
    }


def scrape_series(session, series_id):
    """Return all base-printing cards in one set."""
    resp = session.get(BASE_URL, params={"search": "true", "series": series_id}, headers=HEADERS, timeout=30)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")
    cards = []
    for dl in soup.select("dl.modalCol"):
        if "_p" in dl.get("id", ""):  # parallel / alt-art printing: same card, skip
            continue
        try:
            cards.append(parse_card(dl))
        except Exception as e:  # one odd card shouldn't stop the whole sync
            print(f"  skipped {dl.get('id')}: {e}", file=sys.stderr)
    return cards


UPSERT_SQL = """
INSERT INTO cards (code, name, card_type, rarity, colors, cost, life, power, counter,
                   attribute, types, effect, trigger_text, set_name, image_url, updated_at)
VALUES (%(code)s, %(name)s, %(card_type)s, %(rarity)s, %(colors)s, %(cost)s, %(life)s,
        %(power)s, %(counter)s, %(attribute)s, %(types)s, %(effect)s, %(trigger_text)s,
        %(set_name)s, %(image_url)s, now())
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name, card_type = EXCLUDED.card_type, rarity = EXCLUDED.rarity,
  colors = EXCLUDED.colors, cost = EXCLUDED.cost, life = EXCLUDED.life,
  power = EXCLUDED.power, counter = EXCLUDED.counter, attribute = EXCLUDED.attribute,
  types = EXCLUDED.types, effect = EXCLUDED.effect, trigger_text = EXCLUDED.trigger_text,
  set_name = COALESCE(cards.set_name, EXCLUDED.set_name),
  image_url = COALESCE(cards.image_url, EXCLUDED.image_url), updated_at = now()
"""


def save_to_db(cards):
    import psycopg

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            cur.executemany(UPSERT_SQL, cards)
    print(f"Upserted {len(cards)} cards.")


def main():
    parser = argparse.ArgumentParser(description="Sync One Piece TCG cards into Postgres")
    parser.add_argument("--series", nargs="*", help="series ids to scrape (default: all)")
    parser.add_argument("--json", help="write cards to this JSON file instead of the database")
    args = parser.parse_args()

    session = requests.Session()
    series_ids = args.series or get_series_ids(session)
    print(f"Scraping {len(series_ids)} set(s)...")

    cards = {}
    for sid in series_ids:
        found = scrape_series(session, sid)
        for card in found:
            cards.setdefault(card["code"], card)  # reprints: keep the first printing seen
        print(f"  series {sid}: {len(found)} cards")
        time.sleep(DELAY_SECONDS)

    cards = list(cards.values())
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(cards, f, ensure_ascii=False, indent=2)
        print(f"Wrote {len(cards)} cards to {args.json}")
    else:
        save_to_db(cards)


if __name__ == "__main__":
    main()
