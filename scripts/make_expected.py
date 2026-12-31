"""Independent answer key for the deal math.

Written separately from the app on purpose. The app's TypeScript must match it.
Run from the repo root: python3 scripts/make_expected.py
Do not edit this to make a failing app test pass. Find out which side is wrong.
"""
import json

D = dict(buy=0.015, sell=0.075, months=5, util=250, vac=0.076, mgmt=0.085,
         maint=0.12, flipTarget=0.10, rentTarget=0.08, k=0.3,
         flipTypical=0.05, rentTypical=0.074)
TAX = dict(TX=0.0140, GA=0.0079, TN=0.0049, IN=0.0076, MO=0.0089)
INS = dict(TX=4582, GA=2301, TN=3198, IN=2869, MO=3783)
P_FLIP, P_RENT = 0.9583180505978206, 2.960909192485572


def score(ret, base, p):
    return 0.0 if ret <= 0 else 100 * (1 - 0.5 ** ((ret / base) ** p))


def run(x):
    price, arv, rep = x["list_price"], x["arv_estimate"], x["repair_estimate"]
    tax, ins = TAX[x["state"]], INS[x["state"]]
    m = D["months"]
    buying = price * D["buy"]
    holding = m * (price * tax / 12 + ins / 12 + D["util"])
    selling = arv * D["sell"]
    flip_cash = price + rep + buying + holding
    flip_profit = arv - selling - flip_cash
    rent_cash = price + rep + buying
    gross = x["rent_estimate_monthly"] * 12
    vacancy = gross * D["vac"]
    mgmt = (gross - vacancy) * D["mgmt"]
    maint = gross * D["maint"]
    before_tax = gross - vacancy - mgmt - maint - ins
    rent_profit = before_tax - price * tax
    fr, rr = flip_profit / flip_cash, rent_profit / rent_cash
    fs, rs = score(fr, D["flipTarget"], P_FLIP), score(rr, D["rentTarget"], P_RENT)
    # Both downside cases use the same thresholds and exponents as their base.
    stressed_cash = price + buying + 1.25 * rep + holding * (m + 2) / m
    flip_down = (0.9 * arv * (1 - D["sell"]) - stressed_cash) / stressed_cash
    collected = 0.9 * gross * max(0, 1 - D["vac"] - 1 / 12)
    costs = collected * D["mgmt"] + 0.9 * gross * D["maint"] + price * tax + ins
    rent_down = (collected - 1.15 * costs) / rent_cash
    fs = 0.8 * fs + 0.2 * score(flip_down, D["flipTarget"], P_FLIP)
    rs = 0.8 * rs + 0.2 * score(rent_down, D["rentTarget"], P_RENT)
    hi, lo = max(fs, rs), min(fs, rs)
    max_flip = ((arv - selling) / (1 + D["flipTarget"]) - rep
                - m * (ins / 12 + D["util"])) / (1 + D["buy"] + m * tax / 12)
    t = D["rentTarget"]
    max_rent = (before_tax - t * rep) / (tax + t * (1 + D["buy"]))
    r = lambda v, n=2: None if v is None else round(v, n)
    flip_ok, rent_ok = fr >= D["flipTarget"], rr >= D["rentTarget"]
    label = ("both" if flip_ok and rent_ok else "flip" if flip_ok
             else "rental" if rent_ok else "neither")
    return dict(
        id=x["id"], status=x["status"],
        flipCashIn=r(flip_cash), flipProfit=r(flip_profit), flipReturn=r(fr, 6),
        rentalCashIn=r(rent_cash), rentalProfit=r(rent_profit), rentalReturn=r(rr, 6),
        flipScore=fs, rentalScore=rs,
        houseScore=hi + D["k"] * (100 - hi) * lo / 100,
        flipMarketScore=r(score(fr, D["flipTypical"], P_FLIP), 4),
        rentalMarketScore=r(score(rr, D["rentTypical"], P_RENT), 4),
        breakEvenYears=r(rent_cash / rent_profit, 4) if rent_profit > 0 else None,
        yearsToEqualFlip=r(flip_profit / rent_profit, 4) if rent_profit > 0 and flip_profit > 0 else None,
        maxOfferFlip=r(max(max_flip, 0)), maxOfferRental=r(max(max_rent, 0)),
        label=label, meetsATarget=flip_ok or rent_ok)


rows = [run(x) for x in json.load(open("data/properties.json"))]
ranked = sorted((x for x in rows if x["status"] != "Pending"), key=lambda x: (not x["meetsATarget"], -x["houseScore"], x["id"]))
json.dump(dict(rankingWithoutPending=[x["id"] for x in ranked], listings=rows),
          open("data/expected-results.json", "w"), indent=2)
for x in ranked:
    print(x["id"], *(round(x[k], 3) for k in ("flipProfit", "flipReturn", "rentalProfit", "rentalReturn", "flipScore", "rentalScore", "houseScore")),
          x["label"], x["breakEvenYears"], x["yearsToEqualFlip"], x["maxOfferFlip"], x["maxOfferRental"])
print(sum(x["meetsATarget"] for x in ranked), "of", len(ranked), "meet a target")
