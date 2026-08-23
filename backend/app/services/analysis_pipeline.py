import logging
from typing import Any

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.comment import Comment, CommentAnalysis
from app.models.consultation import DraftVersion
from app.config import settings
from app.services.aspect_service import classify_aspect, extract_argument_evidence
from app.services.embedding_service import generate_embedding, generate_embeddings_batch, serialize_embedding
from app.services.issue_service import detect_issue
from app.services.sentiment_service import analyze_sentiment, analyze_sentiment_batch

logger = logging.getLogger(__name__)


def analyze_comment_text(text: str) -> dict[str, Any]:
    """Execute complete traceable analysis pipeline on comment text."""
    try:
        # 1. Sentiment & Language Detection
        sentiment_res = analyze_sentiment(text)

        # 2. Multilingual Sentence Embedding
        embedding_vec = generate_embedding(text)

        # 3. Policy Issue Classification (Semantic matching against taxonomy)
        issue_res = detect_issue(text, embedding_vec)

        # 4. Policy Aspect Classification
        aspect, aspect_conf = classify_aspect(text, embedding_vec)

        # 5. Argument Evidence Extraction
        argument_evidence = extract_argument_evidence(text, aspect)

        # 6. English Translation is on-demand (performed when requested by user)
        english_trans = None

        return {
            "sentiment": sentiment_res.get("sentiment", "Neutral"),
            "confidence": sentiment_res.get("confidence", 0.5),
            "model_name": sentiment_res.get("model_name", "unknown"),
            "detected_language": sentiment_res.get("detected_language", "unknown"),
            "language_confidence": sentiment_res.get("language_confidence", 0.0),
            "embedding": serialize_embedding(embedding_vec),
            "embedding_model": settings.embedding_model if embedding_vec else None,
            "issue": issue_res.get("issue", "General Feedback"),
            "issue_confidence": issue_res.get("issue_confidence", 0.35),
            "topics": issue_res.get("topics"),
            "matched_anchor": issue_res.get("matched_anchor"),
            "aspect": aspect,
            "aspect_confidence": aspect_conf,
            "argument_evidence": argument_evidence,
            "english_translation": english_trans,
        }
    except Exception as e:
        logger.error(f"Analysis pipeline error on text: {str(e)}")
        return {
            "sentiment": "Neutral",
            "confidence": 0.5,
            "model_name": "error-fallback",
            "detected_language": "unknown",
            "language_confidence": 0.0,
            "embedding": None,
            "embedding_model": None,
            "topics": None,
            "issue": "General Feedback",
            "issue_confidence": 0.35,
            "matched_anchor": None,
            "aspect": "General",
            "aspect_confidence": 0.0,
            "argument_evidence": text[:200] if text else "",
            "english_translation": None,
        }


def _build_comment_analysis(comment_id: int, result: dict[str, Any]) -> CommentAnalysis:
    """Helper factory function to construct CommentAnalysis entity from analysis dictionary."""
    return CommentAnalysis(
        comment_id=comment_id,
        sentiment=result["sentiment"],
        confidence=result["confidence"],
        model_name=result["model_name"],
        topics=result.get("topics"),
        issue=result.get("issue"),
        issue_confidence=result.get("issue_confidence"),
        detected_language=result.get("detected_language"),
        language_confidence=result.get("language_confidence"),
        embedding=result.get("embedding"),
        aspect=result.get("aspect"),
        aspect_confidence=result.get("aspect_confidence"),
        argument_evidence=result.get("argument_evidence"),
        embedding_model=result.get("embedding_model"),
        english_translation=result.get("english_translation"),
    )


def process_and_store_comments(
    db: Session,
    consultation_id: int,
    version_map: dict[str, int],
    rows: list[dict[str, Any]],
    chunk_size: int = 64,
) -> dict[str, Any]:
    """
    High-throughput vectorized comment analysis and persistence.
    Uses batch ML inference for 10x-30x speedups, commits progress per-chunk,
    and isolates per-row failures so no single row can ever abort an entire upload.
    """
    logger.info(f"Starting vectorized pipeline for consultation #{consultation_id} ({len(rows)} rows, chunk_size={chunk_size})")

    stored = 0
    failed_rows = 0
    row_errors = []
    sentiments = {"Positive": 0, "Negative": 0, "Neutral": 0}
    issues_detected: set[str] = set()

    default_version_id = next(iter(version_map.values())) if version_map else None

    try:
        # Process rows in high-speed vectorized chunks
        for chunk_idx in range(0, len(rows), chunk_size):
            chunk = rows[chunk_idx : chunk_idx + chunk_size]
            # Guard: Safe dictionary access with fallback so a missing key never raises uncaught KeyError
            texts = [str(r.get("comment") or "").strip() for r in chunk]

            # 1. Vectorized Batch ML Inference
            try:
                batch_embeddings = generate_embeddings_batch(texts, batch_size=chunk_size)
            except Exception as emb_err:
                logger.warning(f"Batch embedding fallback to single: {emb_err}")
                batch_embeddings = [generate_embedding(t) for t in texts]

            try:
                batch_sentiments = analyze_sentiment_batch(texts, batch_size=chunk_size)
            except Exception as sent_err:
                logger.warning(f"Batch sentiment fallback to single: {sent_err}")
                batch_sentiments = [analyze_sentiment(t) for t in texts]

            # 2. Build Comment & Analysis Entities
            chunk_items = []
            for row, text, emb_vec, sent_res in zip(chunk, texts, batch_embeddings, batch_sentiments):
                if not text:
                    failed_rows += 1
                    row_errors.append({
                        "row_number": row.get("row_number", -1),
                        "status": "FILTERED",
                        "reason": "Empty comment text in chunk"
                    })
                    continue

                version_key = row.get("version", "v1.0")
                version_id = version_map.get(version_key) or default_version_id
                if not version_id:
                    dv = DraftVersion(consultation_id=consultation_id, version_number=version_key or "v1.0", label=version_key or "v1.0")
                    db.add(dv)
                    db.flush()
                    version_id = dv.id
                    version_map[version_key] = version_id
                    default_version_id = version_id

                try:
                    issue_res = detect_issue(text, emb_vec)
                    aspect, aspect_conf = classify_aspect(text, emb_vec)
                    argument_evidence = extract_argument_evidence(text, aspect)

                    analysis_res = {
                        "sentiment": sent_res.get("sentiment", "Neutral"),
                        "confidence": sent_res.get("confidence", 0.5),
                        "model_name": sent_res.get("model_name", settings.sentiment_model),
                        "detected_language": sent_res.get("detected_language", "unknown"),
                        "language_confidence": sent_res.get("language_confidence", 0.0),
                        "embedding": serialize_embedding(emb_vec),
                        "embedding_model": settings.embedding_model if emb_vec else None,
                        "issue": issue_res.get("issue", "General Feedback"),
                        "issue_confidence": issue_res.get("issue_confidence", 0.35),
                        "topics": issue_res.get("topics"),
                        "matched_anchor": issue_res.get("matched_anchor"),
                        "aspect": aspect,
                        "aspect_confidence": aspect_conf,
                        "argument_evidence": argument_evidence,
                        "english_translation": None,
                    }

                    comment = Comment(
                        consultation_id=consultation_id,
                        version_id=version_id,
                        text=text,
                        section=row.get("section"),
                        subsection=row.get("subsection"),
                        stakeholder_type=row.get("stakeholder") or row.get("stakeholder_type"),
                    )

                    chunk_items.append({
                        "comment": comment,
                        "analysis": analysis_res,
                        "row_number": row.get("row_number", -1),
                    })
                except Exception as row_prep_err:
                    failed_rows += 1
                    row_errors.append({
                        "row_number": row.get("row_number", -1),
                        "status": "FAILED",
                        "reason": f"Analysis preparation failed: {str(row_prep_err)}"
                    })

            # 3. Transactional Batch Database Insertion
            if chunk_items:
                try:
                    with db.begin_nested():
                        for item in chunk_items:
                            db.add(item["comment"])
                        db.flush()

                        for item in chunk_items:
                            res = item["analysis"]
                            sentiments[res["sentiment"]] = sentiments.get(res["sentiment"], 0) + 1
                            if res.get("issue"):
                                issues_detected.add(res["issue"])
                            db.add(_build_comment_analysis(item["comment"].id, res))
                        db.flush()
                    stored += len(chunk_items)
                except SQLAlchemyError as batch_db_err:
                    logger.warning(f"Chunk DB insert failed, falling back to item-by-item: {batch_db_err}")
                    for item in chunk_items:
                        try:
                            with db.begin_nested():
                                db.add(item["comment"])
                                db.flush()
                                res = item["analysis"]
                                sentiments[res["sentiment"]] = sentiments.get(res["sentiment"], 0) + 1
                                if res.get("issue"):
                                    issues_detected.add(res["issue"])
                                db.add(_build_comment_analysis(item["comment"].id, res))
                                db.flush()
                            stored += 1
                        except Exception as single_err:
                            failed_rows += 1
                            row_errors.append({
                                "row_number": item["row_number"],
                                "status": "FAILED",
                                "reason": f"Database insertion failed: {str(single_err)}"
                            })

            # Commit per-chunk to preserve successful progress permanently
            db.commit()

        # Update draft version comment counts
        for vn, vid in version_map.items():
            count = db.query(Comment).filter(Comment.version_id == vid).count()
            db.query(DraftVersion).filter(DraftVersion.id == vid).update({"comment_count": count})
        db.commit()

    except Exception as fatal_err:
        logger.error(f"Ingestion pipeline interrupted or failed: {fatal_err}")
        db.rollback()
        raise

    return {
        "stored": stored,
        "failed": failed_rows,
        "row_errors": row_errors,
        "sentiments": sentiments,
        "issues_detected": list(issues_detected),
    }
