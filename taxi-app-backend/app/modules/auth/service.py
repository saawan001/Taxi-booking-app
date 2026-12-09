import hmac
import secrets
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple

import httpx
import jwt
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import response
from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_email_verification_token,
    create_refresh_token,
    decode_access_token,
    decode_email_verification_token,
    decode_reset_token,
    hash_password,
    verify_password,
)
from app.models.otp import OtpPurpose
from app.models.revoked_token import RevokedToken
from app.models.user import User, UserRole
from app.modules.auth.schema import (
    AuthLoginRequest,
    AuthRegisterRequest,
    ForgotPasswordRequest,
    GoogleAuthRequest,
    ResetPasswordRequest,
    VerifyEmailRequest,
    VerifyPhoneRequest,
)
from app.modules.customer import helper as customer_helper
from app.modules.customer import otp_service
from app.modules.customer import service as customer_service
from app.services.notifications import create_notification, send_email_if_configured

_ROLE_MAP = {
    "1": UserRole.CUSTOMER,
    "customer": UserRole.CUSTOMER,
    "2": UserRole.RIDER,
    "rider": UserRole.RIDER,
    "driver": UserRole.RIDER,
    "3": UserRole.ADMIN,
    "admin": UserRole.ADMIN,
    "manager": UserRole.ADMIN,
}
LOGIN_OTP = "0124"


def parse_role_input(role: str | int | UserRole | None) -> Optional[UserRole]:
    """Map frontend/backend role representations to internal UserRole enum."""
    if role is None:
        return None
    if isinstance(role, UserRole):
        return role
    key = str(role).strip().lower()
    if key not in _ROLE_MAP:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role '{role}'. Must be one of: customer, rider, driver, manager, admin",
        )
    return _ROLE_MAP[key]


def role_to_str(role: int | UserRole) -> str:
    """Convert internal UserRole integer to frontend string role."""
    r = int(role)
    if r == int(UserRole.CUSTOMER):
        return "customer"
    if r == int(UserRole.RIDER):
        return "rider"
    if r == int(UserRole.ADMIN):
        return "admin"
    return "customer"


def split_full_name(
    full_name: Optional[str],
    first_name: Optional[str] = None,
    last_name: Optional[str] = None,
) -> Tuple[str, str]:
    """Split a full name into (first_name, last_name)."""
    if first_name:
        return first_name.strip(), (last_name or "").strip()
    parts = (full_name or "").strip().split(None, 1)
    if not parts:
        return "User", ""
    return parts[0], parts[1] if len(parts) > 1 else ""


def serialize_auth_user(user: User) -> Dict[str, Any]:
    """Serialize a User ORM instance to frontend-compatible user payload."""
    return {
        "id": user.id,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": user.full_name or f"{user.first_name} {user.last_name}".strip(),
        "email": user.email,
        "phone": user.phone,
        "role": role_to_str(user.role),
        "is_active": user.is_active,
        "is_verified": user.is_verified,
        "email_verified": user.email_verified,
        "phone_verified": user.phone_verified,
        "verification_status": user.verification_status,
        "profile_image_url": user.profile_image_url,
        "avatar_url": user.profile_image_url,
        "language": user.language,
        "city": user.city,
        "latitude": float(user.latitude) if user.latitude is not None else None,
        "longitude": float(user.longitude) if user.longitude is not None else None,
        "referral_code": user.referral_code,
        "referred_by": user.referred_by,
        "is_online": user.is_online,
        "wallet_balance": float(user.wallet_balance) if user.wallet_balance is not None else 0.0,
        "license_number": user.license_number,
        "rating": float(user.rating) if user.rating is not None else 5.0,
        "vehicle_model": user.vehicle_model,
        "vehicle_plate": user.vehicle_plate,
        "created_at": user.created_at,
    }


def issue_token_pair(user: User) -> Dict[str, str]:
    """Issue fresh JWT access and refresh tokens for a user."""
    claims = {"sub": str(user.id), "role": int(user.role)}
    return {
        "access": create_access_token(claims),
        "refresh": create_refresh_token(claims),
    }


def revoke_jwt_token(db: Session, token: str, token_type: str) -> None:
    """Persist a JWT's jti into revoked_tokens if valid and not already revoked."""
    try:
        payload = decode_access_token(token)
    except jwt.PyJWTError:
        return
    jti = payload.get("jti")
    if not jti:
        return
    exists = db.scalar(select(RevokedToken.id).where(RevokedToken.jti == str(jti)))
    if exists is not None:
        return
    exp_ts = payload.get("exp")
    expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc) if exp_ts else None
    sub = payload.get("sub")
    user_id = int(sub) if sub and str(sub).isdigit() else None
    db.add(
        RevokedToken(
            jti=str(jti),
            token_type=token_type,
            user_id=user_id,
            expires_at=expires_at,
        )
    )
    db.commit()


def register_user(db: Session, payload: AuthRegisterRequest) -> Dict[str, Any]:
    """Register a customer (or rider if requested) and return user + JWT pair."""
    role = parse_role_input(payload.role) or UserRole.CUSTOMER
    if role == UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin accounts cannot be self-registered",
        )

    email = customer_helper.normalize_email(payload.email)
    phone = customer_helper.normalize_phone(payload.phone)

    if customer_service.get_user_by_email(db, email=email, role=role):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=response.EMAIL_ALREADY_REGISTERED,
        )

    if customer_service.get_user_by_phone(db, phone=phone, role=role):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=response.PHONE_ALREADY_REGISTERED,
        )

    referred_by_id = None
    if payload.referral_code:
        referrer = customer_service.get_user_by_referral_code(
            db, payload.referral_code.strip().upper()
        )
        if not referrer:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=response.INVALID_REFERRAL_CODE,
            )
        referred_by_id = referrer.id

    first_name, last_name = split_full_name(
        payload.full_name, payload.first_name, payload.last_name
    )

    user = User(
        first_name=first_name,
        last_name=last_name,
        email=email,
        phone=phone,
        hashed_password=hash_password(payload.password),
        role=role,
        referral_code=customer_service.generate_unique_referral_code(db),
        referred_by=referred_by_id,
        is_verified=(role == UserRole.CUSTOMER),
        verification_status="approved" if role == UserRole.CUSTOMER else "pending",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    create_notification(
        db,
        user_id=user.id,
        title="Welcome to Rydr",
        message=f"Hi {first_name}, your Rydr account is ready.",
        notification_type="system",
        commit=True,
    )

    tokens = issue_token_pair(user)
    return {
        "user": serialize_auth_user(user),
        **tokens,
    }


async def google_auth_login(db: Session, payload: GoogleAuthRequest) -> Dict[str, Any]:
    """Authenticate, register, or link a customer/rider using Google OAuth 2.0."""
    role = parse_role_input(payload.role) or UserRole.CUSTOMER
    if role == UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin accounts cannot sign in with Google",
        )

    allowed_client_ids = {
        cid.strip()
        for cid in [
            settings.GOOGLE_CLIENT_ID,
            settings.GOOGLE_ANDROID_CLIENT_ID,
            settings.GOOGLE_IOS_CLIENT_ID,
        ]
        if cid and cid.strip()
    }

    google_data: Dict[str, Any] = {}
    id_token_to_verify = payload.credential
    access_token_to_verify = payload.access_token

    async with httpx.AsyncClient(timeout=12.0) as client:
        if payload.code and not id_token_to_verify and not access_token_to_verify:
            if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Google authorization code flow requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server",
                )
            token_resp = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": payload.code,
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "redirect_uri": payload.redirect_uri or "postmessage",
                    "grant_type": "authorization_code",
                },
            )
            if token_resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Failed to exchange Google authorization code",
                )
            token_json = token_resp.json()
            id_token_to_verify = token_json.get("id_token")
            access_token_to_verify = token_json.get("access_token")

        if id_token_to_verify:
            resp = await client.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": id_token_to_verify},
            )
        elif access_token_to_verify:
            resp = await client.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {access_token_to_verify}"},
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Missing Google token",
            )

        if resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired Google token",
            )
        google_data = resp.json()

        # Verify audience when client IDs are configured on the server
        if allowed_client_ids and id_token_to_verify:
            aud = google_data.get("aud")
            azp = google_data.get("azp")
            if aud not in allowed_client_ids and azp not in allowed_client_ids:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Google token audience does not match this application",
                )

    email = customer_helper.normalize_email(google_data.get("email", ""))
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google account did not provide an email address",
        )

    user = customer_service.get_user_by_email(db, email=email, role=role)
    if not user:
        full_name = (google_data.get("name") or email.split("@")[0]).strip()
        parts = full_name.split(" ", 1)
        first_name = (google_data.get("given_name") or parts[0])[:100]
        last_name = (google_data.get("family_name") or (parts[1] if len(parts) > 1 else ""))[:100]
        synthetic_phone = f"9{secrets.randbelow(900000000) + 100000000}"
        user = User(
            first_name=first_name,
            last_name=last_name,
            email=email,
            phone=synthetic_phone,
            hashed_password=hash_password(secrets.token_urlsafe(24)),
            role=role,
            is_active=True,
            is_verified=role == UserRole.CUSTOMER,
            email_verified=True,
            phone_verified=False,
            profile_image_url=google_data.get("picture"),
            verification_status="approved" if role == UserRole.CUSTOMER else "pending",
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        create_notification(
            db,
            user_id=user.id,
            title="Welcome to Rydr",
            message=f"Hi {first_name}, your Rydr account is ready via Google.",
            notification_type="system",
            commit=True,
        )
    else:
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is currently inactive",
            )
        # Account linking: mark email verified and populate avatar if missing
        changed = False
        if not user.email_verified:
            user.email_verified = True
            changed = True
        if not user.profile_image_url and google_data.get("picture"):
            user.profile_image_url = google_data.get("picture")
            changed = True
        if changed:
            db.commit()
            db.refresh(user)

    tokens = issue_token_pair(user)
    return {
        "user": serialize_auth_user(user),
        **tokens,
    }


def authenticate_login(
    db: Session,
    payload: AuthLoginRequest,
    required_role: UserRole | None = None,
) -> User:
    """Authenticate with a password or the temporary static login OTP."""
    role = parse_role_input(payload.role)
    if required_role is not None:
        if role is not None and role != required_role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This login endpoint does not support the requested role",
            )
        role = required_role

    candidates: list[User] = []

    if payload.email:
        email = customer_helper.normalize_email(payload.email)
        query = select(User).where(User.email == email)
        if role is not None:
            query = query.where(User.role == int(role))
        candidates = list(db.scalars(query).all())
    elif payload.phone:
        phone = customer_helper.normalize_phone(payload.phone)
        query = select(User).where(User.phone == phone)
        if role is not None:
            query = query.where(User.role == int(role))
        candidates = list(db.scalars(query).all())

    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    valid_otp = payload.otp is not None and hmac.compare_digest(payload.otp, LOGIN_OTP)
    if not valid_otp and payload.otp:
        identifier = (
            customer_helper.normalize_email(payload.email)
            if payload.email
            else customer_helper.normalize_phone(payload.phone or "")
        )
        for cand in candidates:
            if int(cand.role) not in (int(UserRole.CUSTOMER), int(UserRole.RIDER)):
                continue
            utype = "rider" if int(cand.role) == int(UserRole.RIDER) else "customer"
            rec, _err = otp_service.verify_otp(
                db,
                identifier=identifier,
                user_type=utype,
                purpose=OtpPurpose.LOGIN,
                otp_code=payload.otp.strip(),
            )
            if rec is not None:
                otp_service.mark_otp_used(db, rec)
                valid_otp = True
                break
    otp_candidates = [
        candidate
        for candidate in candidates
        if int(candidate.role) in (int(UserRole.CUSTOMER), int(UserRole.RIDER))
    ]
    if valid_otp and role is None and len(otp_candidates) > 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Role is required when the identifier matches multiple accounts",
        )
    matched_user = next(
        (
            candidate
            for candidate in candidates
            if (valid_otp and candidate in otp_candidates)
            or (
                payload.password is not None
                and verify_password(payload.password, candidate.hashed_password)
            )
        ),
        None,
    )

    if not matched_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    if not matched_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=response.ACCOUNT_INACTIVE,
        )

    return matched_user


def login_user(
    db: Session,
    payload: AuthLoginRequest,
    required_role: UserRole | None = None,
) -> Dict[str, Any]:
    """Authenticate a user with role awareness and return user + access/refresh JWTs."""
    matched_user = authenticate_login(db, payload, required_role=required_role)
    tokens = issue_token_pair(matched_user)
    return {
        "user": serialize_auth_user(matched_user),
        **tokens,
    }


def refresh_access_token(db: Session, refresh_token: str) -> Dict[str, str]:
    """Validate a refresh token, rotate it, and issue a new access/refresh pair."""
    try:
        payload = decode_access_token(refresh_token)
        if payload.get("scope") != "refresh":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token scope",
            )
        user_id = int(payload.get("sub"))
        jti = payload.get("jti")
    except HTTPException:
        raise
    except (jwt.PyJWTError, TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    if jti:
        revoked = db.scalar(
            select(RevokedToken.id).where(RevokedToken.jti == str(jti))
        )
        if revoked is not None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token has been revoked",
            )

    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
        )

    revoke_jwt_token(db, refresh_token, "refresh")
    return issue_token_pair(user)


def forgot_password(db: Session, payload: ForgotPasswordRequest) -> Dict[str, Any]:
    """Create a password reset OTP and email reset token if the account exists."""
    role = parse_role_input(payload.role)
    email = customer_helper.normalize_email(payload.email)
    query = select(User).where(User.email == email)
    if role is not None:
        query = query.where(User.role == int(role))
    user = db.scalars(query).first()

    if not user:
        return {
            "message": "If an account with that email exists, password reset instructions have been sent.",
            "email_dispatched": False,
        }

    user_role_name = UserRole(int(user.role)).name.lower()
    otp_code = otp_service.generate_otp(
        db,
        identifier=email,
        user_type=user_role_name,
        purpose=OtpPurpose.FORGOT_PASSWORD,
        user_id=user.id,
        expiry_minutes=15,
    )
    dispatched = send_email_if_configured(
        email,
        "Rydr Password Reset OTP",
        f"Your Rydr password reset code is: {otp_code} (valid for 15 minutes).",
    )
    return {
        "message": "If an account with that email exists, password reset instructions have been sent.",
        "email_dispatched": dispatched,
    }


def reset_password(db: Session, payload: ResetPasswordRequest) -> Dict[str, str]:
    """Reset password via signed reset JWT or (email + 6-digit OTP)."""
    token = payload.token.strip()

    # Path 1: 6-digit OTP with email
    if payload.email and token.isdigit() and len(token) == 6:
        email = customer_helper.normalize_email(payload.email)
        role = parse_role_input(payload.role)
        query = select(User).where(User.email == email)
        if role is not None:
            query = query.where(User.role == int(role))
        user = db.scalars(query).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=response.USER_NOT_FOUND,
            )
        user_role_name = UserRole(int(user.role)).name.lower()
        otp_record, err = otp_service.verify_otp(
            db,
            identifier=email,
            user_type=user_role_name,
            purpose=OtpPurpose.FORGOT_PASSWORD,
            otp_code=token,
        )
        if err or not otp_record:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=err or response.INCORRECT_OTP,
            )
        customer_service.update_customer_password(
            db, user=user, hashed_password=hash_password(payload.password)
        )
        otp_service.mark_otp_used(db, otp_record)
        return {"message": response.PASSWORD_RESET_SUCCESSFULLY}

    # Path 2: Signed reset JWT token
    token_data = decode_reset_token(token)
    identifier = token_data.get("sub")
    user_type = token_data.get("user_type")
    jti = token_data.get("jti")
    if not identifier or not user_type or not jti:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=response.INVALID_RESET_TOKEN,
        )
    try:
        otp_id = int(jti)
        role_enum = UserRole[user_type.upper()]
    except (ValueError, KeyError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=response.INVALID_RESET_TOKEN,
        )

    otp_record = otp_service.get_valid_verified_otp(
        db,
        otp_id=otp_id,
        identifier=identifier,
        user_type=user_type,
        purpose=OtpPurpose.FORGOT_PASSWORD,
    )
    if not otp_record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=response.INVALID_RESET_TOKEN,
        )
    user = customer_service.get_user_by_identifier(
        db, identifier=identifier, role=role_enum
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=response.USER_NOT_FOUND,
        )
    customer_service.update_customer_password(
        db, user=user, hashed_password=hash_password(payload.password)
    )
    otp_service.mark_otp_used(db, otp_record)
    return {"message": response.PASSWORD_RESET_SUCCESSFULLY}


def verify_email(db: Session, payload: VerifyEmailRequest) -> Dict[str, str]:
    """Verify a user's email using either a signed email-verify token or (email + OTP)."""
    token = payload.token.strip()
    if payload.email and token.isdigit() and len(token) == 6:
        email = customer_helper.normalize_email(payload.email)
        role = parse_role_input(payload.role)
        query = select(User).where(User.email == email)
        if role is not None:
            query = query.where(User.role == int(role))
        user = db.scalars(query).first()
        if not user:
            raise HTTPException(status_code=404, detail=response.USER_NOT_FOUND)
        user_role_name = UserRole(int(user.role)).name.lower()
        otp_record, err = otp_service.verify_otp(
            db,
            identifier=email,
            user_type=user_role_name,
            purpose=OtpPurpose.EMAIL_VERIFY,
            otp_code=token,
        )
        if err or not otp_record:
            raise HTTPException(status_code=400, detail=err or response.INCORRECT_OTP)
        user.email_verified = True
        otp_service.mark_otp_used(db, otp_record)
        db.commit()
        return {"message": "Email verified successfully"}

    data = decode_email_verification_token(token)
    jti = data.get("jti")
    if jti and db.scalar(select(RevokedToken.id).where(RevokedToken.jti == str(jti))) is not None:
        raise HTTPException(status_code=400, detail="Verification token already used")

    user_id = int(data["sub"])
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail=response.USER_NOT_FOUND)
    user.email_verified = True
    if jti:
        db.add(RevokedToken(jti=str(jti), token_type="email_verify", user_id=user.id))
    db.commit()
    return {"message": "Email verified successfully"}


def verify_phone(db: Session, payload: VerifyPhoneRequest) -> Dict[str, str]:
    """Verify a user's phone number using an OTP stored in the otps table."""
    phone = customer_helper.normalize_phone(payload.phone)
    role = parse_role_input(payload.role)
    query = select(User).where(User.phone == phone)
    if role is not None:
        query = query.where(User.role == int(role))
    user = db.scalars(query).first()
    if not user:
        raise HTTPException(status_code=404, detail=response.USER_NOT_FOUND)

    user_role_name = UserRole(int(user.role)).name.lower()
    otp_record, err = otp_service.verify_otp(
        db,
        identifier=phone,
        user_type=user_role_name,
        purpose=OtpPurpose.PHONE_VERIFY,
        otp_code=payload.otp.strip(),
    )
    if err or not otp_record:
        raise HTTPException(status_code=400, detail=err or response.INCORRECT_OTP)

    user.phone_verified = True
    otp_service.mark_otp_used(db, otp_record)
    db.commit()
    return {"message": "Phone verified successfully"}


def send_otp_for_identifier(
    db: Session,
    *,
    email: str | None = None,
    phone: str | None = None,
    role: UserRole = UserRole.CUSTOMER,
) -> Dict[str, Any]:
    """Generate and persist a 6-digit login/verification OTP for email or phone."""
    if not email and not phone:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either email or phone is required",
        )
    identifier = (
        customer_helper.normalize_email(email)
        if email
        else customer_helper.normalize_phone(phone or "")
    )
    user = db.execute(
        select(User).where(
            (User.email == identifier) if email else (User.phone == identifier),
            User.role == int(role),
        )
    ).scalar_one_or_none()

    user_type = "rider" if int(role) == int(UserRole.RIDER) else "customer"
    otp_code = otp_service.generate_otp(
        db,
        identifier=identifier,
        user_type=user_type,
        purpose=OtpPurpose.LOGIN,
        user_id=user.id if user else None,
        expiry_minutes=5,
    )
    if email:
        send_email_if_configured(
            identifier,
            "Rydr Verification OTP",
            f"Your Rydr verification OTP is: {otp_code}. It expires in 5 minutes.",
        )

    return {
        "success": True,
        "status": 200,
        "message": "OTP sent successfully",
        "data": {
            "identifier": identifier,
            "expires_in_minutes": 5,
        },
    }
