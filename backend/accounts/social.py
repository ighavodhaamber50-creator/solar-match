from django.conf import settings
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User
from .serializers import UserSerializer
from .tokens import revoke_all_tokens


def verify_google_token(token):
    """Return Google's verified claims for this ID token, or raise ValueError."""
    if not settings.GOOGLE_CLIENT_ID:
        raise ValueError("Google sign-in is not configured.")
    return id_token.verify_oauth2_token(
        token, google_requests.Request(), settings.GOOGLE_CLIENT_ID
    )


class GoogleLoginSerializer(serializers.Serializer):
    credential = serializers.CharField()
    role = serializers.ChoiceField(
        choices=[(User.Role.CUSTOMER, "Customer"), (User.Role.INSTALLER, "Installer")],
        required=False,
    )


class GoogleLoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = GoogleLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            claims = verify_google_token(serializer.validated_data["credential"])
        except ValueError:
            return Response({"detail": "Invalid Google credential."}, status=401)
        if not claims.get("email_verified"):
            return Response({"detail": "Your Google email address is not verified."}, status=401)

        email = User.objects.normalize_email(claims["email"])
        user = User.objects.filter(email__iexact=email).first()
        created = False
        if user is None:
            user = User(
                email=email,
                first_name=claims.get("given_name", ""),
                last_name=claims.get("family_name", ""),
                role=serializer.validated_data.get("role", User.Role.CUSTOMER),
                email_verified=True,
            )
            user.set_unusable_password()
            user.save()
            created = True
        elif not user.email_verified:
            # Google proved ownership of this address. Anyone who pre-registered it with a
            # password but never verified it must not keep access.
            user.set_unusable_password()
            user.email_verified = True
            user.save(update_fields=["password", "email_verified"])
            revoke_all_tokens(user)
        if not user.is_active:
            return Response({"detail": "This account is disabled."}, status=403)

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "created": created,
                "user": UserSerializer(user).data,
            },
            status=201 if created else 200,
        )
