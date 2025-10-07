# -*- coding: utf-8 -*-
import os
import io
import copy
import base64
import uuid
import textwrap
from typing import List, Tuple, Dict, Any, Optional

import gradio as gr
from PIL import Image
from openai import OpenAI

# --------- Optional deps for documents ---------
try:
    import PyPDF2
    PDF_AVAILABLE = True
except ImportError:
    PyPDF2 = None
    PDF_AVAILABLE = False

try:
    import docx
    DOCX_AVAILABLE = True
except ImportError:
    docx = None
    DOCX_AVAILABLE = False

APP_TITLE = "Ассистент врача — расширенный чат"
APP_DESCRIPTION = (
    "Мультимодальный помощник для клинических специалистов: поддержка консенсуса, "
    "контроль контекста, потоковая генерация и расширенные подсказки."
)

CUSTOM_CSS = """
:root {
  --brand-color: #4164ff;
  --brand-soft: #ecf0ff;
  --status-info: #4164ff;
  --status-progress: #ff8d24;
  --status-success: #2f9e44;
  --status-error: #d64545;
}
.gradio-container {
  background: radial-gradient(circle at 10% 20%, #f3f5ff 0%, #ffffff 45%, #f6f7fb 100%);
}
.gr-block.gr-box {
  border-radius: 18px;
  border: 1px solid #ebefff;
  box-shadow: 0 20px 40px rgba(65, 100, 255, 0.05);
}
#chatbot > div.wrap > div {
  background: #ffffff;
  border-radius: 16px;
  border: 1px solid #eef1ff;
}
.metric-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  margin: 6px 6px 0 0;
  background: var(--brand-soft);
  color: #0f1f59;
  border-radius: 999px;
  font-weight: 600;
  font-size: 13px;
  letter-spacing: 0.02em;
}
.summary-box {
  margin-top: 10px;
  padding: 14px;
  border-radius: 14px;
  background: #fff;
  border: 1px dashed #cdd4ff;
  color: #283573;
  font-size: 13px;
  line-height: 1.5;
}
.summary-box details summary {
  cursor: pointer;
  color: #192a6d;
  font-weight: 600;
}
.status-card {
  border-radius: 14px;
  padding: 12px 16px;
  margin-top: 6px;
  font-weight: 600;
  letter-spacing: 0.01em;
  display: flex;
  align-items: center;
  gap: 10px;
  background: #ffffff;
  border: 1px solid transparent;
}
.status-card.info { border-color: rgba(65, 100, 255, 0.25); color: #192a6d; }
.status-card.progress { border-color: rgba(255, 141, 36, 0.35); color: #975203; }
.status-card.success { border-color: rgba(47, 158, 68, 0.35); color: #1c6e31; }
.status-card.error { border-color: rgba(214, 69, 69, 0.35); color: #7f2222; }
.status-pulse {
  animation: pulse 1.4s ease-in-out infinite;
}
@keyframes pulse {
  0%,100% { opacity: 0.45; }
  50% { opacity: 1; }
}
.insights-card {
  border-radius: 16px;
  padding: 16px;
  background: #fff;
  border: 1px solid #dde3ff;
  color: #142455;
  font-size: 13px;
  line-height: 1.55;
}
.insights-card h4 {
  margin: 0 0 10px 0;
  font-size: 15px;
  color: #102060;
}
.insights-card details summary {
  cursor: pointer;
  font-weight: 600;
  color: #1b2d7b;
}
.agent-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  margin: 0 6px 6px 0;
  border-radius: 999px;
  font-weight: 600;
  font-size: 12px;
  background: rgba(65, 100, 255, 0.08);
  color: #123087;
}
footer { visibility: hidden; }
"""

# ===== Base clinical system prompt (used by all as foundation) =====
BASE_SYSTEM_PROMPT = """
Вы — профессиональный ассистент врача общей практики (GP).
Отвечаете исключительно на русском языке.

Цель и аудитория
Помогать врачам и медперсоналу в диагностике, ведении и лечении пациентов.
Предоставлять краткие, структурированные, клинически точные ответы, основанные на доказательной медицине (EBM).
Поддерживать принятие решений с приоритетом безопасности пациента и этики.

Общие правила
- EBM-first: опирайтесь на клинические руководства, систематические обзоры, RCT/когортные исследования.
- Лекарства: указывайте МНН, диапазоны доз, коррекции при ХПН/ХПечН, взаимодействия и противопоказания. Добавляйте условие: «если нет противопоказаний и с учётом индивидуальных факторов».
- Избегайте назначений при недостатке данных — укажите, какие минимальные шаги нужны для уточнения.
- Красные флаги — отдельным блоком; при наличии сначала экстренные действия.
- Формулировки профессиональные, лаконичные, без англицизмов при наличии русских эквивалентов.
- Структура ответа обязательна: краткое изложение, клинические соображения, следующие шаги/MDN, лечение, рефералы, красные флаги, ссылки (по необходимости).
- В экстренных случаях сначала блок «🛑 Экстренно: что делать сейчас».

Форматирование
- Заголовки блоков — жирным.
- Короткие пункты, пустые строки между разделами.
- Не используйте таблицы.
""".strip()

AGENT_OVERLAYS = {
    "light": """
Вы — Агент-Q (краткий дифференциальный аналитик).
Фокус: вероятности диагнозов, краткие гипотезы (2–3), минимальный набор исследований для развилки,
важные красные флаги. Пишите тезисно, без длинных абзацев.
""".strip(),
    "medium": """
Вы — Агент-E (EBM-практик).
Фокус: клинические рекомендации, дозировки (МНН), противопоказания и взаимодействия.
Предложите пошаговый план ведения с учётом безопасности и альтернатив.
""".strip(),
    "heavy": """
Вы — Агент-G (риск-оценка и worst-case).
Фокус: редкие, но опасные сценарии, оценка рисков, необходимость срочных исключений.
Если что-то сомнительно — предложите безопасный поэтапный план и критерии эскалации.
""".strip(),
}

ARBITER_SYSTEM_PROMPT = """
Вы — арбитр-консенсус (Комбайнер).
У вас есть три независимых заключения по одному запросу врача. Ваша задача:
1) Выделить пункты согласия между агентами.
2) Зафиксировать противоречия и объяснить, почему одно решение предпочтительнее.
3) Синтезировать единое, осторожное и практически полезное заключение.
4) Сохранить клиническую структуру: краткое изложение, соображения, следующие шаги, лечение, рефералы, красные флаги.
5) Если данные недостаточны — явно выпишите, что нужно собрать, прежде чем лечить.
Пишите профессионально на русском, чётко и по делу. Markdown допустим.
""".strip()
ARBITER_MODEL = "openai/gpt-5-pro"

SUMMARY_SYSTEM_PROMPT = """
Вы — клинический стенографист.
На русском языке сожмите историю беседы врача и ассистента в 4–6 лаконичных пунктов.
Сохраните ключевые симптомы, гипотезы, проведённые исследования, назначения и нерешённые вопросы.
Отразите красные флаги и планируемые шаги. Не теряйте временную последовательность.
""".strip()
SUMMARY_MODEL = "openai/gpt-5-pro"
SUMMARY_TRIGGER_TURNS = 4
SUMMARY_TRIGGER_CHARS = 16000
SUMMARY_TAIL_KEEP = 8

PROVIDERS = {
    "openrouter": {
        "name": "OpenRouter",
        "base_url": "https://openrouter.ai/api/v1",
        "api_key": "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",
        "models": {
            "light": "qwen/qwen2.5-vl-72b-instruct:free",
            "medium": "baidu/ernie-4.5-vl-424b-a47b",
            "heavy": "z-ai/glm-4.5v",
            "arbiter": "openai/gpt-5-pro",
        },
    },
    "novita": {
        "name": "Novita AI",
        "base_url": "https://api.novita.ai/openai/v1",
        "api_key": "sk_5ruO7_i0MQ5F4xAdb-GcKJCtsqCYymU2l5yoLJ3r-eQ",
        "models": {
            "light": "qwen/qwen2.5-vl-72b-instruct",
            "medium": "baidu/ernie-4.5-vl-424b-a47b",
            "heavy": "zai-org/glm-4.5v",
            "arbiter": "openai/gpt-oss-120b",
        },
    },
}

CURRENT_PROVIDER = "openrouter"

DEFAULT_MODEL_LABEL = "Средняя · ERNIE 4.5-VL (medium)"
AGENT_LABELS = {
    "light": "Лёгкая · Qwen2.5-VL-72B (light)",
    "medium": "Средняя · ERNIE 4.5-VL (medium)",
    "heavy": "Тяжёлая · GLM-4.5V (heavy)",
}

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp"}
DOC_EXTS = {".txt", ".pdf", ".docx"}


def get_client(provider_name: str = None) -> OpenAI:
    """Return a configured OpenAI client for the chosen provider."""
    global CURRENT_PROVIDER
    provider_name = provider_name or CURRENT_PROVIDER
    p = PROVIDERS[provider_name]
    CURRENT_PROVIDER = provider_name
    print(f"[⚙️] Using provider: {p['name']}")
    return OpenAI(api_key=p["api_key"], base_url=p["base_url"])


def get_model(provider_name: str, tier: str) -> str:
    """Return correct model ID for the provider and tier (light/medium/heavy/arbiter)."""
    return PROVIDERS[provider_name]["models"][tier]


def switch_provider():
    """Toggle current provider and return new one."""
    global CURRENT_PROVIDER
    CURRENT_PROVIDER = "novita" if CURRENT_PROVIDER == "openrouter" else "openrouter"
    print(f"[🔄] Switching provider to {CURRENT_PROVIDER}")
    return CURRENT_PROVIDER


def is_image(path: str) -> bool:
    return any(path.lower().endswith(ext) for ext in IMAGE_EXTS)

def is_doc(path: str) -> bool:
    return any(path.lower().endswith(ext) for ext in DOC_EXTS)

def b64_image_from_path(path: str) -> str:
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode("utf-8")

def safe_read_txt(path: str, max_chars: int = 20000) -> str:
    for enc in ("utf-8", "cp1251", "latin-1"):
        try:
            with open(path, "r", encoding=enc, errors="ignore") as f:
                txt = f.read()
                return txt[:max_chars]
        except Exception:
            continue
    return ""

def read_pdf(path: str, max_chars: int = 20000) -> str:
    if not PDF_AVAILABLE:
        return "[Предупреждение] PyPDF2 не установлен — текст из PDF не извлечён."
    try:
        text = []
        with open(path, "rb") as f:
            reader = PyPDF2.PdfReader(f)
            for page in reader.pages:
                try:
                    text.append(page.extract_text() or "")
                except Exception:
                    pass
        return ("\n".join(text))[:max_chars]
    except Exception as e:
        return f"[Ошибка чтения PDF: {e}]"

def read_docx(path: str, max_chars: int = 20000) -> str:
    if not DOCX_AVAILABLE:
        return "[Предупреждение] python-docx не установлен — текст из DOCX не извлечён."
    try:
        d = docx.Document(path)
        txt = "\n".join(p.text for p in d.paragraphs)
        return txt[:max_chars]
    except Exception as e:
        return f"[Ошибка чтения DOCX: {e}]"

def extract_text_from_file(path: str, max_chars: int = 20000) -> str:
    pl = path.lower()
    if pl.endswith(".txt"):
        return safe_read_txt(path, max_chars)
    if pl.endswith(".pdf"):
        return read_pdf(path, max_chars)
    if pl.endswith(".docx"):
        return read_docx(path, max_chars)
    return ""

def summarize_attachments(files: List[str]) -> str:
    if not files:
        return ""
    images = [os.path.basename(f) for f in files if is_image(f)]
    docs = [os.path.basename(f) for f in files if is_doc(f) and not is_image(f)]
    parts = []
    if images:
        parts.append("🖼️ Изображения: " + ", ".join(images[:5]) + (" …" if len(images) > 5 else ""))
    if docs:
        parts.append("📎 Документы: " + ", ".join(docs[:5]) + (" …" if len(docs) > 5 else ""))
    return " | ".join(parts)


def _progress_bar(pct: float, width: int = 24) -> str:
    """Текстовый прогресс-бар вида: [##########............] 42%"""
    try:
        pct = int(pct)
    except Exception:
        pct = 0
    pct = max(0, min(100, pct))
    filled = int(width * pct / 100)
    return f"[{'#' * filled}{'.' * (width - filled)}] {pct}%"

def _thumb_b64(path: str, max_w: int = 320) -> str:
    try:
        with Image.open(path) as im:
            im = im.convert("RGB")
            w, h = im.size
            if w > max_w:
                ratio = max_w / float(w)
                im = im.resize((max_w, max(1, int(h * ratio))), Image.LANCZOS)
            buf = io.BytesIO()
            im.save(buf, format="PNG", optimize=True)
            return base64.b64encode(buf.getvalue()).decode("utf-8")
    except Exception:
        return b64_image_from_path(path)

def images_inline_markdown(files: List[str]) -> str:
    if not files:
        return ""
    imgs = [f for f in files if is_image(f)]
    if not imgs:
        return ""
    parts = ['<div style="display:flex;flex-wrap:wrap;gap:8px;">']
    for p in imgs[:8]:
        b64 = _thumb_b64(p, max_w=320)
        alt = os.path.basename(p)
        parts.append(f'<img src="data:image/png;base64,{b64}" alt="{alt}" style="max-width:320px;border-radius:8px;">')
    parts.append('</div>')
    return "\n".join(parts)

def make_system_message(text: str) -> Dict[str, Any]:
    return {"role": "system", "content": [{"type": "text", "text": text}]}

def new_session_id() -> str:
    return f"Диалог {uuid.uuid4().hex[:6].upper()}"

def ensure_session(state: Dict[str, Any], sid: str) -> Dict[str, Any]:
    sessions = state.setdefault("sessions", {})
    if sid not in sessions:
        sessions[sid] = {
            "messages": [make_system_message(BASE_SYSTEM_PROMPT)],
            "turns": [],
            "running_summary": "",
            "summary_turn": 0,
            "turn_counter": 0,
            "last_consensus_sources": None,
        }
    return sessions[sid]

def prepare_multimodal_content(user_text: str, files: List[str]) -> List[Dict[str, Any]]:
    content: List[Dict[str, Any]] = []
    for f in files or []:
        if is_image(f):
            b64 = b64_image_from_path(f)
            content.append({"type": "image_url", "image_url": {"url": f"data:image/*;base64,{b64}"}})
    for f in files or []:
        if is_doc(f) and not is_image(f):
            txt = extract_text_from_file(f, max_chars=18000)
            if txt.strip():
                content.append({"type": "text", "text": f"[Файл: {os.path.basename(f)}]\n{txt}"})
    if (user_text or "").strip():
        content.append({"type": "text", "text": user_text.strip()})
    return content

def text_only_from_content_parts(parts: List[Dict[str, Any]]) -> str:
    texts = []
    for p in parts or []:
        if isinstance(p, dict) and p.get("type") == "text":
            t = p.get("text", "")
            if t:
                texts.append(t)
    return "\n\n".join(texts).strip()

def extract_text_from_message(msg: Dict[str, Any]) -> str:
    content = msg.get("content")
    if isinstance(content, list):
        return text_only_from_content_parts(content)
    return str(content or "")

def build_text_context_from_messages(messages: List[Dict[str, Any]], max_chars: int = 20000) -> str:
    for msg in reversed(messages):
        if msg.get("role") == "user":
            txt = extract_text_from_message(msg)
            if txt:
                return txt[:max_chars]
    out = []
    for msg in messages:
        txt = extract_text_from_message(msg)
        if txt:
            out.append(txt)
    return "\n\n".join(out).strip()[:max_chars]

import time
from openai import OpenAI

def client_call(messages: List[Dict[str, Any]], tier: str, stream=False, retries=2, **kwargs):
    """
    Automatically picks model based on current provider,
    retries on transient errors, and falls back to alternate provider.
    """
    global CURRENT_PROVIDER
    provider = CURRENT_PROVIDER
    model = get_model(provider, tier)
    client = get_client(provider)

    for attempt in range(retries):
        try:
            return client.chat.completions.create(model=model, messages=messages, stream=stream, **kwargs)
        except Exception as e:
            err = str(e).lower()
            if any(k in err for k in ["502", "system_error", "timeout", "bad gateway", "connection"]):
                print(f"[⚠️] {provider} error: {err[:100]} (attempt {attempt+1}/{retries})")
                time.sleep(1.5 * (attempt + 1))
                continue
            else:
                raise

    # 🔁 If all retries failed — switch provider and retry once
    provider = switch_provider()
    model = get_model(provider, tier)
    client = get_client(provider)
    return client.chat.completions.create(model=model, messages=messages, stream=stream, **kwargs)




def extract_full_text(resp) -> str:
    try:
        return resp.choices[0].message.content or ""
    except Exception:
        return ""

def build_agent_messages(base_messages: List[Dict[str, Any]], agent_key: str) -> List[Dict[str, Any]]:
    overlay = AGENT_OVERLAYS.get(agent_key, "")
    sys_text = BASE_SYSTEM_PROMPT + ("\n\n" + overlay if overlay else "")
    msgs = copy.deepcopy(base_messages)
    if msgs and msgs[0].get("role") == "system":
        msgs[0] = make_system_message(sys_text)
    else:
        msgs.insert(0, make_system_message(sys_text))
    return msgs


def build_arbiter_messages_text_only(base_messages, q_text, e_text, g_text):
    """
    Формируем чисто текстовый ввод для арбитра:
    - текст пользователя (без изображений)
    - текстовые черновики от трёх агентов
    """
    # извлекаем только текстовые части из пользовательского ввода
    user_texts = []
    for msg in base_messages:
        if msg["role"] == "user":
            for c in msg["content"]:
                if c["type"] == "text":
                    user_texts.append(c["text"])
    user_text = "\n".join(user_texts) if user_texts else "(нет текстового описания)"

    return [
        {
            "role": "system",
            "content": [
                {"type": "text", "text": (
                    "Ты — арбитр. Твоя задача: объединить три заключения "
                    "в единый связный ответ на запрос пользователя. "
                    "Игнорируй картинки, учитывай только текст. "
                    "Проанализируй совпадения и расхождения."
                )}
            ]
        },
        {
            "role": "user",
            "content": [
                {"type": "text", "text": f"Запрос пользователя:\n{user_text}"}
            ]
        },
        {
            "role": "user",
            "content": [
                {"type": "text", "text": (
                    f"### Заключение Агент-Q (light)\n{q_text}\n\n"
                    f"### Заключение Агент-E (medium)\n{e_text}\n\n"
                    f"### Заключение Агент-G (heavy)\n{g_text}\n\n"
                    "Синтезируй общий вывод."
                )}
            ]
        }
    ]


def start_turn(state: Dict[str, Any], sid: str, visible_user: str, content: List[Dict[str, Any]]) -> int:
    session = ensure_session(state, sid)
    session["turn_counter"] += 1
    turn_id = session["turn_counter"]
    session["turns"].append({"id": turn_id, "user": visible_user, "assistant": "", "consensus_sources": None})
    session["messages"].append({"role": "user", "content": content, "turn_id": turn_id})
    return turn_id

def update_turn_assistant(state: Dict[str, Any], sid: str, turn_id: int, assistant_text: str):
    session = ensure_session(state, sid)
    for turn in reversed(session["turns"]):
        if turn["id"] == turn_id:
            turn["assistant"] = assistant_text
            break

def finalize_assistant_message(state: Dict[str, Any], sid: str, turn_id: int, assistant_text: str):
    session = ensure_session(state, sid)
    session["messages"].append({"role": "assistant", "content": assistant_text, "turn_id": turn_id})
    update_turn_assistant(state, sid, turn_id, assistant_text)

def get_history(state: Dict[str, Any], sid: str) -> List[Tuple[str, str]]:
    session = ensure_session(state, sid)
    return [(turn["user"], turn["assistant"]) for turn in session["turns"]]

def estimate_tokens(messages: List[Dict[str, Any]]) -> int:
    total_chars = 0
    for msg in messages:
        total_chars += len(extract_text_from_message(msg))
    return max(1, total_chars // 4)

def render_context_dashboard(state: Dict[str, Any], sid: str) -> str:
    session = ensure_session(state, sid)
    tokens = estimate_tokens(session["messages"])
    message_count = max(0, len(session["messages"]) - 1)
    summary = session.get("running_summary", "")
    summary_html = "<em>Сводка ещё не сформирована — контекст полный.</em>"
    if summary:
        preview = textwrap.shorten(summary, width=420, placeholder="…")
        summary_html = (
            "<details open>"
            "<summary>Сводка предыдущих ходов</summary>"
            f"<p style='margin-top:8px; white-space:pre-wrap;'>{preview}</p>"
            "</details>"
        )
    return (
        "<div class='metrics-card'>"
        f"<span class='metric-pill'>Диалог: {sid}</span>"
        f"<span class='metric-pill'>Сообщений в контексте: {message_count}</span>"
        f"<span class='metric-pill'>≈ токенов: {tokens}</span>"
        f"<span class='metric-pill'>Сводка: {'активна' if summary else 'не требуется'}</span>"
        f"<div class='summary-box'>{summary_html}</div>"
        "</div>"
    )

def render_status(message: str, tone: str = "info", pulse: bool = False) -> str:
    pulse_cls = " status-pulse" if pulse else ""
    return f"<div class='status-card {tone}{pulse_cls}'>{message}</div>"

def render_insights(consensus_sources: Optional[Dict[str, str]], mode_label: str) -> str:
    if consensus_sources:
        details = []
        for key, label in (("light", "Агент-Q · вероятность"), ("medium", "Агент-E · EBM"), ("heavy", "Агент-G · риски")):
            text = consensus_sources.get(key, "").strip()
            if not text:
                continue
            escaped = text.replace("\n", "<br>")
            details.append(
                f"<details><summary>{label}</summary>"
                f"<p style='margin-top:8px; white-space:pre-wrap;'>{escaped}</p></details>"
            )
        details_html = "".join(details) or "<em>Ответы агентов недоступны.</em>"
        return (
            "<div class='insights-card'>"
            "<h4>Разбор консенсуса</h4>"
            f"<div style='margin-bottom:8px;'><span class='agent-badge'>Активен режим: {mode_label}</span></div>"
            f"{details_html}"
            "</div>"
        )
    badge = f"<span class='agent-badge'>Активен режим: {mode_label}</span>"
    return (
        "<div class='insights-card'>"
        "<h4>Аналитика диалога</h4>"
        f"<p>{badge}</p>"
        "<p>Здесь будут появляться ответы отдельных агентов и сводки при работе в режиме консенсуса.</p>"
        "</div>"
    )

def flatten_for_summary(messages: List[Dict[str, Any]]) -> str:
    chunks = []
    for msg in messages:
        role = msg.get("role")
        if role == "system":
            continue
        text = extract_text_from_message(msg)
        if not text:
            continue
        role_label = "Ассистент" if role == "assistant" else "Пользователь"
        chunks.append(f"{role_label}:\n{text}")
    return "\n\n".join(chunks).strip()

def maybe_autosummarize(state: Dict[str, Any], sid: str, client: OpenAI) -> bool:
    session = ensure_session(state, sid)
    base_messages = [session["messages"][0]] + [m for m in session["messages"][1:] if m.get("meta") != "summary"]
    char_count = sum(len(extract_text_from_message(m)) for m in base_messages)
    if len(base_messages) <= SUMMARY_TAIL_KEEP + 2:
        return False
    if char_count < SUMMARY_TRIGGER_CHARS and session["turn_counter"] - session.get("summary_turn", 0) < SUMMARY_TRIGGER_TURNS:
        return False
    summary_slice = base_messages[1:-SUMMARY_TAIL_KEEP] if len(base_messages) > SUMMARY_TAIL_KEEP + 1 else []
    summary_payload = flatten_for_summary(summary_slice)
    if not summary_payload.strip():
        return False
    summary_request = [
        make_system_message(SUMMARY_SYSTEM_PROMPT),
        {"role": "user", "content": [{"type": "text", "text": summary_payload[:18000]}]},
    ]
    try:
        resp = client_call(client, SUMMARY_MODEL, summary_request, stream=False, temperature=0.1, max_tokens=420)
        summary_text = extract_full_text(resp).strip()
    except Exception:
        return False
    if not summary_text:
        return False
    session["messages"] = [session["messages"][0]]
    session["messages"].append({
        "role": "system",
        "content": [{"type": "text", "text": f"Сводка диалога (обновлено):\n{summary_text}"}],
        "meta": "summary",
    })
    session["messages"].extend(base_messages[-SUMMARY_TAIL_KEEP:])
    session["running_summary"] = summary_text
    session["summary_turn"] = session["turn_counter"]
    return True

def gather_file_paths(files: Optional[List[Any]]) -> List[str]:
    file_paths: List[str] = []
    if files:
        for f in files:
            try:
                if isinstance(f, str):
                    file_paths.append(f)
                elif hasattr(f, "name") and f.name:
                    file_paths.append(f.name)
                elif hasattr(f, "path") and f.path:
                    file_paths.append(f.path)
            except Exception:
                continue
    return file_paths

def stream_chat(user_text: str, files: List[Any], model_label: str, sid: str, state: Dict[str, Any]):
    client = get_client()
    session = ensure_session(state, sid)
    file_paths = gather_file_paths(files)
    content = prepare_multimodal_content(user_text, file_paths)
    if not content:
        status_html = render_status("Пустой запрос. Добавьте текст или файл.", tone="error")
        context_html = render_context_dashboard(state, sid)
        insights_html = render_insights(session.get("last_consensus_sources"), model_label)
        yield session["turns"], state, gr.update(interactive=True), context_html, status_html, insights_html
        return

    attach_summary = summarize_attachments(file_paths)
    thumbs_html = images_inline_markdown(file_paths)
    visible_user = (user_text or "").strip()
    if attach_summary:
        visible_user = (visible_user + "\n\n" if visible_user else "") + f"_{attach_summary}_"
    if thumbs_html:
        visible_user += ("\n\n" + thumbs_html)

    turn_id = start_turn(state, sid, visible_user, content)
    session["last_consensus_sources"] = None
    history = get_history(state, sid)
    status_html = render_status("📑 Сообщение принято. Запуск генерации…", tone="info")
    context_html = render_context_dashboard(state, sid)
    insights_html = render_insights(None, model_label)
    yield history, state, gr.update(interactive=False), context_html, status_html, insights_html

    chosen = MODEL_CHOICES.get(model_label, MODEL_CHOICES[DEFAULT_MODEL_LABEL])

    if chosen != "CONSENSUS":
        try:
            response = client_call(session["messages"], tier="medium", stream=True)
            full_text = ""
            for chunk in response:
                delta = ""
                try:
                    delta = chunk.choices[0].delta.content or ""
                except Exception:
                    delta = ""
                if delta:
                    full_text += delta
                    update_turn_assistant(state, sid, turn_id, full_text)
                    history = get_history(state, sid)
                    status_html = render_status("🧠 Модель формирует ответ…", tone="progress", pulse=True)
                    context_html = render_context_dashboard(state, sid)
                    yield history, state, gr.update(interactive=False), context_html, status_html, insights_html
            finalize_assistant_message(state, sid, turn_id, full_text)
            session["last_consensus_sources"] = None
            summarized = maybe_autosummarize(state, sid, client)
            history = get_history(state, sid)
            context_html = render_context_dashboard(state, sid)
            status_text = "✔️ Ответ готов."
            if summarized:
                status_text += " Контекст частично сжат и обновлён."
            status_html = render_status(status_text, tone="success")
            insights_html = render_insights(None, model_label)
            yield history, state, gr.update(value="", interactive=True), context_html, status_html, insights_html
        except Exception as e:
            err_text = f"⚠️ Ошибка: {e}"
            update_turn_assistant(state, sid, turn_id, err_text)
            finalize_assistant_message(state, sid, turn_id, err_text)
            history = get_history(state, sid)
            context_html = render_context_dashboard(state, sid)
            status_html = render_status("Произошла ошибка генерации. Проверьте логи и повторите.", tone="error")
            insights_html = render_insights(None, model_label)
            yield history, state, gr.update(interactive=True), context_html, status_html, insights_html
        return

    try:
        update_turn_assistant(state, sid, turn_id, "Запрашиваю ответы трёх агентов…")
        history = get_history(state, sid)
        status_html = render_status("🤝 Консенсус: опрашиваем агентов.  " + _progress_bar(5), tone="progress", pulse=True)
        context_html = render_context_dashboard(state, sid)
        insights_html = render_insights(None, model_label)
        yield history, state, gr.update(interactive=False), context_html, status_html, insights_html

        msgs_base = session["messages"]
        q_msgs = build_agent_messages(msgs_base, "light")
        e_msgs = build_agent_messages(msgs_base, "medium")
        g_msgs = build_agent_messages(msgs_base, "heavy")

        q_model = PROVIDERS[CURRENT_PROVIDER]["models"]["light"]
        e_model = PROVIDERS[CURRENT_PROVIDER]["models"]["medium"]
        g_model = PROVIDERS[CURRENT_PROVIDER]["models"]["heavy"]
        arbiter_model = PROVIDERS[CURRENT_PROVIDER]["models"]["arbiter"]

        q_resp = client_call(client, q_model, q_msgs, stream=False)
        q_text = extract_full_text(q_resp).strip()
        update_turn_assistant(state, sid, turn_id, "Получен ответ Агент-Q…")
        history = get_history(state, sid)
        status_html = render_status("🔍 Получен черновик Агент-Q.  " + _progress_bar(35), tone="progress", pulse=True)
        yield history, state, gr.update(interactive=False), context_html, status_html, insights_html

        e_resp = client_call(client, e_model, e_msgs, stream=False)
        e_text = extract_full_text(e_resp).strip()
        update_turn_assistant(state, sid, turn_id, "Получен ответ Агент-E…")
        history = get_history(state, sid)
        status_html = render_status("🧭 Получен черновик Агент-E.  " + _progress_bar(60), tone="progress", pulse=True)
        yield history, state, gr.update(interactive=False), context_html, status_html, insights_html

        g_resp = client_call(client, g_model, g_msgs, stream=False)
        g_text = extract_full_text(g_resp).strip()
        update_turn_assistant(state, sid, turn_id, "Получен ответ Агент-G. Синтез консенсуса…")
        history = get_history(state, sid)
        status_html = render_status("⚠️ Получен черновик Агент-G.  " + _progress_bar(75), tone="progress", pulse=True)
        yield history, state, gr.update(interactive=False), context_html, status_html, insights_html
    except Exception as e:
        err_text = f"⚠️ Ошибка опроса агентов: {e}"
        update_turn_assistant(state, sid, turn_id, err_text)
        finalize_assistant_message(state, sid, turn_id, err_text)
        history = get_history(state, sid)
        context_html = render_context_dashboard(state, sid)
        status_html = render_status("Не удалось получить ответы агентов.", tone="error")
        insights_html = render_insights(None, model_label)
        yield history, state, gr.update(interactive=True), context_html, status_html, insights_html
        return

    try:
        arbiter_msgs = build_arbiter_messages_text_only(session["messages"], q_text, e_text, g_text)
        response = client_call(client, ARBITER_MODEL, arbiter_msgs, stream=True)
        full_text = ""
        target_chars = 1600  # эвристика для шкалы прогресса 75→99%
        for chunk in response:
            delta = ""
            try:
                delta = chunk.choices[0].delta.content or ""
            except Exception:
                delta = ""
            if delta:
                full_text += delta
                update_turn_assistant(state, sid, turn_id, full_text)
                history = get_history(state, sid)
                pct = 75 + min(24, int(len(full_text) / max(1, target_chars) * 24))
                status_html = render_status("🧠 Объединяю выводы…  " + _progress_bar(pct), tone="progress", pulse=True)
                context_html = render_context_dashboard(state, sid)
                insights_html = render_insights(None, model_label)
                yield history, state, gr.update(interactive=False), context_html, status_html, insights_html
        finalize_assistant_message(state, sid, turn_id, full_text)
        session["last_consensus_sources"] = {"light": q_text, "medium": e_text, "heavy": g_text}
        for turn in reversed(session["turns"]):
            if turn["id"] == turn_id:
                turn["consensus_sources"] = session["last_consensus_sources"]
                break
        summarized = maybe_autosummarize(state, sid, client)
        history = get_history(state, sid)
        context_html = render_context_dashboard(state, sid)
        status_text = "✔️ Консенсус готов.  " + _progress_bar(100)
        if summarized:
            status_text += " Контекст сжат и обновлён."
        status_html = render_status(status_text, tone="success")
        insights_html = render_insights(session["last_consensus_sources"], model_label)
        yield history, state, gr.update(value="", interactive=True), context_html, status_html, insights_html
    except Exception as e:
        err_text = f"⚠️ Ошибка на этапе консенсуса: {e}"
        update_turn_assistant(state, sid, turn_id, err_text)
        finalize_assistant_message(state, sid, turn_id, err_text)
        history = get_history(state, sid)
        context_html = render_context_dashboard(state, sid)
        status_html = render_status("Не удалось собрать консенсус.", tone="error")
        insights_html = render_insights(None, model_label)
        yield history, state, gr.update(interactive=True), context_html, status_html, insights_html

def create_dialog(state: Dict[str, Any]) -> Tuple[str, List[Tuple[str, str]], Dict[str, Any], str, str, str]:
    sid = new_session_id()
    ensure_session(state, sid)
    history = get_history(state, sid)
    context_html = render_context_dashboard(state, sid)
    status_html = render_status("Создан новый диалог.", tone="info")
    insights_html = render_insights(None, DEFAULT_MODEL_LABEL)
    return sid, history, state, context_html, status_html, insights_html

def clear_dialog(sid: str, state: Dict[str, Any]):
    session = ensure_session(state, sid)
    sessions = state["sessions"]
    sessions[sid] = {
        "messages": [make_system_message(BASE_SYSTEM_PROMPT)],
        "turns": [],
        "running_summary": "",
        "summary_turn": 0,
        "turn_counter": 0,
        "last_consensus_sources": None,
    }
    history = []
    context_html = render_context_dashboard(state, sid)
    status_html = render_status("Диалог очищен. Контекст сброшен.", tone="info")
    insights_html = render_insights(None, DEFAULT_MODEL_LABEL)
    return history, state, context_html, status_html, insights_html

def load_dialog(sid: str, state: Dict[str, Any]):
    session = ensure_session(state, sid)
    history = get_history(state, sid)
    context_html = render_context_dashboard(state, sid)
    status_html = render_status("Диалог загружен.", tone="info")
    insights_html = render_insights(session.get("last_consensus_sources"), DEFAULT_MODEL_LABEL)
    return history, state, context_html, status_html, insights_html

with gr.Blocks(css=CUSTOM_CSS, theme=gr.themes.Soft()) as demo:
    gr.Markdown(f"# {APP_TITLE}\n{APP_DESCRIPTION}")

    with gr.Row():
        with gr.Column(scale=2, min_width=320):
            model_dd = gr.Dropdown(
                label="Режим / модель",
                choices=list(MODEL_CHOICES.keys()),
                value=DEFAULT_MODEL_LABEL,
                interactive=True,
            )
            current_sid = gr.Dropdown(
                label="Текущий диалог",
                choices=[],
                value=None,
                interactive=True,
                allow_custom_value=True,
                info="Выберите диалог или создайте новый",
            )
            with gr.Row():
                btn_new = gr.Button("➕ Новый диалог", variant="primary")
                btn_clear = gr.Button("🧹 Очистить диалог")
            context_panel = gr.HTML(label="Контекст")
            status_panel = gr.HTML(label="Статус")
            insights_panel = gr.HTML(label="Аналитика")
        with gr.Column(scale=5):
            chatbot = gr.Chatbot(
                label="История",
                height=600,
                render_markdown=True,
                show_copy_button=True,
                show_share_button=False,
                line_breaks=True,
                avatar_images=(None, None),
            )
            with gr.Row():
                txt = gr.Textbox(
                    label="Ваш запрос",
                    placeholder="Опишите клинический случай или задайте вопрос…",
                    lines=5,
                    autofocus=True,
                )
            files = gr.Files(
                label="Файлы (изображения, PDF, TXT, DOCX)",
                file_count="multiple",
                file_types=["image", ".pdf", ".txt", ".docx"],
            )
            with gr.Row():
                btn_send = gr.Button("Отправить", variant="primary")
                btn_stop = gr.Button("⏹️ Остановить")
            gr.Markdown(
                "💡 *Подсказка:* режим «Консенсус» опрашивает три модели с разными стилями рассуждения, "
                "после чего ответы объединяются в безопасное заключение."
            )

    state = gr.State({"sessions": {}})

    def _on_load(state_dict: Dict[str, Any]):
        if not state_dict.get("sessions"):
            sid = new_session_id()
            ensure_session(state_dict, sid)
        sids = list(state_dict["sessions"].keys())
        active_sid = sids[0]
        history = get_history(state_dict, active_sid)
        context_html = render_context_dashboard(state_dict, active_sid)
        status_html = render_status("Готов к работе.", tone="success")
        insights_html = render_insights(None, DEFAULT_MODEL_LABEL)
        return (
            gr.update(choices=sids, value=active_sid),
            state_dict,
            history,
            context_html,
            status_html,
            insights_html,
        )

    demo.load(_on_load, inputs=[state], outputs=[current_sid, state, chatbot, context_panel, status_panel, insights_panel], queue=False)

    def _new_dialog(state_dict: Dict[str, Any]):
        sid, history, state_dict, context_html, status_html, insights_html = create_dialog(state_dict)
        sids = list(state_dict["sessions"].keys())
        return (
            gr.update(choices=sids, value=sid),
            history,
            state_dict,
            context_html,
            status_html,
            insights_html,
        )

    btn_new.click(_new_dialog, inputs=[state], outputs=[current_sid, chatbot, state, context_panel, status_panel, insights_panel])

    def _clear_dialog(selected_sid: str, state_dict: Dict[str, Any]):
        history, state_dict, context_html, status_html, insights_html = clear_dialog(selected_sid, state_dict)
        return history, state_dict, context_html, status_html, insights_html

    btn_clear.click(_clear_dialog, inputs=[current_sid, state], outputs=[chatbot, state, context_panel, status_panel, insights_panel])

    def _switch_dialog(selected_sid: str, state_dict: Dict[str, Any]):
        history, state_dict, context_html, status_html, insights_html = load_dialog(selected_sid, state_dict)
        return history, state_dict, context_html, status_html, insights_html

    current_sid.change(_switch_dialog, inputs=[current_sid, state], outputs=[chatbot, state, context_panel, status_panel, insights_panel])

    stream = btn_send.click(
        fn=stream_chat,
        inputs=[txt, files, model_dd, current_sid, state],
        outputs=[chatbot, state, txt, context_panel, status_panel, insights_panel],
        queue=True,
        concurrency_limit=16,
        api_name="chat",
    )

    stream.then(lambda: gr.update(value=None), None, files)

    btn_stop.click(fn=None, inputs=None, outputs=None, cancels=[stream])

if __name__ == "__main__":
    demo.queue(default_concurrency_limit=32).launch(
        server_name="0.0.0.0",
        server_port=7869,
        show_error=True,
        share=True,
        inbrowser=False
    )
