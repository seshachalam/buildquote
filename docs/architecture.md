# Architecture

BuildQuote is organized as a modular monorepo. FastAPI owns validation, authorization, domain services, persistence and asynchronous import jobs. React consumes REST APIs through feature-level service functions.

The domain hierarchy is Client -> Project -> Quotation -> QuotationRevision -> Sections/Items/Calculations. Future modules such as survey, procurement and execution can attach to Project without changing revision history.

Excel files are documents, not primary records. Upload metadata and immutable source files are stored separately from normalized quotation rows. Redis/Celery-compatible workers are reserved for processing jobs so uploads do not hold HTTP requests open.
