#!/usr/bin/env python3
"""Construit public/vehicules.json (structure imbriquee) depuis les CSV agreges.

Entree : data/source/vehicules_agreges.csv (produit par le scraper cardata.wiki).
Sortie : public/vehicules.json
    marques -> modeles -> carburants -> generations (+ moyennes poids / consommation)

Usage: python3 build_data.py
"""

import csv
import json
import os
from collections import OrderedDict

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "data", "source", "vehicules_agreges.csv")
OUT = os.path.join(ROOT, "public", "vehicules.json")


def num(value, digits):
    """Convertit une chaine CSV en nombre arrondi, ou None si vide."""
    value = (value or "").strip()
    if not value:
        return None
    try:
        return round(float(value), digits)
    except ValueError:
        return None


def main():
    with open(SRC, encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        raise SystemExit(f"{SRC} est vide")

    makes = OrderedDict()
    for row in rows:
        make = row["make"].strip()
        model = row["model"].strip()
        fuel = row["fuel"].strip() or "Non renseigné"
        generation = {
            "g": row["generation"].strip(),
            "yf": num(row["year_from"], 0),
            "yt": num(row["year_to"], 0),
            "nv": int(row["n_variants"]),
            "nw": int(row["n_weight"]),
            "wa": num(row["weight_kg_avg"], 0),
            "wn": num(row["weight_kg_min"], 0),
            "wx": num(row["weight_kg_max"], 0),
            "nc": int(row["n_cons"]),
            "ca": num(row["cons_l100_avg"], 1),
            "cn": num(row["cons_l100_min"], 1),
            "cx": num(row["cons_l100_max"], 1),
            "co2": num(row["co2_gkm_avg"], 0),
            "nr": int(row["n_range"]),
            "ra": num(row["range_km_avg"], 0),
            "rn": num(row["range_km_min"], 0),
            "rx": num(row["range_km_max"], 0),
            "nb": int(row["n_battery"]),
            "ba": num(row["battery_kwh_avg"], 1),
            "bn": int(row["n_battery_name"]),
            "nk": int(row["n_kwh100"]),
            "ka": num(row["kwh_100km_avg"], 1),
        }
        model_entry = makes.setdefault(make, OrderedDict()).setdefault(
            model, {"n": model, "fuels": OrderedDict()}
        )
        model_entry["fuels"].setdefault(fuel, []).append(generation)

    def sort_key(gen):
        return (gen["yf"] is None, gen["yf"] or 0)

    out = []
    for make in sorted(makes):
        models = []
        for model in sorted(makes[make]):
            entry = makes[make][model]
            fuels = []
            for fuel in sorted(entry["fuels"]):
                gens = sorted(entry["fuels"][fuel], key=sort_key)
                fuels.append({"f": fuel, "gens": gens})
            variants = sum(g["nv"] for f in fuels for g in f["gens"])
            models.append({"n": model, "nvar": variants, "fuels": fuels})
        out.append({"n": make, "models": models})

    payload = {
        "source": "cardata.wiki — CC BY 4.0",
        "generated": __import__("time").strftime("%Y-%m-%d", __import__("time").gmtime()),
        "makes": out,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    size = os.path.getsize(OUT) / 1024
    n_models = sum(len(m["models"]) for m in out)
    n_gens = sum(len(f["gens"]) for m in out for md in m["models"] for f in md["fuels"])
    print(f"{OUT}: {len(out)} marques, {n_models} modeles, {n_gens} lignes "
          f"poids/conso, {size:.0f} Ko")


if __name__ == "__main__":
    main()
