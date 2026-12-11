from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .emails import read_verification_token, send_password_reset_email, send_verification_email
from .models import User
from .serializers import (
    EmailSerializer,
    PasswordResetConfirmSerializer,
    RegisterSerializer,
    UserSerializer,
    VerifiedTokenObtainPairSerializer,
    VerifyEmailSerializer,
)
from .tokens import revoke_all_tokens

INVALID_LINK = {"detail": "This link is invalid or has expired."}


class PublicPostView(APIView):
    """Open to anyone, no login needed, rate limited per IP."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def perform_create(self, serializer):
        user = serializer.save()
        send_verification_email(user)


class LoginView(TokenObtainPairView):
    serializer_class = VerifiedTokenObtainPairSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class LogoutView(PublicPostView):
    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        token = data.get("refresh")
        if not token:
            return Response({"detail": "A refresh token is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            RefreshToken(token).blacklist()
        except TokenError:
            return Response({"detail": "Invalid or expired token."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(status=status.HTTP_204_NO_CONTENT)


class VerifyEmailView(PublicPostView):
    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            uid, email = read_verification_token(serializer.validated_data["token"])
        except signing.BadSignature:
            return Response(INVALID_LINK, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.filter(pk=uid, email=email, is_active=True).first()
        if user is None:
            return Response(INVALID_LINK, status=status.HTTP_400_BAD_REQUEST)
        if not user.email_verified:
            user.email_verified = True
            user.save(update_fields=["email_verified"])
        return Response({"detail": "Your email address is verified. You can now log in."})


class ResendVerificationView(PublicPostView):
    throttle_scope = "email"

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"], is_active=True, email_verified=False
        ).first()
        if user:
            send_verification_email(user)
        return Response(
            {"detail": "If that account exists and is not verified yet, we have sent a new verification email."}
        )


class PasswordResetRequestView(PublicPostView):
    throttle_scope = "email"

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"], is_active=True
        ).first()
        if user:
            send_password_reset_email(user)
        return Response({"detail": "If that account exists, we have sent an email with a link to reset the password."})


class PasswordResetConfirmView(PublicPostView):
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(data["uid"])))
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None
        if user is None or not user.is_active or not default_token_generator.check_token(user, data["token"]):
            return Response(INVALID_LINK, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(data["password"])
        user.email_verified = True
        user.save(update_fields=["password", "email_verified"])
        revoke_all_tokens(user)
        return Response({"detail": "Your password has been changed. You can now log in."})


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user
