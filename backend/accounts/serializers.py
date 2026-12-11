from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import User


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    role = serializers.ChoiceField(
        choices=[(User.Role.CUSTOMER, "Customer"), (User.Role.INSTALLER, "Installer")],
        default=User.Role.CUSTOMER,
    )

    class Meta:
        model = User
        fields = ("id", "email", "password", "first_name", "last_name", "phone_number", "role")

    def create(self, validated_data):
        return User.objects.create_user(email_verified=False, **validated_data)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "first_name", "last_name", "phone_number", "role", "email_verified")
        read_only_fields = ("id", "email", "role", "email_verified")


class VerifiedTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Normal JWT login, but only for accounts whose email address has been verified."""

    def validate(self, attrs):
        data = super().validate(attrs)
        if not self.user.email_verified:
            raise PermissionDenied(
                {
                    "detail": "Please verify your email address before logging in.",
                    "code": "email_not_verified",
                }
            )
        return data


class EmailSerializer(serializers.Serializer):
    email = serializers.EmailField()


class VerifyEmailSerializer(serializers.Serializer):
    token = serializers.CharField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, validators=[validate_password])
