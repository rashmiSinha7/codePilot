from fastapi import FastAPI, HTTPException

from app.agent.orchestrator import run_agent
from app.database import check_database, init_database
from app.schemas import AgentRequest, AgentResponse


app = FastAPI(title="CodePilot AI", version="0.1.0")


@app.on_event("startup")
def startup() -> None:
    init_database()


@app.get("/health")
def health() -> dict[str, str]:
    database_connected = check_database()
    return {
        "status": "running" if database_connected else "degraded",
        "service": "CodePilot AI",
        "database": "connected" if database_connected else "disconnected",
    }


@app.post("/api/agent/chat", response_model=AgentResponse)
def chat(request: AgentRequest) -> AgentResponse:
    try:
        return run_agent(
            message=request.message,
            workspace_context=request.workspace_context,
        )
    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=f"AI provider request failed: {error}",
        ) from error
