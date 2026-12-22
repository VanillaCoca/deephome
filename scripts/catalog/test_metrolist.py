import contextlib
import copy
import io
import unittest
from datetime import datetime, timezone
from types import SimpleNamespace

import refresh
from offers import METROLIST_FEED, boston
from validate import validate

NOW = datetime(2026, 12, 22, 9, tzinfo=timezone.utc)


def unit(bedrooms, price, **extra):
    return {"bedrooms": bedrooms, "price": price, "priceRate": "monthly", "amiQualification": 80,
            "incomeQualification": None, "ada-h": "false", "ada-m": "false", "wheelchairAccess": "true", **extra}


def listing(**extra):
    return {"title": "One Arboretum", "offer": "rent", "assignment": "first", "id": "1-r-f", "slug": "one-arboretum",
            "city": "Canton", "neighborhood": None, "streetAddress": "1 Arboretum Way", "units": [unit(2, 2385)],
            "incomeRestricted": True, "listingDate": "2026-12-21T10:25:55", "applicationDueDate": "", "type": None,
            "features": "Refrigerator, Cats allowed", "utilities": "", **extra}


def read(*rows):
    def get(url):
        assert url == METROLIST_FEED
        return SimpleNamespace(json=lambda: copy.deepcopy(list(rows)))
    # GitHub reads a printed ::warning:: line as a real one, even from a test.
    with contextlib.redirect_stderr(io.StringIO()):
        return list(boston(get, NOW))


def one(**extra):
    record, = read(listing(**extra))
    return record


class MetrolistTests(unittest.TestCase):
    def test_one_record_holds_every_layout_at_the_lowest_published_price(self):
        home = one(units=[unit(3, 3417), unit(1, 1842), unit(2, 2196), unit(2, 3474)])
        self.assertEqual((home["bedrooms"], home["price"], home["priceQualifier"], home["pricePeriod"]), ([1, 2, 3], 1842, "from", "month"))
        self.assertIn("1-bedroom $1,842, 2-bedroom $2,196 to $3,474, 3-bedroom $3,417", home["description"])
        self.assertEqual((home["province"], home["city"], home["country"], home["currency"]), ("MA", "Canton", "US", "USD"))
        self.assertEqual(home["sourceUrl"], "https://www.boston.gov/metrolist/search/housing/one-arboretum")

    def test_each_layout_keeps_its_own_lowest_price(self):
        def layouts(*units):
            home = one(units=list(units))
            validate(refresh.finish([{**home, "updatedAt": "2026-12-22"}]), refresh.ROOT)
            return [(layout["bedrooms"], layout["price"]) for layout in home["layouts"]] if "layouts" in home else None
        # A search for three bedrooms must see $3,417 here and never the studio's $1,500.
        self.assertEqual(layouts(unit(3, 3417), unit(0, 1500), unit(2, 3474), unit(2, 2196)), [(0, 1500), (2, 2196), (3, 3417)])
        self.assertEqual(layouts(unit(2, 2385)), [(2, 2385)])
        self.assertEqual(layouts(unit(0, None), unit(1, None), unit(1, 1836)), [(0, None), (1, 1836)])
        # Without a published price, or when the lowest one has no bedroom count, no layout can carry it.
        self.assertIsNone(layouts(unit(1, None), unit(2, "30% of household income")))
        self.assertIsNone(layouts(unit(None, 1200), unit(2, 2385)))

    def test_a_single_price_has_no_qualifier(self):
        self.assertNotIn("priceQualifier", one(units=[unit(1, 2300), unit(2, 2300)]))

    def test_unpublished_and_income_based_rents_are_never_a_number(self):
        for price in [None, 0, "", "call"]:
            home = one(units=[unit(1, price)])
            self.assertIsNone(home["price"])
            self.assertIn("Rent not published", home["features"])
        home = one(units=[unit(1, "30% of household income")])
        self.assertIsNone(home["price"])
        self.assertIn("Rent is 30% of income", home["features"])
        self.assertNotIn("Rent not published", home["features"])
        self.assertIsNone(one(units=[unit(1, 2300, priceRate="weekly")])["price"])
        self.assertEqual(one(units=[unit(1, "$2,300")])["price"], 2300)
        partly = one(units=[unit(1, 1500), unit(2, None)])
        self.assertEqual(partly["price"], 1500)
        self.assertIn("Some rents not published", partly["features"])

    def test_sales_use_the_purchase_price(self):
        home = one(offer="sale", units=[unit(2, 225603, priceRate="once")])
        self.assertEqual((home["status"], home["price"], home["pricePeriod"]), ("for-sale", 225603, "sale"))

    def test_markup_is_removed_and_entities_are_decoded(self):
        home = one(title="<b>Elm</b> &amp; Oak<script>alert(1)</script>", streetAddress="`1 &lt;i&gt;Elm&lt;/i&gt; St",
                   utilities="Water/Sewer, Heat &amp; Hot Water, Electric", neighborhood="<em>Roxbury</em>")
        self.assertEqual((home["title"], home["address"], home["neighbourhood"]), ("Elm & Oak", "1 Elm St", "Roxbury"))
        for utility in ["Water and sewer included", "Heat and hot water included", "Electricity included"]:
            self.assertIn(utility, home["features"])

    def test_rows_without_an_address_or_a_listing_page_are_rejected(self):
        bad = [listing(streetAddress=" "), listing(streetAddress=None), listing(city=None), listing(slug=None), listing(slug="../login?x=1")]
        for row in bad:
            self.assertEqual([r["title"] for r in read(row, listing(title="Good"))], ["Good"])
        # A feed that is mostly unusable has changed shape. That is an outage, never a mass withdrawal.
        for rows in [[*bad, listing()], []]:
            with self.assertRaises(ValueError):
                read(*rows)

    def test_numeric_names_and_page_ids_are_text(self):
        home = one(title=305, slug=305)
        self.assertEqual((home["title"], home["sourceUrl"]), ("305", "https://www.boston.gov/metrolist/search/housing/305"))

    def test_the_town_is_not_repeated_in_the_street_address(self):
        for given, city, area, expected in [
                ("599 Columbus Avenue; Boston", "Boston", "Roxbury", "599 Columbus Avenue"),
                ("2 H Street, South Boston, MA", "Boston", "South Boston", "2 H Street"),
                ("2 H Street, South Boston", "Boston", None, "2 H Street, South Boston"),
                ("5 Air Force Road, Everett, MA, USA", "Everett", None, "5 Air Force Road"),
                ("12 Digital Way Maynard", "Maynard", None, "12 Digital Way"),
                ("7 Stedman Road,", "Lexington", None, "7 Stedman Road"),
                ("100 Boston", "Boston", None, "100 Boston"),
                ("339 Boston Post Road", "Boston", None, "339 Boston Post Road")]:
            self.assertEqual(one(streetAddress=given, city=city, neighborhood=area)["address"], expected)

    def test_availability_comes_only_from_the_published_assignment(self):
        self.assertEqual(one(assignment="first")["availability"], "available")
        self.assertEqual(one(assignment="lottery")["availability"], "available")
        self.assertIn("Homes assigned by lottery", one(assignment="lottery")["features"])
        waitlist = one(assignment="waitlist")
        self.assertEqual(waitlist["availability"], "waitlist")
        self.assertIn("not a vacancy", waitlist["description"])
        self.assertNotIn("availability", one(assignment="other"))

    def test_income_restriction_is_set_only_when_the_feed_says_so(self):
        home = one(units=[unit(1, 1500, amiQualification=60, incomeQualification=45000), unit(2, 1900, incomeQualification=57000)])
        self.assertIs(home["incomeRestricted"], True)
        self.assertIn("Income-restricted at 60% to 80% of area median income", home["features"])
        self.assertIn("minimum yearly income: $45,000 to $57,000", home["description"])
        # A minimum that covers only some of the homes would turn away people the others accept.
        self.assertNotIn("minimum", one(units=[unit(1, 1500, incomeQualification=0), unit(1, 2895, incomeQualification=96000)])["description"])
        home = one(incomeRestricted=False)
        self.assertNotIn("incomeRestricted", home)
        self.assertFalse([f for f in home["features"] if "ncome" in f])

    def test_age_limits_in_a_title_become_a_feature(self):
        self.assertIn("Older adults, 62 and over", one(title="Hong Lok House (62+)")["features"])

    def test_repeated_listings_of_one_development_merge(self):
        cheap = listing(slug="elm-1", units=[unit(1, 1842)], applicationDueDate="2027-01-29", features="Stove, Elevator")
        dear = listing(slug="elm-2", units=[unit(3, 4012)], applicationDueDate="2027-02-15", features="Stove",
                       streetAddress="1 Arboretum Way Canton, MA")
        home, = read(dear, cheap, cheap)
        self.assertEqual((home["bedrooms"], home["price"], home["applyBy"]), ([1, 3], 1842, "2027-01-29"))
        self.assertEqual(home["layouts"], [{"bedrooms": 1, "price": 1842}, {"bedrooms": 3, "price": 4012}])
        self.assertTrue(home["sourceUrl"].endswith("/elm-1"))
        self.assertIn("Stove", home["features"])
        self.assertNotIn("Elevator", home["features"])
        self.assertIn("2 listings", home["description"])
        # The same home keeps its address on DeepHome when one of its listings closes.
        self.assertEqual(home["id"], read(dear)[0]["id"])
        # Rent and sale, or a vacancy and a waitlist, cannot share one record.
        self.assertEqual(len({r["id"] for r in read(listing(), listing(offer="sale"), listing(assignment="waitlist"))}), 3)

    def test_closed_listings_are_left_out_and_an_unreadable_deadline_is_not_guessed(self):
        rows = [listing(streetAddress=f"{i} Elm St", applicationDueDate=due)
                for i, due in enumerate(["2026-12-21", "2026-12-22", "soon", ""])]
        self.assertEqual({r["address"]: r.get("applyBy") for r in read(*rows)}, {"1 Elm St": "2026-12-22", "3 Elm St": None})

    def test_expiry_keeps_the_source_limits_and_never_passes_the_deadline(self):
        def expiry(**extra):
            record = one(**extra)
            record["updatedAt"] = "2026-12-22"
            finished = refresh.finish([record])
            validate(finished, refresh.ROOT)
            return finished[0]["expiresAt"]
        self.assertEqual(expiry(), "2026-12-27T00:00:00Z")
        self.assertEqual(expiry(offer="sale"), "2027-01-01T00:00:00Z")
        self.assertEqual(expiry(applicationDueDate="2027-03-18"), "2026-12-27T00:00:00Z")
        self.assertEqual(expiry(applicationDueDate="2026-12-24"), "2026-12-24T23:59:59Z")


class ValidationTests(unittest.TestCase):
    def setUp(self):
        self.home = refresh.finish([{**one(applicationDueDate="2026-12-24"), "updatedAt": "2026-12-22"}])[0]
        self.canadian = {"id": "ssk-1", "title": "1 Elm St", "address": "1 Elm St", "city": "Saskatoon", "province": "SK",
                         "neighbourhood": None, "kind": "House", "status": "for-sale", "price": 1.0, "pricePeriod": "sale",
                         "bedrooms": [], "features": [], "description": "House", "latitude": 52.1, "longitude": -106.6,
                         "source": "City of Saskatoon", "sourceUrl": "https://www.saskatoon.ca/x", "imageUrl": None,
                         "updatedAt": "2026-12-22", "expiresAt": "2026-12-24T00:00:00Z"}

    def rejects(self, record, **changes):
        with self.assertRaises(ValueError, msg=changes):
            validate([{**record, **changes}], refresh.ROOT)

    def test_new_fields_are_optional_and_strict(self):
        validate([self.home, self.canadian], refresh.ROOT)
        for change in [{"country": "CA"}, {"country": None}, {"currency": "CAD"}, {"availability": "maybe"}, {"incomeRestricted": False},
                       {"incomeRestricted": 1}, {"applyBy": "2026-12-24T00:00:00Z"}, {"applyBy": "20261224"}, {"applyBy": None},
                       {"applyBy": "2026-12-23"}, {"province": "ON"}, {"sourceUrl": "https://boston.gov.example.com/x"}]:
            self.rejects(self.home, **change)
        for field in ["country", "currency"]:
            self.rejects({k: v for k, v in self.home.items() if k != field})
        self.rejects(self.canadian, country="US", currency="USD")
        self.rejects(self.canadian, currency="CAD")
        self.rejects(self.canadian, status="housing-directory", price=None, pricePeriod=None, expiresAt=None, availability="available")

    def test_layouts_agree_with_the_bedrooms_and_price_of_the_record(self):
        def layouts(*pairs):
            return [{"bedrooms": bedrooms, "price": price} for bedrooms, price in pairs]
        home = {**self.home, "bedrooms": [0, 1, 3], "price": 1836, "layouts": layouts((0, None), (1, 1836), (3, 3417))}
        validate([home], refresh.ROOT)
        validate([{k: v for k, v in home.items() if k != "layouts"}], refresh.ROOT)
        for wrong in [layouts((1, 1836), (3, 3417)), layouts((0, None), (1, 1836), (2, 2000), (3, 3417)),
                      layouts((1, 1836), (0, None), (3, 3417)), layouts((0, None), (1, 1836), (1, 1900), (3, 3417)),
                      layouts((0, 1500), (1, 1836), (3, 3417)), layouts((0, None), (1, 1900), (3, 3417)), layouts((0, None), (1, None), (3, None)),
                      layouts((0, 0), (1, 1836), (3, 3417)), layouts((0, "$1,900"), (1, 1836), (3, 3417)), layouts((False, None), (1, 1836), (3, 3417)),
                      layouts((0, None), (1, 1836), (3, float("inf"))), [], None, {}, [0, 1, 3], [{"bedrooms": 0}, *layouts((1, 1836), (3, 3417))]]:
            self.rejects(home, layouts=wrong)
        self.rejects(home, price=None)
        self.rejects({**self.home, "bedrooms": [], "price": None, "layouts": []})
        directory = {**self.canadian, "status": "housing-directory", "price": None, "pricePeriod": None, "expiresAt": None, "bedrooms": [1]}
        validate([directory], refresh.ROOT)
        self.rejects(directory, layouts=layouts((1, None)))

    def test_coordinates_belong_to_the_country_of_the_record(self):
        boston_point, toronto_point = {"latitude": 42.36, "longitude": -71.06}, {"latitude": 43.65, "longitude": -79.38}
        validate([{**self.home, **boston_point}, {**self.canadian, **toronto_point}], refresh.ROOT)
        self.rejects(self.home, **toronto_point)
        self.rejects(self.canadian, **boston_point)
        self.assertIsNone(refresh.finish([{**self.home, **toronto_point}])[0]["latitude"])
        self.assertIsNone(refresh.finish([{**self.canadian, **boston_point}])[0]["latitude"])


if __name__ == "__main__":
    unittest.main()
