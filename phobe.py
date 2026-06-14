import os
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
# Nếu cần mirror: os.environ["HF_ENDPOINT"] = "https://hf-mirror.com"

from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch
import torch.nn.functional as F

# ------------------------------
# Model 1: Toxic detection (đã có sẵn)
TOXIC_MODEL = "Minhtan210905/phobert-toxic-genz-v2"
toxic_tokenizer = AutoTokenizer.from_pretrained(TOXIC_MODEL)
toxic_model = AutoModelForSequenceClassification.from_pretrained(TOXIC_MODEL)
toxic_model.eval()

# Mapping nhãn cho model toxic (dựa trên test trước đó)
TOXIC_MAP = {0: "CLEAN", 1: "OFFENSIVE", 2: "HATE"}

# ------------------------------
# Model 2: Spam detection (vẫn tải, nhưng nếu treo thì chuyển sang model nhẹ hơn)
SPAM_MODEL = "visolex/phobert-spam-classification"
try:
    spam_tokenizer = AutoTokenizer.from_pretrained(SPAM_MODEL)
    spam_model = AutoModelForSequenceClassification.from_pretrained(SPAM_MODEL)
    spam_model.eval()
    spam_available = True
except Exception as e:
    print(f"Không thể tải model spam: {e}. Sẽ chỉ chạy toxic detection.")
    spam_available = False

# Mapping nhãn spam (mặc định)
SPAM_MAP = {0: "NO-SPAM", 1: "SPAM-1", 2: "SPAM-2", 3: "SPAM-3"}

def predict_toxic(text):
    inputs = toxic_tokenizer(text, return_tensors="pt", truncation=True, max_length=128, padding=True)
    with torch.no_grad():
        logits = toxic_model(**inputs).logits
        probs = F.softmax(logits, dim=-1)
        pred = torch.argmax(probs, dim=-1).item()
        conf = probs[0][pred].item()
    return TOXIC_MAP[pred], conf

def predict_spam(text):
    if not spam_available:
        return "NO-SPAM", 0.0
    inputs = spam_tokenizer(text, return_tensors="pt", truncation=True, max_length=128, padding=True)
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
        warnings.append(f"Spam: {spam_label} (độ tin cậy {spam_conf:.2%})")
    if toxic_label != "CLEAN" and toxic_conf > 0.7:
        warnings.append(f"Toxic: {toxic_label} (độ tin cậy {toxic_conf:.2%})")
    
    is_safe = len(warnings) == 0
    verdict = "SAFE" if is_safe else "WARNING/REVIEW"
    return {
        "text": text,
        "spam": (spam_label, spam_conf),
        "toxic": (toxic_label, toxic_conf),
        "warnings": warnings,
        "safe": is_safe,
        "verdict": verdict
    }

# Test
test_cases = [
    "cảm ơn bạn",
    "mày ngu vãi",
    "Bán acc liên quân giá rẻ, inbox em ạ!",
    "đồ khốn nạn",
    "dm bạn ơi:), ăn với học ngu vl",
    "mẹ mày"
]

for t in test_cases:
    res = moderate_content(t)
    print(f"\nText: {res['text']}")
    print(f"  Spam: {res['spam'][0]} ({res['spam'][1]:.2%})")
    print(f"  Toxic: {res['toxic'][0]} ({res['toxic'][1]:.2%})")
    print(f"  Cảnh báo: {', '.join(res['warnings']) if res['warnings'] else 'Không'}")
    print(f"  Kết luận: {res['verdict']}")