# Revision Matching

Matching runs deterministically before any optional semantic provider. Priority is exact internal item ID, compatible reference code, normalized description, then section/category/unit similarity. Each result stores method, confidence, old/new snapshots and confirmation state.

Change classes are `ADDED`, `REMOVED`, `MODIFIED`, `UNCHANGED` and `POSSIBLE_MATCH`. Financial values are calculated from stored item fields; AI suggestions cannot change quantity, rates, amount or finalization state. Low-confidence matches require explicit user confirmation.
