from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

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
        return User.objects.create_user(**validated_data)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "first_name", "last_name", "phone_number", "role")
        read_only_fields = ("id", "email", "role")