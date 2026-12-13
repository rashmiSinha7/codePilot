from app.config import LLM_PROVIDER
from app.llm.base import LLMProvider
from app.llm.huggingface_provider import HuggingFaceProvider
from app.llm.ollama import OllamaProvider


def get_llm_provider() -> LLMProvider:
    if LLM_PROVIDER == "ollama":
        return OllamaProvider()
    if LLM_PROVIDER in {"huggingface", "hf"}:
        return HuggingFaceProvider()
    raise ValueError(f"Unsupported LLM_PROVIDER: {LLM_PROVIDER}")
