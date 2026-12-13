from fastapi.testclient import TestClient

import app.main as main
from app.main import app


client = TestClient(app)


def test_health():
    monkeypatch = __import__("pytest").MonkeyPatch()
    monkeypatch.setattr(main, "check_database", lambda: True)
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "running",
        "service": "CodePilot AI",
        "database": "connected",
    }
    monkeypatch.undo()


def test_chat(monkeypatch):
    monkeypatch.setattr(
        main,
        "run_agent",
        lambda message, workspace_context: main.AgentResponse(
            message="No changes required",
            changes=[],
        ),
    )

    response = client.post(
        "/api/agent/chat",
        json={"message": "Explain this project", "workspace_context": ""},
    )

    assert response.status_code == 200
    assert response.json()["message"] == "No changes required"
