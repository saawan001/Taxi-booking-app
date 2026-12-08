from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient


def test_batch_fare_estimate(client: TestClient):
    res = client.post(
        "/api/bookings/estimate-all/",
        json={
            "pickup_latitude": 30.9010,
            "pickup_longitude": 75.8573,
            "dropoff_latitude": 30.9200,
            "dropoff_longitude": 75.8700,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert "estimates" in data
    assert len(data["estimates"]) >= 1
    assert data["estimates"][0]["final_fare"] > 0


def test_scheduled_booking_and_wallet_receipt(client: TestClient, customer_token: str):
    headers = {"Authorization": f"Bearer {customer_token}"}

    # Top up wallet
    topup_res = client.post("/api/payments/wallet/topup/", json={"amount": 1000}, headers=headers)
    assert topup_res.status_code == 200
    assert topup_res.json()["wallet_balance"] >= 1000

    # Create scheduled booking
    future_time = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
    booking_res = client.post(
        "/api/bookings/",
        json={
            "pickup_address": "Clock Tower, Ludhiana",
            "pickup_latitude": 30.9010,
            "pickup_longitude": 75.8573,
            "dropoff_address": "Sarabha Nagar, Ludhiana",
            "dropoff_latitude": 30.8900,
            "dropoff_longitude": 75.8300,
            "vehicle_category_id": 1,
            "preferred_payment_method": "wallet",
            "is_scheduled": True,
            "scheduled_at": future_time,
        },
        headers=headers,
    )
    assert booking_res.status_code == 201
    booking = booking_res.json()
    assert booking["is_scheduled"] is True
    assert booking["preferred_payment_method"] == "wallet"

    # Pay via wallet and fetch receipt
    order_res = client.post(
        "/api/payments/create-order/",
        json={"booking_id": booking["id"], "method": "wallet"},
        headers=headers,
    )
    assert order_res.status_code == 201
    order_id = order_res.json()["order_id"]

    verify_res = client.post(
        "/api/payments/verify/",
        json={"booking_id": booking["id"], "order_id": order_id},
        headers=headers,
    )
    assert verify_res.status_code == 200
    tx_id = verify_res.json()["id"]

    receipt_res = client.get(f"/api/payments/{tx_id}/receipt/", headers=headers)
    assert receipt_res.status_code == 200
    assert receipt_res.json()["booking_id"] == booking["id"]
    assert receipt_res.json()["status"] == "paid"


def test_admin_v1_requires_auth_and_support_update(
    client: TestClient, customer_user, customer_token: str, admin_token: str
):
    # Unauthenticated access to legacy admin PII endpoints must be rejected
    unauth_res = client.get("/api/v1/admin/customers")
    assert unauth_res.status_code == 401

    # Customer creates support ticket
    ticket_res = client.post(
        "/api/support/tickets/",
        json={
            "subject": "App help needed",
            "description": "Testing support ticket flow end to end.",
            "priority": "medium",
        },
        headers={"Authorization": f"Bearer {customer_token}"},
    )
    assert ticket_res.status_code == 201
    ticket_id = ticket_res.json()["id"]

    # Admin updates ticket status and notes
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    update_res = client.patch(
        f"/api/admin/support/tickets/{ticket_id}/",
        json={"status": "resolved", "admin_notes": "Resolved in test."},
        headers=admin_headers,
    )
    assert update_res.status_code == 200
    assert update_res.json()["status"] == "resolved"
    assert update_res.json()["admin_notes"] == "Resolved in test."

    # Admin toggles customer active status
    toggle_res = client.patch(
        f"/api/admin/customers/{customer_user.id}/status/",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert toggle_res.status_code == 200
    assert toggle_res.json()["is_active"] is False

    # Restore active status
    restore_res = client.patch(
        f"/api/admin/customers/{customer_user.id}/status/",
        json={"is_active": True},
        headers=admin_headers,
    )
    assert restore_res.status_code == 200
    assert restore_res.json()["is_active"] is True


def test_send_otp_customer_and_rider(client: TestClient):
    cust_res = client.post(
        "/api/v1/customer/send-otp",
        json={"email": "otpuser@example.com", "role": 1},
    )
    assert cust_res.status_code == 200
    assert cust_res.json()["success"] is True

    rider_res = client.post(
        "/api/v1/rider/send-otp",
        json={"phone": "+919876543210", "role": 2},
    )
    assert rider_res.status_code == 200
    assert rider_res.json()["success"] is True


def test_ai_plan_ride_with_budget(client: TestClient, customer_token: str):
    res = client.post(
        "/api/ai/plan-ride/",
        json={"prompt": "Book a ride from Railway Station to Model Town under 250"},
        headers={"Authorization": f"Bearer {customer_token}"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["needs_clarification"] is False
    assert data["pickup"] is not None
    assert data["dropoff"] is not None
    assert data["max_budget"] == 250.0
    assert data["recommended_category"] is not None
    assert len(data["options"]) >= 1
