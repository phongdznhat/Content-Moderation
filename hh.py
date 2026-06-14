import os
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch
import torch.nn.functional as F
from fastapi.middleware.cors import CORSMiddleware
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app = FastAPI(
    title="Content Moderation API",
    version="1.0.0"
)

# =========================
# Load Models
# =========================

TOXIC_MODEL = "Minhtan210905/phobert-toxic-genz-v2"

toxic_tokenizer = AutoTokenizer.from_pretrained(TOXIC_MODEL)
toxic_model = AutoModelForSequenceClassification.from_pretrained(TOXIC_MODEL)
toxic_model.eval()

TOXIC_MAP = {
    0: "CLEAN",
    1: "OFFENSIVE",
    2: "HATE"
}

SPAM_MODEL = "visolex/phobert-spam-classification"

try:
    spam_tokenizer = AutoTokenizer.from_pretrained(SPAM_MODEL)
    spam_model = AutoModelForSequenceClassification.from_pretrained(SPAM_MODEL)
    spam_model.eval()
    spam_available = True
except Exception as e:
    print("Spam model load failed:", e)
    spam_available = False

SPAM_MAP = {
    0: "NO-SPAM",
    1: "SPAM-1",
    2: "SPAM-2",
    3: "SPAM-3"
}


# =========================
# Request Model
# =========================

class ContentRequest(BaseModel):
    text: str


class BatchContentRequest(BaseModel):
    contents: list[str]


# =========================
# Functions
# =========================

def predict_toxic(text):
    inputs = toxic_tokenizer(
        text,
        return_tensors="pt",
        truncation=True,
        max_length=128,
        padding=True
    )

    with torch.no_grad():
        logits = toxic_model(**inputs).logits
        probs = F.softmax(logits, dim=-1)
        pred = torch.argmax(probs, dim=-1).item()
        conf = probs[0][pred].item()

    return TOXIC_MAP[pred], conf


def predict_spam(text):
    if not spam_available:
        return "NO-SPAM", 0.0

    inputs = spam_tokenizer(
        text,
        return_tensors="pt",
        truncation=True,
        max_length=128,
        padding=True
    )

    with torch.no_grad():
        logits = spam_model(**inputs).logits
        probs = F.softmax(logits, dim=-1)
        pred = torch.argmax(probs, dim=-1).item()
        conf = probs[0][pred].item()

    return SPAM_MAP[pred], conf


def moderate_content(text):
    spam_label, spam_conf = predict_spam(text)
    toxic_label, toxic_conf = predict_toxic(text)

    warnings = []

    if spam_label != "NO-SPAM" and spam_conf > 0.6:
        warnings.append({
            "type": "SPAM",
            "label": spam_label,
            "confidence": round(spam_conf, 4)
        })

    if toxic_label != "CLEAN" and toxic_conf > 0.7:
        warnings.append({
            "type": "TOXIC",
            "label": toxic_label,
            "confidence": round(toxic_conf, 4)
        })

    safe = len(warnings) == 0

    return {
        "text": text,
        "spam": {
            "label": spam_label,
            "confidence": round(spam_conf, 4)
        },
        "toxic": {
            "label": toxic_label,
            "confidence": round(toxic_conf, 4)
        },
        "warnings": warnings,
        "safe": safe,
        "verdict": "SAFE" if safe else "WARNING/REVIEW"
    }


# =========================
# API
# =========================

@app.get("/")
def home():
    return {
        "message": "Content Moderation API Running"
    }


@app.post("/analyze")
def analyze_content(req: ContentRequest):
    if not req.text.strip():
        raise HTTPException(
            status_code=400,
            detail="Text cannot be empty"
        )

    return moderate_content(req.text)


@app.post("/analyze-batch")
def analyze_batch(req: BatchContentRequest):
    results = []

    for content in req.contents:
        results.append(moderate_content(content))

    return {
        "total": len(results),
        "results": results
    }