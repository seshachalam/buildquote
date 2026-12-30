from pathlib import Path

from openpyxl import Workbook
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.security import create_access_token
from app.db.session import Base, SessionLocal, normalize_database_url
from app.main import app

test_engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
Base.metadata.create_all(bind=test_engine)
SessionLocal.configure(bind=test_engine)
client = TestClient(app, headers={"Authorization": f"Bearer {create_access_token(settings.admin_username)}"})


def test_business_api_requires_authentication() -> None:
    response = TestClient(app).get("/api/dashboard/summary")
    assert response.status_code == 401


def test_login_rejects_invalid_credentials_including_unicode() -> None:
    for payload in (
        {"username": "admin", "password": "wrong"},
        {"username": "管理员", "password": "密码"},
    ):
        response = TestClient(app).post("/api/auth/login", json=payload)
        assert response.status_code == 401


def test_login_returns_token_for_configured_admin() -> None:
    response = TestClient(app).post(
        "/api/auth/login",
        json={"username": settings.admin_username, "password": settings.admin_password},
    )
    assert response.status_code == 200
    token = response.json()["access_token"]
    current_user = TestClient(app).get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert current_user.status_code == 200
    assert current_user.json()["username"] == settings.admin_username


def test_postgres_database_urls_use_psycopg_driver() -> None:
    assert normalize_database_url("postgres://user:pass@host/db") == "postgresql+psycopg://user:pass@host/db"
    assert normalize_database_url("postgresql://user:pass@host/db") == "postgresql+psycopg://user:pass@host/db"
    assert normalize_database_url("sqlite:///./buildquote.db") == "sqlite:///./buildquote.db"


def test_health() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_dashboard_allows_loopback_frontend_origin() -> None:
    response = client.get(
        "/api/dashboard/summary",
        headers={"Origin": "http://127.0.0.1:5173"},
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:5173"


def test_dashboard_summary_includes_project_and_quotation_portfolio_data() -> None:
    client_response = client.post(
        "/api/clients",
        json={"name": "Executive Dashboard Client", "client_type": "COMPANY"},
    )
    client_id = client_response.json()["id"]
    project_response = client.post(
        "/api/projects",
        json={
            "name": "Executive Dashboard Project",
            "client_id": client_id,
            "status": "IN_PROGRESS",
            "approved_contract_value": 250000,
        },
    )
    project_id = project_response.json()["id"]
    quotation_response = client.post(f"/api/projects/{project_id}/quotation")
    quotation_id = quotation_response.json()["id"]
    revision_response = client.post(
        f"/api/quotations/{quotation_id}/revisions",
        json={"subtotal": 150000, "tax": 27000, "grand_total": 177000},
    )
    assert revision_response.status_code == 201

    response = client.get("/api/dashboard/summary")
    assert response.status_code == 200
    overview = response.json()
    assert overview["active_projects"] >= 1
    assert overview["total_clients"] >= 1
    assert overview["approved_contract_value"] >= 250000
    assert overview["open_quotation_value"] >= 177000
    assert any(project["id"] == project_id for project in overview["recent_projects"])
    assert any(quotation["id"] == quotation_id for quotation in overview["recent_quotations"])


def test_client_and_project_creation() -> None:
    client_response = client.post("/api/clients", json={"name": "RV College", "client_type": "COLLEGE"})
    assert client_response.status_code == 201
    client_id = client_response.json()["id"]

    project_response = client.post(
        "/api/projects",
        json={"name": "RV College PG Classroom Alteration", "client_id": client_id, "project_type": "INSTITUTIONAL"},
    )
    assert project_response.status_code == 201
    assert project_response.json()["project_code"].startswith("PRJ-")


def test_project_requires_existing_client() -> None:
    response = client.post("/api/projects", json={"name": "Orphan Project", "client_id": "missing"})
    assert response.status_code == 422


def test_client_archive_requires_all_projects_to_be_closed() -> None:
    client_response = client.post("/api/clients", json={"name": "Lifecycle Client", "client_type": "COMPANY"})
    client_id = client_response.json()["id"]
    project_response = client.post(
        "/api/projects",
        json={"name": "Lifecycle Project", "client_id": client_id, "status": "IN_PROGRESS"},
    )
    project_id = project_response.json()["id"]
    assert client.post(f"/api/projects/{project_id}/quotation").status_code == 201

    blocked_response = client.post(f"/api/clients/{client_id}/archive")
    assert blocked_response.status_code == 409
    assert "1 open project" in blocked_response.json()["detail"]
    blocked_project_archive = client.post(f"/api/projects/{project_id}/archive")
    assert blocked_project_archive.status_code == 409

    closed_response = client.post(f"/api/projects/{project_id}/close")
    assert closed_response.status_code == 200
    assert closed_response.json()["status"] == "COMPLETED"
    archived_project_response = client.post(f"/api/projects/{project_id}/archive")
    assert archived_project_response.status_code == 200
    assert archived_project_response.json()["status"] == "ARCHIVED"
    archived_create_response = client.post(
        "/api/projects",
        json={"name": "Cannot create archived project", "client_id": client_id, "status": "ARCHIVED"},
    )
    assert archived_create_response.status_code == 422
    archived_response = client.post(f"/api/clients/{client_id}/archive")
    assert archived_response.status_code == 200
    assert archived_response.json()["is_archived"] is True

    rejected_create_response = client.post(
        "/api/projects",
        json={"name": "Cannot use archived client", "client_id": client_id},
    )
    assert rejected_create_response.status_code == 422


def test_quotation_revision_lifecycle() -> None:
    client_response = client.post("/api/clients", json={"name": "Quotation Client", "client_type": "INDIVIDUAL"})
    client_id = client_response.json()["id"]
    project_response = client.post("/api/projects", json={"name": "Quotation Project", "client_id": client_id})
    project_id = project_response.json()["id"]

    quotation_response = client.post(f"/api/projects/{project_id}/quotation")
    assert quotation_response.status_code == 201
    quotation = quotation_response.json()
    assert quotation["quotation_number"].startswith("QT-")
    assert quotation["current_revision_number"] == 0

    same_quotation_response = client.post(f"/api/projects/{project_id}/quotation")
    assert same_quotation_response.json()["id"] == quotation["id"]

    revision_response = client.post(
        f"/api/quotations/{quotation['id']}/revisions",
        json={"subtotal": 1000, "tax": 180, "grand_total": 1180},
    )
    assert revision_response.status_code == 201
    revision = revision_response.json()
    assert revision["revision_number"] == 1
    assert revision["label"] == "Rev 01"
    assert revision["status"] == "DRAFT"

    finalize_response = client.post(f"/api/quotations/revisions/{revision['id']}/finalize")
    assert finalize_response.status_code == 200
    assert finalize_response.json()["status"] == "FINALIZED"

    repeat_finalize_response = client.post(f"/api/quotations/revisions/{revision['id']}/finalize")
    assert repeat_finalize_response.status_code == 409

    quotation_after = client.get(f"/api/projects/{project_id}/quotation").json()
    assert quotation_after["status"] == "FINALIZED"
    assert quotation_after["current_revision_number"] == 1
    assert len(quotation_after["revisions"]) == 1

    quotation_list_response = client.get("/api/quotations")
    assert quotation_list_response.status_code == 200
    listed_quotation = next(item for item in quotation_list_response.json() if item["id"] == quotation["id"])
    assert listed_quotation["project"]["name"] == "Quotation Project"
    assert listed_quotation["project"]["client"]["name"] == "Quotation Client"
    assert listed_quotation["revisions"][0]["status"] == "FINALIZED"


def test_archived_quotation_retains_history_and_rejects_changes() -> None:
    client_response = client.post("/api/clients", json={"name": "Archive Quote Client", "client_type": "COMPANY"})
    project_response = client.post("/api/projects", json={"name": "Archive Quote Project", "client_id": client_response.json()["id"]})
    project_id = project_response.json()["id"]
    quotation = client.post(f"/api/projects/{project_id}/quotation").json()
    revision = client.post(
        f"/api/quotations/{quotation['id']}/revisions",
        json={"subtotal": 1000, "tax": 180, "grand_total": 1180},
    ).json()

    archive_response = client.post(f"/api/quotations/{quotation['id']}/archive")
    assert archive_response.status_code == 200
    assert archive_response.json()["status"] == "ARCHIVED"

    repeated_archive_response = client.post(f"/api/quotations/{quotation['id']}/archive")
    assert repeated_archive_response.status_code == 200
    assert repeated_archive_response.json()["status"] == "ARCHIVED"
    assert client.post(
        f"/api/quotations/{quotation['id']}/revisions",
        json={"subtotal": 2000, "grand_total": 2000},
    ).status_code == 409
    assert client.post(f"/api/quotations/revisions/{revision['id']}/finalize").status_code == 409
    assert client.post(
        f"/api/quotations/{quotation['id']}/imports",
        files={"file": ("upload.xlsx", b"not a workbook")},
    ).status_code == 409

    retained = client.get(f"/api/projects/{project_id}/quotation").json()
    assert retained["status"] == "ARCHIVED"
    assert retained["current_revision_number"] == 1
    assert retained["revisions"][0]["id"] == revision["id"]
    listed = next(item for item in client.get("/api/quotations").json() if item["id"] == quotation["id"])
    assert listed["status"] == "ARCHIVED"


def test_quotation_excel_import_from_real_workbook() -> None:
    client_response = client.post("/api/clients", json={"name": "Import Client", "client_type": "INDIVIDUAL"})
    client_id = client_response.json()["id"]
    project_response = client.post("/api/projects", json={"name": "Import Project", "client_id": client_id})
    project_id = project_response.json()["id"]
    quotation = client.post(f"/api/projects/{project_id}/quotation").json()

    fixture_path = Path(__file__).parent / "fixtures" / "excel" / "Rev 01 alteration - RV College PG Class Room Quotation.xlsx"
    with open(fixture_path, "rb") as file:
        response = client.post(
            f"/api/quotations/{quotation['id']}/imports",
            files={"file": (fixture_path.name, file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        )
    assert response.status_code == 201
    import_record = response.json()
    assert import_record["status"] == "PENDING_REVIEW"
    assert import_record["subtotal"] > 0
    assert len(import_record["parsed_items"]) > 0
    archive_pending_response = client.post(f"/api/quotations/{quotation['id']}/archive")
    assert archive_pending_response.status_code == 409
    assert "pending workbook imports" in archive_pending_response.json()["detail"]

    parsed_sheet_names = {sheet["name"] for sheet in import_record["detected_sheets"] if sheet["parsed"]}
    assert "27.07.26 abs" in parsed_sheet_names
    assert "Plumbing Details " in parsed_sheet_names
    detected_sheets = {sheet["name"]: sheet for sheet in import_record["detected_sheets"]}
    assert detected_sheets["Details "]["classification"] == "QUANTITY_TAKEOFF"
    assert detected_sheets["Steel Bbs"]["classification"] == "STEEL"
    unparsed_sheet_names = {sheet["name"] for sheet in import_record["detected_sheets"] if not sheet["parsed"]}
    assert "Steel Bbs" in unparsed_sheet_names
    assert not any("Sheet 'Details " in warning or "Sheet 'Steel Bbs'" in warning for warning in import_record["warnings"])

    confirm_response = client.post(f"/api/quotations/imports/{import_record['id']}/confirm")
    assert confirm_response.status_code == 201
    revision = confirm_response.json()
    assert revision["source_filename"] == fixture_path.name
    assert revision["subtotal"] == import_record["subtotal"]
    assert len(revision["items"]) == len(import_record["parsed_items"])

    repeat_confirm_response = client.post(f"/api/quotations/imports/{import_record['id']}/confirm")
    assert repeat_confirm_response.status_code == 409


def test_quotation_import_parses_rv_college_style_sheet_without_double_counting_totals(tmp_path: Path) -> None:
    workbook = Workbook()
    details = workbook.active
    details.title = "Details"
    details["A1"] = "Name of Work: Proposed Construction of PG Block Class Room and Toilet"
    details["A2"] = "Name of Client : Sri Ramakrishna Multi Speciality Hospital (RV College)"
    details["A3"] = "Name of Contractor: Unique Fabricators"

    priced = workbook.create_sheet("27.07.26")
    priced["A5"] = "Name of Work: Proposed Construction of PG Block Class Room and Toilet"
    priced["A6"] = "Name of Client : Sri Ramakrishna Multi Speciality Hospital (RV College)"
    priced["A12"] = "Sl.No"
    priced["B12"] = "Description"
    priced["C12"] = "Quantity"
    priced["D12"] = "Unit"
    priced["E12"] = "Rate"
    priced["F12"] = "Amount"
    priced.append(["A", "Ground Floor"])
    priced.append([1, "Earth work excavation", 10, "Cft", 8, 80])
    priced.append(["A", "Total Amount (Excluding GST)", None, None, None, 80])
    priced.append(["B", "Terrace Floor"])
    priced.append([1, "Concrete work", 5, "Cft", 20, 100])
    priced.append(["B", "Total Amount (Excluding GST)", None, None, None, 100])
    priced.append([None, "Lifting Charges 5%", None, None, None, 9])
    priced.append([None, "Amount (A+B)(Excluding GST)", None, None, None, 189])
    priced.append([None, None, None, None, None, 50])

    fixture_path = tmp_path / "rv-college-style.xlsx"
    workbook.save(fixture_path)

    client_response = client.post("/api/clients", json={"name": "RV College", "client_type": "COLLEGE"})
    client_id = client_response.json()["id"]
    project_response = client.post(
        "/api/projects",
        json={"name": "PG Block Construction", "client_id": client_id},
    )
    project_id = project_response.json()["id"]
    quotation = client.post(f"/api/projects/{project_id}/quotation").json()

    with fixture_path.open("rb") as file:
        response = client.post(
            f"/api/quotations/{quotation['id']}/imports",
            files={"file": (fixture_path.name, file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        )

    assert response.status_code == 201
    import_record = response.json()
    assert import_record["workbook_metadata"]["client_name"] == "Sri Ramakrishna Multi Speciality Hospital (RV College)"
    assert import_record["workbook_metadata"]["work_name"] == "Proposed Construction of PG Block Class Room and Toilet"
    assert len(import_record["parsed_items"]) == 3
    assert import_record["subtotal"] == 189
    assert not any("Total Amount" in item["description"] for item in import_record["parsed_items"])


def test_client_stores_business_and_tax_details() -> None:
    response = client.post(
        "/api/clients",
        json={
            "name": "RV College",
            "client_type": "COLLEGE",
            "company_name": "RV Education Trust",
            "primary_contact_name": "Facilities Manager",
            "phone": "9876543210",
            "alternate_phone": "9123456780",
            "email": "facilities@example.com",
            "address": "Main campus",
            "city": "Bengaluru",
            "state": "Karnataka",
            "pin_code": "560001",
            "billing_address": "Accounts office",
            "billing_city": "Bengaluru",
            "billing_state": "Karnataka",
            "billing_pin_code": "560002",
            "gst_registered": True,
            "gst_number": "29ABCDE1234F1Z5",
            "gst_type": "REGULAR",
            "pan_number": "ABCDE1234F",
        },
    )
    assert response.status_code == 201
    body = response.json()
    assert body["company_name"] == "RV Education Trust"
    assert body["gst_number"] == "29ABCDE1234F1Z5"
    assert body["gst_registered"] is True
    assert body["billing_city"] == "Bengaluru"


def test_client_contacts_can_be_added() -> None:
    client_response = client.post("/api/clients", json={"name": "ABC Trust", "client_type": "INSTITUTION"})
    assert client_response.status_code == 201
    client_id = client_response.json()["id"]

    contact_response = client.post(
        f"/api/clients/{client_id}/contacts",
        json={"name": "Mr. Kumar", "role": "Admin", "phone": "9876543210", "contact_type": "ADMIN", "is_primary": True},
    )
    assert contact_response.status_code == 201
    assert contact_response.json()["is_primary"] is True

    contacts_response = client.get(f"/api/clients/{client_id}/contacts")
    assert contacts_response.status_code == 200
    assert contacts_response.json()[0]["name"] == "Mr. Kumar"
