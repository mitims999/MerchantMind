"""Convert downloaded public retail datasets into one tiny schema for benchmarking.

Output CSVs (data/processed/): customer_id, purchase_date (YYYY-MM-DD), amount
One row per customer per invoice/order. Cancelled/returned/anonymous rows are dropped.
These are benchmarks for the churn logic only; they are not kirana data.

Run: python -I scripts/prepare_datasets.py   (needs openpyxl for the Excel file)
"""

import csv
from collections import defaultdict
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "data"
OUT = ROOT / "processed"


def write(name, rows):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    with path.open("w", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["customer_id", "purchase_date", "amount"])
        writer.writerows(sorted(rows, key=lambda r: (r[0], r[1])))
    print(f"{name}: {len(rows)} rows, {len({r[0] for r in rows})} customers")


def cdnow():
    # Format: customer id, YYYYMMDD, CDs purchased, dollar value (whitespace separated).
    # Source file has multiple rows per customer per day, so merge to one visit per day.
    daily = defaultdict(float)
    source = ROOT / "raw/cdnow/extracted/CDNOW_master.txt"
    for line in source.read_text().splitlines():
        parts = line.split()
        if len(parts) != 4:
            continue
        customer, day, _qty, amount = parts
        date = datetime.strptime(day, "%Y%m%d").date().isoformat()
        daily[(customer, date)] += float(amount)
    write(
        "cdnow_transactions.csv", [(c, d, round(a, 2)) for (c, d), a in daily.items()]
    )


def online_retail_ii():
    from openpyxl import load_workbook

    source = ROOT / "raw/online_retail_ii/extracted/online_retail_II.xlsx"
    invoices = {}
    workbook = load_workbook(source, read_only=True, data_only=True)
    for sheet in workbook.worksheets:
        for row in sheet.iter_rows(min_row=2, values_only=True):
            invoice, _stock, _desc, qty, when, price, customer = row[:7]
            if customer is None or invoice is None or str(invoice).startswith("C"):
                continue
            if not qty or not price or qty <= 0 or price <= 0:
                continue
            key = (str(int(customer)), str(invoice))
            date = when.date().isoformat()
            _d, total = invoices.get(key, (date, 0.0))
            invoices[key] = (date, total + qty * price)
    write(
        "online_retail_ii_transactions.csv",
        [(c, d, round(a, 2)) for (c, _inv), (d, a) in invoices.items()],
    )


if __name__ == "__main__":
    cdnow()
    online_retail_ii()
