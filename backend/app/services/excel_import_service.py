"""Excel import for priced abstract/quotation sheets (MVP scope).

Only sheets with a detectable "Sl.No | Description | Quantity | Unit | Rate | Amount"
style header are parsed into items. Quantity takeoffs and steel BBS schedules are kept
as source-only sheets; unrecognized sheets are surfaced as warnings.
"""

from dataclasses import dataclass, field

import openpyxl

HEADER_SCAN_ROWS = 30
HEADER_SCAN_COLS = 20


@dataclass
class SheetInfo:
    name: str
    classification: str
    item_count: int
    parsed: bool


@dataclass
class ParsedWorkbook:
    sheets: list[SheetInfo] = field(default_factory=list)
    items: list[dict] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    workbook_metadata: dict[str, str] = field(default_factory=dict)
    subtotal: float = 0
    item_count: int = 0
    section_count: int = 0


def _extract_workbook_metadata(workbook) -> dict[str, str]:
    metadata: dict[str, str] = {}
    labels = {
        "name of work": "work_name",
        "name of client": "client_name",
        "name of contractor": "contractor_name",
        "date": "quotation_date",
    }

    for worksheet in workbook.worksheets:
        for row in worksheet.iter_rows():
            cells = [cell.value for cell in row]
            for index, value in enumerate(cells):
                if not isinstance(value, str):
                    continue
                text = value.strip()
                if not text:
                    continue
                for label, key in labels.items():
                    if key in metadata or not text.lower().startswith(label):
                        continue
                    remainder = text[len(label):].lstrip(" :\t")
                    if remainder:
                        metadata[key] = remainder
                    else:
                        for candidate in cells[index + 1:]:
                            if candidate is not None and str(candidate).strip():
                                metadata[key] = str(candidate).strip()
                                break
    return metadata


def classify_sheet_name(name: str) -> str:
    lowered = name.strip().lower()
    if "plumb" in lowered:
        return "PLUMBING"
    if "steel" in lowered or "bbs" in lowered:
        return "STEEL"
    if lowered == "details" or "quantity survey" in lowered or "takeoff" in lowered:
        return "QUANTITY_TAKEOFF"
    if "electric" in lowered:
        return "ELECTRICAL"
    if "civil" in lowered:
        return "CIVIL"
    if "rate" in lowered:
        return "RATE_MASTER"
    if "chamber" in lowered:
        return "OTHER"
    return "MAIN_QUOTATION"


def _detect_header(worksheet) -> tuple[int | None, dict[str, int]]:
    max_row = min(HEADER_SCAN_ROWS, worksheet.max_row)
    max_col = min(HEADER_SCAN_COLS, worksheet.max_column)
    for row in range(1, max_row + 1):
        col_map: dict[str, int] = {}
        for col in range(1, max_col + 1):
            raw = worksheet.cell(row=row, column=col).value
            if raw is None:
                continue
            text = str(raw).strip().lower()
            if not text:
                continue
            if "description" in text and "description" not in col_map:
                col_map["description"] = col
            elif "sl" in text and "no" in text and "sl_no" not in col_map:
                col_map["sl_no"] = col
            elif text.startswith("quantity") and "quantity" not in col_map:
                col_map["quantity"] = col
            elif text.startswith("unit") and "unit" not in col_map:
                col_map["unit"] = col
            elif text.startswith("rate") and "rate" not in col_map:
                col_map["rate"] = col
            elif text.startswith("amount") and "amount" not in col_map:
                col_map["amount"] = col
        required = {"description", "quantity", "unit"}
        if required.issubset(col_map) and ("rate" in col_map or "amount" in col_map):
            return row, col_map
    return None, {}


def _as_number(value: object) -> float | None:
    return float(value) if isinstance(value, (int, float)) else None


def _extract_items(worksheet, header_row: int, col_map: dict[str, int], sheet_name: str) -> list[dict]:
    items: list[dict] = []
    current_section: str | None = None

    def get(field_name: str, row: int) -> object:
        col = col_map.get(field_name)
        return worksheet.cell(row=row, column=col).value if col else None

    for row in range(header_row + 1, worksheet.max_row + 1):
        sl_no = get("sl_no", row)
        description = get("description", row)
        quantity = get("quantity", row)
        unit = get("unit", row)
        rate = get("rate", row)
        amount = get("amount", row)
        description = description.strip() if isinstance(description, str) else description

        if all(value is None for value in (sl_no, description, quantity, unit, rate, amount)):
            continue

        is_section = isinstance(sl_no, str) and sl_no.strip() and quantity is None and rate is None and amount is None
        if is_section:
            current_section = description or sl_no.strip()
            continue

        if not description:
            continue

        normalized_description = str(description).strip().lower()
        if "total amount" in normalized_description or normalized_description.startswith("amount ("):
            continue

        items.append({
            "section_name": current_section,
            "sl_no": str(sl_no).strip() if sl_no is not None else None,
            "description": description or "",
            "quantity": _as_number(quantity),
            "unit": str(unit).strip() if isinstance(unit, str) else unit,
            "rate": _as_number(rate),
            "amount": _as_number(amount),
            "source_sheet": sheet_name,
            "source_row": row,
        })
    return items


def parse_workbook(path: str) -> ParsedWorkbook:
    workbook = openpyxl.load_workbook(path, data_only=True)
    result = ParsedWorkbook(workbook_metadata=_extract_workbook_metadata(workbook))

    for name in workbook.sheetnames:
        worksheet = workbook[name]
        classification = classify_sheet_name(name)
        header_row, col_map = _detect_header(worksheet)
        if header_row is None:
            result.sheets.append(SheetInfo(name=name, classification=classification, item_count=0, parsed=False))
            if classification not in {"QUANTITY_TAKEOFF", "STEEL"}:
                result.warnings.append(f"Sheet '{name}': no recognizable quotation header found; not imported in this version.")
            continue

        items = _extract_items(worksheet, header_row, col_map, name)
        if classification == "QUANTITY_TAKEOFF":
            classification = "MAIN_QUOTATION"
        result.sheets.append(SheetInfo(name=name, classification=classification, item_count=len(items), parsed=True))
        if not items:
            result.warnings.append(f"Sheet '{name}': header row found but no item rows detected.")
        result.items.extend(items)

    result.subtotal = sum(item["amount"] for item in result.items if item["amount"] is not None)
    result.item_count = len(result.items)
    result.section_count = len({item["section_name"] for item in result.items if item["section_name"]})
    return result
