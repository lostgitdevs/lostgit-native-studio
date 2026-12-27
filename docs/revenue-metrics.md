# Revenue & Operational Cost Metrics (Phase 10)

- **Native-Currency Isolation**: `calculateRevenueByCurrency` reports `INR` and `USD` separately—never summing currencies arbitrarily.
- **MRR / ARR**: Normalizes yearly recurring subscriptions (`floor(yearMinor / 12)`) and excludes one-time credit top-up packs (`oneTimeTopupMinor`) from recurring MRR.
- **Operational Costs**: Tracks estimated AI, Cloud Build, and Storage costs (`getEstimatedOperationalCosts`) separately from formal tax/GAAP ledger statements.
