from pathlib import Path

from openpyxl import Workbook
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.security import create_access_token
from app.db.session import Base, SessionLocal, normalize_database_url
from app.main import app
from app.models.quotation_item import QuotationItem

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


def test_revision_comparison_persists_matches_and_supports_review_decisions() -> None:
    client_response = client.post("/api/clients", json={"name": "Comparison Client", "client_type": "COMPANY"})
    project_response = client.post(
        "/api/projects",
        json={"name": "Comparison Project", "client_id": client_response.json()["id"]},
    )
    quotation = client.post(f"/api/projects/{project_response.json()['id']}/quotation").json()
    first_revision = client.post(
        f"/api/quotations/{quotation['id']}/revisions",
        json={"subtotal": 2550, "grand_total": 2550},
    ).json()
    assert client.post(f"/api/quotations/revisions/{first_revision['id']}/finalize").status_code == 200
    second_revision = client.post(
        f"/api/quotations/{quotation['id']}/revisions",
        json={"subtotal": 2700, "grand_total": 2700},
    ).json()

    old_items = [
        QuotationItem(
            revision_id=first_revision["id"],
            sl_no="1",
            section_name="Civil",
            description="RCC concrete M20",
            quantity=10,
            unit="m3",
            rate=200,
            amount=2000,
            source_sheet="Estimate",
            source_row=10,
        ),
        QuotationItem(
            revision_id=first_revision["id"],
            description='Supply 2" dia pipe',
            quantity=5,
            unit="m",
            rate=100,
            amount=500,
            source_sheet="Estimate",
            source_row=11,
        ),
        QuotationItem(
            revision_id=first_revision["id"],
            description="Excavation trench",
            quantity=1,
            unit="job",
            rate=50,
            amount=50,
            source_sheet="Estimate",
            source_row=12,
        ),
        QuotationItem(
            revision_id=first_revision["id"],
            description="Brick work in CM",
            quantity=5,
            unit="m3",
            rate=100,
            amount=500,
            source_sheet="Estimate",
            source_row=13,
        ),
        QuotationItem(
            revision_id=first_revision["id"],
            section_name="Finishes",
            description="Exterior wall paint finish",
            quantity=3,
            unit="sqm",
            rate=75,
            amount=225,
            source_sheet="Estimate",
            source_row=14,
        ),
    ]
    new_items = [
        QuotationItem(
            revision_id=second_revision["id"],
            sl_no="1",
            section_name="Civil",
            description="RCC concrete M20",
            quantity=12,
            unit="m3",
            rate=200,
            amount=2400,
            source_sheet="Estimate",
            source_row=10,
        ),
        QuotationItem(
            revision_id=second_revision["id"],
            description="Supply 2 inch dia pipe",
            quantity=5,
            unit="m",
            rate=100,
            amount=500,
            source_sheet="Estimate",
            source_row=11,
        ),
        QuotationItem(
            revision_id=second_revision["id"],
            description="Electrical point",
            quantity=1,
            unit="job",
            rate=200,
            amount=200,
            source_sheet="Estimate",
            source_row=12,
        ),
        QuotationItem(
            revision_id=second_revision["id"],
            description="Brick work with CM",
            quantity=5,
            unit="m3",
            rate=100,
            amount=500,
            source_sheet="Estimate",
            source_row=13,
        ),
        QuotationItem(
            revision_id=second_revision["id"],
            section_name="Finishes",
            description="Exterior wall coating finish",
            quantity=3,
            unit="sqm",
            rate=75,
            amount=225,
            source_sheet="Estimate",
            source_row=14,
        ),
    ]
    with SessionLocal() as db:
        db.add_all(old_items + new_items)
        db.commit()

    compare_response = client.post(f"/api/quotations/revisions/{second_revision['id']}/comparison")
    assert compare_response.status_code == 200
    comparison = compare_response.json()
    assert comparison["previous_revision"]["id"] == first_revision["id"]
    assert comparison["revision"]["id"] == second_revision["id"]

    by_type = {}
    for change in comparison["changes"]:
        by_type.setdefault(change["change_type"], []).append(change)
    assert len(by_type["MODIFIED"]) == 1
    assert by_type["MODIFIED"][0]["match_method"] == "REFERENCE_CODE"
    assert by_type["MODIFIED"][0]["financial_impact"] == 400
    assert len(by_type["UNCHANGED"]) == 1
    assert by_type["UNCHANGED"][0]["match_method"] == "DESCRIPTION"
    assert len(by_type["POSSIBLE_MATCH"]) == 2
    assert all(change["resolution"] == "PENDING" for change in by_type["POSSIBLE_MATCH"])
    assert len(by_type["REMOVED"]) == 1
    assert len(by_type["ADDED"]) == 1

    repeated = client.post(f"/api/quotations/revisions/{second_revision['id']}/comparison").json()
    assert repeated["id"] == comparison["id"]
    assert len(repeated["changes"]) == len(comparison["changes"])

    possible = next(
        change for change in by_type["POSSIBLE_MATCH"]
        if change["old_snapshot"]["description"] == "Brick work in CM"
    )
    accepted = client.post(
        f"/api/quotations/comparisons/{comparison['id']}/changes/{possible['id']}/resolve",
        json={"decision": "ACCEPT"},
    )
    assert accepted.status_code == 200
    accepted_change = next(item for item in accepted.json()["changes"] if item["id"] == possible["id"])
    assert accepted_change["change_type"] == "MODIFIED"
    assert accepted_change["resolution"] == "CONFIRMED"

    rejected_suggestion = next(
        change for change in by_type["POSSIBLE_MATCH"]
        if change["old_snapshot"]["description"] == "Exterior wall paint finish"
    )
    rejected = client.post(
        f"/api/quotations/comparisons/{comparison['id']}/changes/{rejected_suggestion['id']}/resolve",
        json={"decision": "REJECT"},
    )
    assert rejected.status_code == 200
    rejected_changes = rejected.json()["changes"]
    assert any(
        change["change_type"] == "ADDED"
        and change["new_snapshot"]["description"] == "Exterior wall coating finish"
        for change in rejected_changes
    )
    assert any(
        change["change_type"] == "REMOVED"
        and change["old_snapshot"]["description"] == "Exterior wall paint finish"
        for change in rejected_changes
    )

    removed = next(
        item for item in rejected_changes
        if item["change_type"] == "REMOVED" and item["old_snapshot"]["description"] == "Excavation trench"
    )
    added = next(
        item for item in rejected_changes
        if item["change_type"] == "ADDED" and item["new_snapshot"]["description"] == "Electrical point"
    )
    manual_match = client.post(
        f"/api/quotations/comparisons/{comparison['id']}/manual-match",
        json={"old_item_id": removed["old_item_id"], "new_item_id": added["new_item_id"]},
    )
    assert manual_match.status_code == 200
    manually_matched_change = next(
        item for item in manual_match.json()["changes"]
        if item["match_method"] == "MANUAL"
        and item["old_snapshot"]
        and item["old_snapshot"]["description"] == "Excavation trench"
    )
    assert manually_matched_change["change_type"] == "MODIFIED"
    assert manually_matched_change["resolution"] == "CONFIRMED"
    assert client.get(f"/api/quotations/comparisons/{comparison['id']}").status_code == 200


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
    project_response = client.post(
        "/api/projects",
        json={"name": "Import Project", "client_id": client_id, "quoted_amount": 123456},
    )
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

    original_items = import_record["parsed_items"]
    first_item = original_items[0]
    edited_amount = float(first_item["amount"] or 0) + 25.5
    confirm_response = client.post(
        f"/api/quotations/imports/{import_record['id']}/confirm",
        json={"item_values": [{"item_index": 0, "amount": edited_amount}]},
    )
    assert confirm_response.status_code == 201
    revision = confirm_response.json()
    assert revision["source_filename"] == fixture_path.name
    assert revision["subtotal"] == round(import_record["subtotal"] + 25.5, 2)
    assert len(revision["items"]) == len(import_record["parsed_items"])
    edited_item = next(
        item for item in revision["items"]
        if item["source_sheet"] == first_item["source_sheet"] and item["source_row"] == first_item["source_row"]
    )
    assert edited_item["amount"] == edited_amount
    assert edited_item["item_order"] == 0
    retained_import = client.get(f"/api/quotations/imports/{import_record['id']}").json()
    assert retained_import["parsed_items"] == original_items

    comparison_before_edit = client.post(f"/api/quotations/revisions/{revision['id']}/comparison").json()
    updated_values = [
        {
            "id": item["id"],
            "quantity": item["quantity"],
            "rate": item["rate"],
            "amount": (item["amount"] or 0) + 1,
        }
        for item in revision["items"]
    ]
    update_response = client.put(
        f"/api/quotations/revisions/{revision['id']}/items",
        json={"items": updated_values},
    )
    assert update_response.status_code == 200
    updated_revision = update_response.json()
    expected_subtotal = round(sum(value["amount"] for value in updated_values), 2)
    assert updated_revision["subtotal"] == expected_subtotal
    assert updated_revision["grand_total"] == expected_subtotal
    comparison_after_edit = client.post(f"/api/quotations/revisions/{revision['id']}/comparison").json()
    assert comparison_after_edit["id"] != comparison_before_edit["id"]

    assert client.post(f"/api/quotations/revisions/{revision['id']}/finalize").status_code == 200
    assert client.put(
        f"/api/quotations/revisions/{revision['id']}/items",
        json={"items": updated_values},
    ).status_code == 409

    clone_response = client.post(
        f"/api/quotations/{quotation['id']}/revisions/from-latest",
        json={"reason": "Customer requested changes"},
    )
    assert clone_response.status_code == 201
    cloned_revision = clone_response.json()
    assert cloned_revision["revision_number"] == 2
    assert cloned_revision["reason"] == "Customer requested changes"
    assert len(cloned_revision["items"]) == len(updated_revision["items"])
    for original, copied in zip(updated_revision["items"], cloned_revision["items"]):
        assert copied["id"] != original["id"]
        assert copied["item_order"] == original["item_order"]
        assert copied["description"] == original["description"]
        assert copied["quantity"] == original["quantity"]
        assert copied["rate"] == original["rate"]
        assert copied["amount"] == original["amount"]

    with fixture_path.open("rb") as file:
        blocked_upload = client.post(
            f"/api/quotations/{quotation['id']}/imports",
            files={"file": (fixture_path.name, file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        )
    assert blocked_upload.status_code == 409
    assert client.get(f"/api/projects/{project_id}").json()["quoted_amount"] == 123456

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
