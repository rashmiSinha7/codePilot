import json
from json import JSONDecodeError

from app.agent.prompts import SYSTEM_PROMPT
from app.llm.factory import get_llm_provider
from app.schemas import AgentResponse


def run_agent(message: str, workspace_context: str) -> AgentResponse:
    user_prompt = f"""USER REQUEST:
{message}

PROJECT CONTEXT:
{workspace_context or "No workspace context was supplied."}

Analyze the project and propose the required changes."""

    response = get_llm_provider().generate(
        [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ]
    )

    try:
        data = json.loads(response)
        return AgentResponse.model_validate(data)
    except (JSONDecodeError, ValueError) as error:
        raise ValueError("AI provider returned invalid agent JSON") from error
