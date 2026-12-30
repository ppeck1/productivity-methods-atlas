"""Verify the production copy and compatibility links after both Pages deployments."""

from hashlib import sha256
from urllib.request import Request, urlopen

from build_atlas import build_atlas

DEMO = "https://ppeck.me/demo/productivity-methods-atlas/"
OLD = "https://ppeck.me/productivity-methods-atlas/"


def fetch(url):
    with urlopen(Request(url, headers={"Cache-Control": "no-cache"}), timeout=20) as response:
        return response.geturl(), response.read()


def main():
    path = build_atlas(check=True)
    release = path.read_bytes()
    _, deployed = fetch(DEMO)
    if deployed != release:
        raise SystemExit(f"Published HTML differs from {path}")
    print(f"Verified {DEMO} ({len(release)} bytes, SHA-256 {sha256(release).hexdigest()})")
    for url in [OLD, OLD + "demo/"]:
        destination, html = fetch(url)
        if destination != DEMO and not all(marker.encode() in html for marker in (
                f'rel="canonical" href="{DEMO}"', f'content="0;url={DEMO}"', 'location.replace(')):
            raise SystemExit(f"Unexpected redirect page at {url}")
        print(f"Verified {url} points to {DEMO}")


if __name__ == "__main__":
    main()
