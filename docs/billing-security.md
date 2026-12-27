# Billing & Commercial Security Controls (Phase 10)

- **Zero Client Price Trust**: Checkout resolves authoritative pricing and discounts exclusively on the server (`CommercialSaaSEngine.createCheckoutSession`).
- **Role Isolation**: Workspace ownership never confers platform admin privileges; viewers cannot initiate billing checkouts; clients cannot insert ledger grants or forge webhook captures.
- **No Raw Card Storage**: Card numbers, CVVs, and raw secrets never touch LostGit databases or frontend logs.
