"""Look up parts in the JLCPCB SMT parts library (no login).
Usage: python3 jlc.py "keyword" ["keyword" ...]   -> LCSC code, base / preferred / expand, stock, price, package.
"base" and "preferred" parts have no JLC loading fee on economic assembly; "expand" (extended) parts cost ~$3 each per order."""
import json
import sys
import urllib.request

URL = "https://jlcpcb.com/api/overseas-pcb-order/v1/shoppingCart/smtGood/selectSmtComponentList"


def search(kw, n=6):
    req = urllib.request.Request(URL, data=json.dumps({"keyword": kw, "currentPage": 1, "pageSize": n}).encode(),
                                 headers={"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"})
    d = json.load(urllib.request.urlopen(req, timeout=30))
    rows = (((d.get("data") or {}).get("componentPageInfo") or {}).get("list")) or []
    out = []
    for r in rows[:n]:
        price = r.get("componentPrices") or []
        out.append(dict(lcsc=r.get("componentCode"), mpn=r.get("componentModelEn"), pkg=r.get("componentSpecificationEn"),
                        kind="preferred" if r.get("preferredComponentFlag") else r.get("componentLibraryType"), stock=r.get("stockCount"),
                        price=price[0].get("productPrice") if price else None, desc=(r.get("describe") or "")[:70]))
    return out


if __name__ == "__main__":
    for kw in sys.argv[1:]:
        print("==", kw)
        for r in search(kw):
            print(f"  {r['lcsc']:<10} {r['kind']:<9} stock={r['stock']!s:<8} ${r['price']!s:<7} {r['mpn']} [{r['pkg']}] {r['desc']}")
