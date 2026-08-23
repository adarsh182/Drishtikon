"""Unit Tests for Sentiment Analysis & Language Detection Service."""

import pytest
from app.services.sentiment_service import (
    analyze_sentiment,
    detect_language,
    _fallback_analyze,
    _map_label_dynamically,
)


class TestLanguageDetection:
    """Test multilingual and code-mixed language detection logic."""

    def test_empty_or_short_text(self):
        lang, conf = detect_language("")
        assert lang == "unknown"
        assert conf == 0.0

        lang, conf = detect_language("hi")
        assert lang == "unknown"
        assert conf == 0.0

    def test_hindi_devanagari_detection(self):
        text = "यह नीति बहुत अच्छी और लाभकारी है"
        lang, conf = detect_language(text)
        assert lang in ("hi", "mixed")
        assert conf > 0.6

    def test_marathi_detection(self):
        text = "हा नियम खूप चांगला आहे आणि शेतकर्‍यांना मदत करेल"
        lang, conf = detect_language(text)
        assert lang in ("mr", "hi", "mixed")
        assert conf > 0.6

    def test_hinglish_detection_latin_script(self):
        text = "ye policy bohot achhi hai aur transparent bhi hai"
        lang, conf = detect_language(text)
        assert lang in ("hinglish", "mixed")
        assert conf >= 0.85

    def test_multiscript_mixed_detection(self):
        # 3 distinct scripts: Latin + Devanagari + Tamil
        text = "ye चीज़ bohot achi hai மற்றும் நன்றி"
        lang, conf = detect_language(text)
        assert lang == "mixed"
        assert conf >= 0.90

    def test_english_detection(self):
        text = "The proposed compliance timeline is clear, fair, and practical for small enterprises."
        lang, conf = detect_language(text)
        assert lang == "en"
        assert conf > 0.80


class TestSentimentAnalysis:
    """Test sentiment evaluation across languages and fallback mechanisms."""

    def test_empty_text_sentiment(self):
        res = analyze_sentiment("   ")
        assert res["sentiment"] == "Neutral"
        assert res["confidence"] == 0.0
        assert res["detected_language"] == "unknown"

    def test_english_positive_sentiment(self):
        text = "We strongly support and welcome this initiative, it brings great clarity and benefits."
        res = analyze_sentiment(text)
        assert res["sentiment"] in ("Positive", "Neutral")
        assert res["confidence"] > 0.5
        assert "detected_language" in res

    def test_english_negative_sentiment(self):
        text = "This penalty is excessive, unfair, and creates an impossible burden for startups."
        res = analyze_sentiment(text)
        assert res["sentiment"] in ("Negative", "Neutral")
        assert res["confidence"] > 0.5

    def test_hindi_positive_sentiment(self):
        text = "यह बहुत अच्छा और पारदर्शी सुधार है।"
        res = analyze_sentiment(text)
        assert res["sentiment"] in ("Positive", "Neutral")

    def test_dynamic_label_mapping(self):
        # Test direct mapping
        assert _map_label_dynamically("positive", 0.9)[0] == "Positive"
        assert _map_label_dynamically("negative", 0.85)[0] == "Negative"
        assert _map_label_dynamically("neutral", 0.7)[0] == "Neutral"

        # Test index labels with id2label dictionary
        id2label = {0: "negative", 1: "neutral", 2: "positive"}
        assert _map_label_dynamically("LABEL_2", 0.95, id2label)[0] == "Positive"
        assert _map_label_dynamically("LABEL_0", 0.91, id2label)[0] == "Negative"
        assert _map_label_dynamically("LABEL_1", 0.88, id2label)[0] == "Neutral"

    def test_keyword_fallback_analyzer(self):
        pos_res = _fallback_analyze("We welcome and commend this fair and good provision.")
        assert pos_res["sentiment"] == "Positive"
        assert pos_res["model_name"] == "keyword-fallback-v1"

        neg_res = _fallback_analyze("This is a severe burden, too costly and impossible problem.")
        assert neg_res["sentiment"] == "Negative"

        neu_res = _fallback_analyze("The document was received on Monday.")
        assert neu_res["sentiment"] == "Neutral"
