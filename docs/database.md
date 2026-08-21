# Database

The development runtime creates the foundation tables from SQLAlchemy metadata; production deployments should run Alembic migrations. PostgreSQL is the target database and SQLite is only a local fallback when `DATABASE_URL` is omitted.

Foundation tables: `clients`, `client_contacts`, `projects`. The client master stores a generated `CLI-YYYY-NNN` code, identity, company/institution, primary and alternate contacts, registered and billing addresses, website, GST registration/type/GSTIN, PAN, free-text notes, and associated projects. Contacts are separate records so a client can have administrative, engineering, site, accounts, and other representatives. Planned tables include `quotations`, `quotation_revisions`, `quotation_sections`, `quotation_items`, `quotation_item_calculations`, `uploaded_documents`, `revision_item_matches`, `revision_changes`, `audit_logs`, `users`, `roles`, `materials` and `rate_master`.

Use UUID primary keys, foreign keys, indexes on project/client/quotation identifiers, and JSONB snapshots for reproducible revision comparisons. Finalized revisions are immutable by service policy and database constraints should be added as the quotation module lands.
