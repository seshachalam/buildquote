from pathlib import Path

from fastapi.testclient import TestClient

from app.db.session import normalize_database_url
from app.main import app

client = TestClient(app)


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

    parsed_sheet_names = {sheet["name"] for sheet in import_record["detected_sheets"] if sheet["parsed"]}
    assert "27.07.26 abs" in parsed_sheet_names
    assert "Plumbing Details " in parsed_sheet_names
    unparsed_sheet_names = {sheet["name"] for sheet in import_record["detected_sheets"] if not sheet["parsed"]}
    assert "Steel Bbs" in unparsed_sheet_names

    confirm_response = client.post(f"/api/quotations/imports/{import_record['id']}/confirm")
    assert confirm_response.status_code == 201
    revision = confirm_response.json()
    assert revision["source_filename"] == fixture_path.name
    assert revision["subtotal"] == import_record["subtotal"]
    assert len(revision["items"]) == len(import_record["parsed_items"])

    repeat_confirm_response = client.post(f"/api/quotations/imports/{import_record['id']}/confirm")
    assert repeat_confirm_response.status_code == 409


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
