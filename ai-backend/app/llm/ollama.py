import logging
from time import perf_counter

from openai import OpenAI

from app.config import OLLAMA_BASE_URL, OLLAMA_MODEL, OLLAMA_TIMEOUT_SECONDS
from app.llm.base import LLMProvider


logger = logging.getLogger(__name__)


class OllamaProvider(LLMProvider):
    def __init__(self) -> None:
        logger.info(
            "Initializing Ollama provider (model=%s, timeout=%ss)",
            OLLAMA_MODEL,
            OLLAMA_TIMEOUT_SECONDS,
        )
        self.client = OpenAI(
            base_url=OLLAMA_BASE_URL,
            api_key="ollama",
            timeout=OLLAMA_TIMEOUT_SECONDS,
        )

    def generate(self, messages: list[dict[str, str]]) -> str:
        started_at = perf_counter()
        logger.info(
            "Sending Ollama chat completion (model=%s, message_count=%d)",
            OLLAMA_MODEL,
            len(messages),
        )
        try:
            response = self.client.chat.completions.create(
                model=OLLAMA_MODEL,
                messages=messages,
                temperature=0.1,
                max_tokens=3000,
                response_format={"type": "json_object"},
                extra_body={"think": False},
            )
            logger.debug(
                "Ollama response received with %d choice(s)",
                len(response.choices),
            )
            content = response.choices[0].message.content or ""
            logger.info(
                "Ollama chat completion finished in %.2fs (%d response characters)",
                perf_counter() - started_at,
                len(content),
            )
            return content
        except Exception:
            logger.exception(
                "Ollama chat completion failed after %.2fs",
                perf_counter() - started_at,
            )
            raise
