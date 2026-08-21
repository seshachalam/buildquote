from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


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
