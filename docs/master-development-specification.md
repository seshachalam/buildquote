# Master Development Specification

## Construction Estimate, Quotation & Revision Management System

**Version:** 1.0 - MVP Foundation  
**Status:** Product and architecture reference

## 1. Purpose and Product Direction

Build a production-quality construction estimate, quotation, and revision management system for a contracting business. This is the first module of a future Construction Business Management / ERP platform.

The system must use real database persistence, backend APIs, frontend workflows, authentication foundations, Excel processing, structured quotation storage, immutable quotation revisions, comparison, audit history, validation, error handling, Docker deployment, and automated tests. It must remain modular and extensible without replacing business behavior with mock screens.

The initial module covers **Project + Excel-based Quotation + Revision Management**. Future project execution, procurement, inventory, billing, labour, and mobile modules must be able to attach to the project domain later.

## 2. Business Context

Typical workflow:

```text
Client
  -> Project Requirement
  -> Site Survey
  -> Architectural / Engineering Understanding
  -> Quantity Survey / Measurement
  -> Detailed Excel Quotation
  -> Quotation Revision
  -> Final Approval
  -> Future Project Execution
```

### Coordinator-provided operational workflow

The project coordinator's flowchart adds the following end-to-end business workflow:

```text
New Client
  -> Enquiry (Email | Phone | Referral | In-person)
  -> Site Visit and capture of requirements / measurements
  -> Quotation Preparation
  -> Internal Check (UF office / Management / MD)
       -> Changes required: create a revised quotation
  -> Submit Quotation to Client
  -> Quotation Discussion
       -> Corrections required: create the next revision, resubmit, and discuss again
       -> No corrections: proceed to PO / Work Order, where applicable
```

The workflow must also allow the exceptions shown in the flowchart:

- In some cases, work starts without a quotation.
- In some cases, work is confirmed orally.
- The handwritten note says the Ramakrishna Group "& all" may provide a PO only after bill completion. Confirm whether this applies only to the Ramakrishna Group or to all clients, and what "bill completion" means, before treating it as a fixed rule.

The flowchart does not establish the order or applicability of the internal reviewers, or define what constitutes a completed bill. Those details require confirmation. This is a business-process requirement beyond the initial Project + Excel Quotation + Revision MVP; the current implementation should not be considered to cover this full workflow.

Supported construction work may include residential, renovation, alteration, commercial, institutional, college, hostel, classroom, office, plumbing, civil, RCC, steel, flooring, electrical, interior, and repair work.

Current quotations are maintained in Excel workbooks containing sheets such as main quotation, civil, RCC, steel, bar bending schedule, plumbing, rate calculations, chambers, materials, labour, and supporting calculations. Excel is an input/output format, never the primary application database.

## 3. Core Domain Model

```text
Client
  |
  +-- Project
        +-- Site
        +-- Survey Information
        +-- Quotation
              +-- Quotation Revision 01
              |     +-- Sections
              |     +-- Items
              |     +-- Calculations
              |     +-- Materials
              +-- Quotation Revision 02
              |     +-- Revision Changes
              +-- Quotation Revision 03
```

There is one logical quotation per project and many revisions per quotation. A revision is not an unrelated quotation. Finalized revisions are immutable historical records; changes require a new revision.

## 4. MVP Modules

### Dashboard

Display total projects, active projects, projects in quotation stage, quotation count, pending reviews, finalized quotations, recent revisions, and recent activity.

### Client Management

Support create, edit, view, search, archive-ready status, multiple contacts, and project association lookup. Generate a client code such as `CLI-2026-001`. Client fields include client ID, type (`INDIVIDUAL`, `COMPANY`, `INSTITUTION`, `COLLEGE`, `SCHOOL`, `OTHER`), name, company/institution, primary contact, alternate contact, phone, alternate phone, email, alternate email, website, registered address, billing address, city, state, country, PIN, GST registration status/type/GSTIN, PAN, free-text notes, created time, and updated time.

Contacts are separate records with name, role, phone, email, contact type (`ADMIN`, `ENGINEER`, `SITE`, `ACCOUNTS`, `OTHER`), and primary flag. A client detail view shows identity, contact information, registered address, tax/billing, contacts, associated projects, and notes.

### Project Management

A project requires a generated ID such as `PRJ-2026-0001`, name, client, type, description, site address, city, state, PIN, status, start date, expected completion date, creator, created time, and updated time.

Project types: New Construction, Renovation, Alteration, Repair, Commercial, Residential, Institutional, Other.

Statuses: Draft, Survey, Quotation Preparation, Quotation Review, Quotation Sent, Revision Requested, Approved, Rejected, On Hold, Execution, Completed.

Project details tabs: Overview, Survey, Quotations, Materials, Documents, Activity. Survey and Materials may begin as placeholders but their extension points must exist.

### Quotation Management

One quotation belongs to one project. Quotation fields include quotation ID, project ID, quotation number such as `QT-2026-00125`, current revision, status, creator, created time, and updated time.

Quotation statuses: Draft, Processing, Pending Review, Approved, Finalized, Archived.

### Quotation Revisions

Each revision stores revision ID, quotation ID, sequential revision number, label (`Rev 01`), source filename, reason, notes, status, subtotal, discount, tax, grand total, creator, created time, approver, and approval time.

Revision statuses: Processing, Draft, Pending Review, Approved, Finalized. Finalized item and financial data cannot be modified directly. A new revision must be created for changes.

## 5. Excel Upload and Import

Accept `.xlsx`, `.xls`, and `.csv`, with `.xlsx` as the MVP priority. The user selects a project, opens Quotations, chooses Upload Quotation, and identifies the upload as either a first quotation or a new revision. New revisions automatically attach to the existing logical quotation.

Always retain the original file and metadata: original filename, stored filename/object key, file size, MIME type, upload date, uploader, project, revision, and document type.

The importer must inspect workbook sheets, names, headers, rows, columns, values, formulas, and relevant merged cells without assuming one fixed workbook layout. Suggested sheet classifications:

```text
MAIN_QUOTATION, CIVIL, RCC, STEEL, PLUMBING, ELECTRICAL,
FLOORING, PAINTING, MATERIAL, RATE_MASTER, CALCULATION,
OTHER, UNKNOWN
```

Classify sheets using names and detected structure where possible. Always allow manual override, ignore, or correction.

### Import workflow

```text
Upload
  -> Validate File
  -> Inspect Workbook
  -> Detect Sheets
  -> Detect Headers
  -> Extract Rows
  -> Identify Sections
  -> Identify Items
  -> Extract Calculations
  -> Normalize Units
  -> Calculate Amounts
  -> Store Structured Data
  -> Generate Summary
  -> User Review
  -> Confirm Import
```

Ambiguous data must not be silently committed. The review screen shows detected sheets, suggested type, item count, section count, calculation count, and potential errors. The user can approve, edit, ignore sheets, change types, or cancel.

Expected import errors include unsupported files, password protection, corrupt workbooks, empty sheets, undetected headers, invalid numbers, unsupported formulas, complex merged cells, and duplicate rows. Errors must be user-friendly and structured.

Support configurable manual column mappings such as reference code, description, quantity, unit, rate, and amount. Mapping templates may be reused later.

Preserve original formulas, calculated values, normalized expressions, source cells/rows, and any interpretation warning. MVP formula support includes `+`, `-`, `*`, `/`, parentheses, and common `SUM`; unsupported formulas remain stored and flagged.

Normalize aliases while preserving original units. Examples: `Sq.ft`, `Sq Ft`, `SQFT`, and `Square Feet` -> `SQFT`; `Cft`, `Cu.ft`, and `Cubic Feet` -> `CFT`; `Rft`, `R.Ft`, and `Running Feet` -> `RFT`.

## 6. Quotation Structure

### Sections

Sections belong to a revision and support parent section ID, code, name, type, display order, and remarks. Nested sections are required, for example Civil Work -> RCC -> Footing, Column, Beam, and Slab.

### Items

Items belong to a revision and optional section. Store item ID, internal item code, reference code, display order, description, category, subcategory, quantity, original unit, normalized unit, material rate, labour rate, other cost, overhead percentage, profit percentage, unit rate, amount, remarks, source sheet, source row, source type, created time, updated time, soft-delete fields, and calculation relationships.

Common units: Nos, Cft, Sqft, Rft, Kg, Ton, Bag, Litre, Cum, Sqm, Job, LS. Decimal quantities are supported.

Source types: `MANUAL`, `EXCEL_IMPORT`, `AI_GENERATED`, `TEMPLATE`, `RATE_MASTER`.

### Calculations

Do not store only final quantity. Preserve parameter names and values, formula expression, calculated result, unit, source cell/row, original Excel formula, and normalized business expression. Example: `Nos x Length x Breadth x Depth` with `1 x 28 x 8 x 5 = 1120 Cft`.

Amounts must recalculate when quantity or rate changes. Manual item editing supports add, delete/soft-delete, rename, move, quantity, rate, calculation, and remarks. Finalized revisions require a new revision for every change.

## 7. Revision Matching and Comparison

When a new revision is uploaded, compare it with the previous revision and store reproducible comparison results. Classify every item as `ADDED`, `REMOVED`, `MODIFIED`, `UNCHANGED`, or `POSSIBLE_MATCH`.

Use this matching order:

1. Exact internal item ID: 100% confidence.
2. Compatible reference code.
3. Normalized description, including case, whitespace, punctuation, inch notation, and abbreviations.
4. Section, category, description, and unit similarity using deterministic rules.
5. Optional AI/semantic matching only for uncertain cases.

AI is optional and modular. It may suggest a match, confidence, and reason, but it may never silently change quantity, rate, amount, delete an item, or finalize a revision.

Default confidence rules:

```text
>= 95%       automatic match
80% - 94%    match highlighted for review
50% - 79%    user confirmation required
< 50%        new item unless manually mapped
```

Compare description, quantity, unit, material rate, labour rate, unit rate, amount, specifications, and calculation parameters. Modified results show field-level old/new values, quantity and rate deltas, financial impact, and calculation differences.

The comparison UI must support expansion, old/new snapshots, calculation details, accept/reject match, manual mapping, mark new, and mark removed.

Persist revision change ID, old/new revision IDs, old/new item IDs, confidence, match method (`EXACT_ID`, `REFERENCE_CODE`, `DESCRIPTION`, `RULE_BASED`, `AI`, `MANUAL`), change type, JSON snapshots, created time, confirmer, and confirmation time.

## 8. Approval Workflow

```text
UPLOADED
  -> PROCESSING
  -> REVIEW_REQUIRED
  -> DRAFT
  -> APPROVED
  -> FINALIZED
```

Users can save draft, approve, finalize, and create the next revision. Finalization is irreversible for that revision's quotation items and financial values.

## 9. Materials and Rate Master

Materials establish an extensible foundation with material ID, code, name, category, subcategory, default unit, brand, specification, and description. Quotation items may link to material requirements containing material, quantity, unit, and source.

Rate Master stores rate ID, item/material, unit, material cost, labour cost, other cost, overhead, profit, final rate, effective dates, creator, and created time. Quotation item rates are snapshots; future rate master changes must not change historical quotations. Rate history is retained.

## 10. Dashboard and Navigation

Use a professional ERP interface with side navigation, breadcrumbs, tabs, tables, search, filters, pagination, status badges, expandable rows, and restrained motion. Main navigation: Dashboard, Projects, Clients, Quotations, Rate Master, Materials, Documents, Reports, Settings. Reports and settings may initially be placeholders.

Project details tabs: Overview, Survey, Quotations, Materials, Documents, Activity. Quotation details tabs: Overview, Items, Calculations, Materials, Revision Comparison, Documents, Activity.

Mandatory MVP search: project name, project ID, and client name. Future search includes quotation number, item description, and reference code.

## 11. Audit and Security Foundation

Record important actions in an audit log: audit ID, entity type, entity ID, action, old value, new value, user ID, and timestamp. Actions include CREATE, UPDATE, DELETE, UPLOAD, IMPORT, APPROVE, and FINALIZE.

Authentication and extensible role-based authorization are required foundations. Roles: ADMIN, BUSINESS_OWNER, PROJECT_MANAGER, QUANTITY_SURVEYOR, ENGINEER, VIEWER. Business owners can approve/finalize; quantity surveyors can create/edit/upload but cannot finalize; viewers are read-only.

## 12. Database and API

Use PostgreSQL with UUID or properly generated internal IDs and foreign keys. Core tables:

```text
users, roles, permissions, user_roles,
clients, projects, project_sites,
quotations, quotation_revisions, quotation_sections,
quotation_items, quotation_item_calculations,
materials, quotation_materials, rate_master, rate_history,
uploaded_documents, revision_item_matches, revision_changes,
audit_logs
```

Index project IDs, client IDs, quotation numbers, revision numbers, internal item codes, reference codes, and searchable descriptions.

REST API groups:

```text
POST/GET/GET by ID/PUT clients
POST/GET/GET by ID/PUT projects
POST project quotation
GET quotation
GET quotation revisions
POST quotation revision upload
```

FastAPI OpenAPI documentation remains enabled at `/swagger`. Upload processing must be asynchronous: store file, create job, return job ID, process in worker, persist result, and let the frontend poll status. Job states: QUEUED, PROCESSING, COMPLETED, FAILED, REVIEW_REQUIRED.

## 13. Technology and Deployment

Preferred stack:

- Frontend: React, TypeScript, Vite, Material UI, TanStack Query/Table, React Hook Form, Zod
- Backend: Python, FastAPI, SQLAlchemy, Pydantic, Alembic
- Database: PostgreSQL
- Jobs: Celery + Redis or a compatible background worker
- Excel: openpyxl and pandas where appropriate
- Development storage: MinIO/local abstraction
- Production storage: S3-compatible object storage

Docker Compose must provide frontend, backend, PostgreSQL, Redis, and MinIO for local development. Production EC2 deployment should use HTTPS, strong secrets, RDS PostgreSQL, S3, and restricted network access where practical.

Environment variables include `DATABASE_URL`, `REDIS_URL`, `STORAGE_TYPE`, S3 endpoint/access/bucket settings, `JWT_SECRET`, `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, and frontend API URL. Secrets must never be committed.

## 14. Testing Requirements

Automated tests must cover:

- Valid, empty, invalid, and missing-header Excel files
- Exact, reference-code, and description matching
- Added, removed, modified, and unchanged items
- Quantity and rate changes
- Finalized revision immutability
- Sequential revisions
- Project/quotation ownership rules
- Major CRUD APIs

Each implementation phase must run focused backend tests and frontend builds, fix errors, verify the feature, and update documentation.

## 15. Implementation Phases

### Phase 1 - Foundation

Docker environment, PostgreSQL, authentication/roles foundation, client CRUD, project CRUD, dashboard. Acceptance: create a client and project.

### Phase 2 - Quotation Core

Quotation, revision, sections, items, calculations, manual editing. Acceptance: create a structured quotation manually.

### Phase 3 - Excel Import

Upload, workbook inspection, sheet detection, header detection, column mapping, extraction, calculations, import review. Acceptance: review structured data before saving.

### Phase 4 - Revision Comparison

Revision upload, deterministic matching, confidence scoring, change detection, comparison UI, manual matching. Acceptance: upload Rev 02 and compare with Rev 01.

### Phase 5 - Finalization and Export

Approval, finalization, audit log, Excel export, PDF export. Acceptance: export a finalized quotation while preserving its history.

## 16. Non-Functional Rules

The system must be reliable, auditable, extensible, secure, maintainable, performant for large Excel files, and approachable for construction business users. Business logic belongs in backend services, not React components. The application must not silently guess ambiguous imports or AI matches, lose original uploads, overwrite history, change financial values without confirmation, or require an AI provider for core functionality.

## 17. Future Modules

Do not implement these in the MVP, but preserve extension points for site survey, drawings, material planning, purchase requests/orders, vendors, inventory, stock, site issue, labour, contractors, daily progress, work orders, billing, invoices, payments, expenses, project costing, profitability, equipment, attendance, payroll, document management, mobile applications, and AI quantity estimation.

## 18. Acceptance Scenario

1. Create client `RV College`.
2. Create project `RV College PG Classroom Alteration`.
3. Upload Revision 01 Excel.
4. Store original file, inspect sheets, extract sections/items/quantities/rates/amounts, and preserve calculations.
5. Review and confirm Revision 01.
6. Upload Revision 02 Excel.
7. Compare against Revision 01 using deterministic matching first.
8. Display added, removed, modified, unchanged, and possible matches.
9. Review ambiguous matches and confirm them.
10. Preserve both revisions permanently.
11. Show revision history, item changes, financial difference, quantity difference, and rate difference.
12. Finalize and export the revision without modifying historical data.

## 19. Completion Standard

The most important success criterion is that a construction business owner can upload an Excel quotation, convert it into structured quotation data, upload an updated quotation later, and clearly understand exactly what was added, removed, modified, or unchanged between revisions while retaining the original files and complete revision history.
