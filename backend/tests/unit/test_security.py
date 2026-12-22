from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_correct_password_verifies():
    assert verify_password("Test@1234", hash_password("Test@1234"))


def test_wrong_password_is_rejected():
    assert not verify_password("wrong", hash_password("Test@1234"))


def test_same_password_gets_different_hashes():
    assert hash_password("Test@1234") != hash_password("Test@1234")


def test_hash_is_not_the_password():
    assert "Test@1234" not in hash_password("Test@1234")


def test_token_round_trip():
    payload = decode_access_token(create_access_token("anamika", "admin"))
    assert payload["sub"] == "anamika"
    assert payload["role"] == "admin"


def test_tampered_token_is_rejected():
    assert decode_access_token(create_access_token("anamika", "admin") + "x") is None


def test_expired_token_is_rejected():
    expired = jwt.encode(
        {"sub": "anamika", "role": "admin",
         "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM,
    )
    assert decode_access_token(expired) is None


def test_token_signed_with_another_key_is_rejected():
    forged = jwt.encode(
        {"sub": "attacker", "role": "admin",
         "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        "not-the-real-secret-key-0123456789abcdef", algorithm="HS256",
    )
    assert decode_access_token(forged) is None