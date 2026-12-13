from app.llm.base import LLMProvider
from app.llm.huggingface import generate_response


class HuggingFaceProvider(LLMProvider):
    def generate(self, messages: list[dict[str, str]]) -> str:
        return generate_response(messages)
