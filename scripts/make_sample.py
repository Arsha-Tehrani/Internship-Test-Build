"""Makes a sample of 300 invented houses, with the right answer for each one.

Run from the repo root: python scripts/make_sample.py 2
That writes data/samples/2/. A sample is made once and kept, so this stops if the folder exists.
The tests run on every sample in data/samples/.

The answers come from make_expected.py, which shares no code with the app.
"""
import json
import pathlib
import random
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent

# group: (how many, flip return from-to, rental return from-to). The targets are 10% and 8%.
GROUPS = {
    "great both ways": (25, (0.20, 0.38), (0.090, 0.108)),
    "good both ways": (30, (0.11, 0.19), (0.082, 0.092)),
    "good flip, bad rental": (40, (0.12, 0.35), (-0.03, 0.045)),
    "good rental, bad flip": (40, (-0.25, -0.01), (0.083, 0.107)),
    "average": (65, (0.03, 0.095), (0.045, 0.077)),
    "weak both ways": (30, (0.002, 0.03), (0.005, 0.04)),
    "loses money both ways": (30, (-0.35, -0.01), (-0.05, -0.003)),
    "right at the target": (15, (0.097, 0.103), (0.078, 0.082)),
    "too good to be true": (10, (0.45, 1.20), (0.115, 0.20)),
}
# What is wrong, and which sides can't be worked out because of it.
BROKEN = [
    ("arv_estimate", None, ["flip"]), ("rent_estimate_monthly", None, ["rental"]),
    ("list_price", None, ["flip", "rental"]), ("repair_estimate", None, ["flip", "rental"]),
    ("arv_estimate", -150000, ["flip"]), ("rent_estimate_monthly", -900, ["rental"]),
    ("list_price", -200000, ["flip", "rental"]),
]

BUY, SELL, MONTHS, UTILITIES = 0.015, 0.075, 5, 250
KEPT_RENT = 1 - 0.076 - (1 - 0.076) * 0.085 - 0.12
TAX = dict(TX=0.0140, GA=0.0079, TN=0.0049, IN=0.0076, MO=0.0089)
INSURANCE = dict(TX=4582, GA=2301, TN=3198, IN=2869, MO=3783)
CITIES = [("Houston", "TX", "770"), ("Dallas", "TX", "752"), ("Fort Worth", "TX", "761"), ("Atlanta", "GA", "303"),
          ("Memphis", "TN", "381"), ("Indianapolis", "IN", "462"), ("Kansas City", "MO", "641"), ("St. Louis", "MO", "631")]
STREETS = "Alder Bluebonnet Cardinal Dogwood Elderberry Foxglove Goldfinch Hawthorn Juniper Kestrel Larkspur Magnolia Nuthatch Orchard Primrose Quail Redbud Sycamore Tanager Wren".split()
ENDINGS = ["St", "Ave", "Dr", "Ln", "Ct", "Blvd"]


def make_house(rng, flip_range, rental_range):
    """Picks a price and repairs, then works back to the resale value and rent that give the wanted returns."""
    city, state, zip_start = rng.choice(CITIES)
    kind = rng.choices(["Single Family", "Townhouse", "Duplex", "Condo"], [60, 18, 12, 10])[0]
    beds = rng.choice([4, 5, 6]) if kind == "Duplex" else rng.choices([1, 2, 3, 4, 5], [3, 20, 42, 27, 8])[0]
    price = round(min(900_000, max(45_000, rng.lognormvariate(12.2, 0.45))) / 500) * 500
    repairs = round(price * rng.choice([0, 0.03, 0.08, 0.12, 0.18, 0.3]) * rng.uniform(0.8, 1.2) / 500) * 500
    flip_cash = price + repairs + price * BUY + MONTHS * (price * TAX[state] / 12 + INSURANCE[state] / 12 + UTILITIES)
    rental_cash = price + repairs + price * BUY
    resale = flip_cash * (1 + rng.uniform(*flip_range)) / (1 - SELL)
    rent = (rental_cash * rng.uniform(*rental_range) + price * TAX[state] + INSURANCE[state]) / KEPT_RENT / 12
    listed = int(min(240, rng.expovariate(1 / 38)))
    return dict(
        address=f"{rng.randint(100, 9999)} {rng.choice(STREETS)} {rng.choice(ENDINGS)}",
        city=city, state=state, zip=f"{zip_start}{rng.randint(1, 60):02d}", property_type=kind, beds=beds,
        baths=rng.choice([2, 3, 4]) if kind == "Duplex" else rng.choice([1, 1.5, 2, 2.5, 3]),
        sqft=beds * rng.randint(330, 720), year_built=rng.randint(1920, 2024), lot_sqft=rng.randint(1500, 14000),
        list_price=price, arv_estimate=round(resale / 100) * 100, repair_estimate=repairs,
        rent_estimate_monthly=max(0, round(rent / 5) * 5), days_listed=listed,
        status=rng.choices(["Active", "New", "Pending"], [70, 15, 15])[0] if listed < 30 else rng.choices(["Active", "Pending"], [85, 15])[0],
        source="Invented for testing",
    )


def make_houses(rng):
    houses = [dict(make_house(rng, flip, rental), group=group) for group, (count, flip, rental) in GROUPS.items() for _ in range(count)]
    for i in range(15):
        house = make_house(rng, (0.02, 0.25), (0.03, 0.10))
        field, value, _ = BROKEN[i % len(BROKEN)]
        houses.append(dict(house, group="missing or impossible values", **{field: value}))
    # Listings whose details look odd, spread over the groups. The app should flag them without changing the score.
    odd = rng.sample(houses, 30)
    for house in odd[:10]:
        house.update(status="New", days_listed=rng.randint(30, 200))
    for house in odd[10:20]:
        house.update(property_type="Duplex", baths=1)
    for house in odd[20:]:
        house.update(sqft=house["beds"] * rng.randint(180, 295))
    rng.shuffle(houses)
    return houses


def answers_for(houses):
    """Runs make_expected.py as it is, on these houses, in a temporary folder."""
    broken = {h["id"]: [(f, s) for f, v, s in BROKEN if h[f] == v] for h in houses if h["group"].startswith("missing")}
    whole = [dict(h, **{f: 100_000 for f, _ in broken.get(h["id"], [])}) for h in houses]
    with tempfile.TemporaryDirectory() as folder:
        data = pathlib.Path(folder, "data")
        data.mkdir()
        (data / "properties.json").write_text(json.dumps(whole))
        subprocess.run([sys.executable, str(ROOT / "scripts/make_expected.py")], cwd=folder, check=True, stdout=subprocess.DEVNULL)
        rows = json.loads((data / "expected-results.json").read_text())["listings"]
    for row in rows:
        if row["id"] in broken:
            blank_sides(row, broken[row["id"]][0][1])
    return rows


def blank_sides(row, sides):
    """The rule for missing values in SPEC.md: no number for that side, and the house goes by the other one."""
    for side in sides:
        row.update({key: None for key in row if key.startswith(side) or key == f"maxOffer{side.title()}"})
    row["yearsToEqualFlip"] = None
    if "rental" in sides:
        row["breakEvenYears"] = None
    left = next((s for s in ("flip", "rental") if s not in sides), None)
    row["houseScore"] = row[f"{left}Score"] if left else None
    row["meetsATarget"] = left is not None and row["label"] in ("both", left)
    row["label"] = left if row["meetsATarget"] else "needs-data"


def main():
    if len(sys.argv) != 2 or not sys.argv[1].isdigit():
        sys.exit("Which sample? For example: python scripts/make_sample.py 2")
    number = sys.argv[1]
    folder = ROOT / "data/samples" / number
    if folder.exists():
        sys.exit(f"Sample {number} already exists. Samples are kept as they are, so pick a new number.")
    houses = [dict(id=f"S{number}-{i:03d}", **h) for i, h in enumerate(make_houses(random.Random(int(number))), 1)]
    answers = answers_for(houses)
    ranked = sorted((a for a in answers if a["houseScore"] is not None), key=lambda a: (-a["houseScore"], a["id"]))
    folder.mkdir(parents=True)
    write(folder / "houses.json", houses)
    write(folder / "expected.json", dict(ranking=[a["id"] for a in ranked], listings=answers))
    print(f"Sample {number}: {len(houses)} houses in {folder}")


def write(path, value):
    path.write_text(json.dumps(value, indent=1) + "\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    main()
