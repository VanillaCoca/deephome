import json
import unittest
from datetime import datetime, timezone
from types import SimpleNamespace

from offers import HOMEED, NS_TRUST, edmonton, nova_scotia
from refresh import HOUSING_TRUST, independently_checked, ns_recheck_due


def responses(pages):
    def read(url):
        return SimpleNamespace(content=pages[url].encode())
    return read


class AdvertisedTermsTests(unittest.TestCase):
    def test_hosted_refresh_never_renews_independently_checked_offers(self):
        now = datetime(2026, 12, 6, tzinfo=timezone.utc)
        current = {"source": HOUSING_TRUST, "updatedAt": "2026-12-02", "expiresAt": "2026-12-07T00:00:00Z"}
        old = {**current, "expiresAt": "2026-12-06T00:00:00Z"}
        self.assertEqual(independently_checked([current, old, {"source": HOUSING_TRUST}], now), [current])
        self.assertEqual(current["updatedAt"], "2026-12-02")
        self.assertEqual(current["expiresAt"], "2026-12-07T00:00:00Z")
        self.assertTrue(ns_recheck_due([current], now))
        self.assertFalse(ns_recheck_due([current], datetime(2026, 12, 2, tzinfo=timezone.utc)))
        self.assertTrue(ns_recheck_due([], now))
        self.assertFalse(ns_recheck_due([], datetime(2026, 12, 7, tzinfo=timezone.utc)))

    def test_edmonton_excludes_full_layouts_and_keeps_identity_on_repricing(self):
        url = HOMEED + "mission-glen-townhomes/"
        point = {"url": url, "id": 31, "lat": 53.58, "lng": -113.39}
        index = f"""<script data-homeed-map-data type="application/json">{json.dumps([point])}</script>
            <article data-homeed-rental-card data-status="has_vacancy"><h3><a href="{url}">Mission Glen</a></h3></article>"""
        def offers(price):
            rows = ""
            for layout, rate, availability in [("2 Bedroom", price, "Has Vacancy"), ("3 Bedroom", 900, "No Vacancy")]:
                fields = {"Bedroom / Type": layout, "Size": "985 sq. ft.", "Rent": f"${rate}", "Vacancy": availability}
                rows += "<tr>" + "".join(f'<td data-label="{k}">{v}</td>' for k, v in fields.items()) + "</tr>"
            detail = f"""<header class="homeed-rental-detail-hero"><h1>Mission Glen</h1></header>
                <p class="homeed-rental-detail-address">375 Hooper Crescent NW</p>
                <table class="homeed-rental-unit-table"><tbody>{rows}</tbody></table>"""
            return list(edmonton(responses({HOMEED: index, url: detail})))
        first, second = offers(1495), offers(1550)
        self.assertEqual([(r["bedrooms"], r["price"]) for r in first], [([2], 1495)])
        self.assertEqual(first[0]["layouts"], [{"bedrooms": 2, "price": 1495}])
        self.assertNotIn("layouts", offers("TBD")[0])
        self.assertEqual(first[0]["id"], second[0]["id"])

    def test_nova_scotia_excludes_call_for_details_and_deposits(self):
        url = NS_TRUST + "portfolio-35-evans-avenue/default"
        meta = {"name": "35 Evans Avenue", "address": {"streetAddress": "35 Evans Avenue", "addressLocality": "Halifax"}}
        page = f"""<script type="application/ld+json">{json.dumps(meta)}</script>
            <div class="row"><span id="availabilityFloorplanHeading0">Studio, 1 Bath</span>
            <span>Inquire for details</span><span>$600 deposit</span><span>$1,200/mo</span></div>
            <div class="row"><span id="availabilityFloorplanHeading1">1 Bed, 1 Bath</span>
            <span>1 Available</span><span>$600 deposit</span><span>$1,200.00 /mo+</span></div>"""
        index = f'<h3 class="property-name"><a href="{url}">35 Evans</a></h3>'
        homes = list(nova_scotia(responses({NS_TRUST + "searchlisting": index, url: page})))
        self.assertEqual([(r["bedrooms"], r["price"], r["priceQualifier"]) for r in homes], [([1], 1200, "from")])
        self.assertEqual(homes[0]["layouts"], [{"bedrooms": 1, "price": 1200}])


if __name__ == "__main__":
    unittest.main()
