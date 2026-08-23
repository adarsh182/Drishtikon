"""Unit Tests for Multilingual Sentence Embedding Service."""

import pytest
import numpy as np
from app.services.embedding_service import (
    generate_embedding,
    generate_embeddings_batch,
    cosine_similarity,
    find_similar,
    serialize_embedding,
    deserialize_embedding,
)


class TestEmbeddingService:
    """Test vector embedding generation, math routines, and similarity search."""

    def test_empty_text_returns_none(self):
        assert generate_embedding("") is None
        assert generate_embedding("   ") is None

    def test_single_embedding_dimension(self):
        text = "National policy on data governance and citizen privacy."
        emb = generate_embedding(text)
        assert emb is not None
        assert len(emb) == 384
        assert all(isinstance(x, float) for x in emb)

    def test_batch_embedding_generation(self):
        texts = [
            "Data protection regulation",
            "निजी डेटा सुरक्षा नियम",
            "தரவு பாதுகாப்பு விதிமுறைகள்",
        ]
        embs = generate_embeddings_batch(texts, batch_size=2)
        assert len(embs) == 3
        for emb in embs:
            assert emb is not None
            assert len(emb) == 384

    def test_cosine_similarity_identical_vectors(self):
        vec = [0.5, 0.5, 0.5, 0.5]
        score = cosine_similarity(vec, vec)
        assert pytest.approx(score, 1e-4) == 1.0

    def test_cosine_similarity_orthogonal_vectors(self):
        vec_a = [1.0, 0.0]
        vec_b = [0.0, 1.0]
        score = cosine_similarity(vec_a, vec_b)
        assert pytest.approx(score, 1e-4) == 0.0

    def test_cosine_similarity_none_or_zero_vectors(self):
        assert cosine_similarity(None, [1.0, 2.0]) == 0.0
        assert cosine_similarity([1.0, 2.0], None) == 0.0
        assert cosine_similarity([0.0, 0.0], [1.0, 2.0]) == 0.0

    def test_find_similar_ranking(self):
        target = [1.0, 0.0, 0.0]
        candidates = [
            (1, [0.99, 0.01, 0.0]),  # Very similar
            (2, [0.10, 0.90, 0.0]),  # Low similarity
            (3, [0.85, 0.15, 0.0]),  # Moderately similar
        ]
        results = find_similar(target, candidates, threshold=0.70, top_k=2)
        assert len(results) == 2
        assert results[0][0] == 1  # Top match is ID 1
        assert results[1][0] == 3  # Second match is ID 3
        assert results[0][1] >= results[1][1]

    def test_serialization_and_deserialization(self):
        original = [0.123456, -0.789012, 0.345678]
        serialized = serialize_embedding(original)
        assert isinstance(serialized, str)
        assert "[" in serialized

        deserialized = deserialize_embedding(serialized)
        assert deserialized is not None
        assert len(deserialized) == 3
        assert pytest.approx(deserialized[0], 1e-5) == 0.123456

        assert serialize_embedding(None) is None
        assert deserialize_embedding(None) is None
        assert deserialize_embedding("invalid-json") is None
