from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

_hasher = PasswordHasher()


def hash_password(plain: str) -> str:
    """Turn a plain password into a salted hash for storing in the database."""
    return _hasher.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    """Check a typed password against the stored hash."""
    try:
        return _hasher.verify(hashed, plain)
    except VerifyMismatchError:
        return False