from typing import List

from pydantic import BaseModel, Field


class FileChange(BaseModel):
    path: str = Field(min_length=1)
    content: str
    explanation: str = ""


class AgentRequest(BaseModel):
    message: str = Field(min_length=1)
    workspace_context: str = ""


class AgentResponse(BaseModel):
    message: str
    changes: List[FileChange] = Field(default_factory=list)
    requires_approval: bool = True
