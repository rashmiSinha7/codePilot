from openai import OpenAI

from app.config import HF_MODEL, HF_TOKEN


client = OpenAI(
    base_url="https://router.huggingface.co/v1",
    api_key=HF_TOKEN or "missing-token",
)


def generate_response(messages: list[dict[str, str]]) -> str:
    if not HF_TOKEN:
        raise RuntimeError("HF_TOKEN is not configured")

    response = client.chat.completions.create(
        model=HF_MODEL,
        messages=messages,
        temperature=0.1,
        max_tokens=5000,
    )
    content = response.choices[0].message.content
    return content or ""
