# Revision Matching

Comparisons are created once per revision against the immediately preceding revision and stored with old/new item snapshots. They never modify quotation items or revision totals. Comparisons are read-only with respect to finalized revisions.

Quotation item IDs are revision-specific, so they cannot identify the same item across revisions. Current matching priority is:

1. A unique serial/reference number (`sl_no`) with compatible section and unit.
2. A unique normalized description, including case, whitespace, punctuation, and inch notation.
3. Mutual-best deterministic description similarity, weighted with section and unit.

Exact reference and description matches are automatic. Similarity matches at 95% or higher are automatic; matches from 50% to below 95% are presented for confirmation. Lower-confidence and ambiguous candidates remain separate added/removed items rather than being silently paired. Users can confirm or reject a suggestion and manually map an unmatched old/new pair. Each result stores its method, confidence, old/new snapshots, and resolution.

Change classes are `ADDED`, `REMOVED`, `MODIFIED`, `UNCHANGED` and `POSSIBLE_MATCH`. Field-level snapshots and amount deltas are calculated from stored item fields. AI/semantic matching is not enabled; it must remain optional and cannot change quantity, rates, amount, or finalization state.

Stable cross-revision item IDs, per-user confirmation attribution, and richer calculation snapshots remain future extensions.
