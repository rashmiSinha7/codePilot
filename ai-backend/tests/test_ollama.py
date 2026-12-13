import logging
from types import SimpleNamespace
from unittest.mock import patch

import pytest

from app.llm.ollama import OllamaProvider


def test_generate_logs_completion_without_prompt_content(caplog):
    caplog.set_level(logging.DEBUG)
    response = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content="{}"))]
    )

    with patch("app.llm.ollama.OpenAI") as openai:
        openai.return_value.chat.completions.create.return_value = response
        provider = OllamaProvider()

        assert provider.generate(
            [{"role": "user", "content": "private prompt"}]
        ) == "{}"

    assert "Sending Ollama chat completion" in caplog.text
    assert "Ollama chat completion finished" in caplog.text
    assert "private prompt" not in caplog.text


def test_generate_logs_provider_failure_and_reraises(caplog):
    caplog.set_level(logging.ERROR)

    with patch("app.llm.ollama.OpenAI") as openai:
        openai.return_value.chat.completions.create.side_effect = RuntimeError(
            "provider unavailable"
        )
        provider = OllamaProvider()

        with pytest.raises(RuntimeError, match="provider unavailable"):
            provider.generate([{"role": "user", "content": "private prompt"}])

    assert "Ollama chat completion failed" in caplog.text
    assert "provider unavailable" in caplog.text
    assert "private prompt" not in caplog.text
