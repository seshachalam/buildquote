# Excel Import

The importer will accept `.xlsx` first, with `.xls` and `.csv` adapters. Processing is asynchronous: upload -> validate -> inspect workbook -> detect sheets and headers -> extract rows/calculations -> normalize units -> store a review result.

Ambiguous headers, unsupported formulas, duplicate rows and empty sheets are surfaced as review errors. Each sheet receives a suggested classification such as `MAIN_QUOTATION`, `STEEL`, `PLUMBING`, `RATE_MASTER`, `CALCULATION` or `UNKNOWN`, and the user can override it before confirmation.

Import records preserve original formulas, cached values when present, normalized expressions, original units and source sheet/row references. No ambiguous data should become committed quotation data without user confirmation.
