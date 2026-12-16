from .models import ActivityEvent
from rest_framework import serializers

from accounts.models import User


class AdminUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            "id", "email", "first_name", "last_name", "phone_number", "role",
            "email_verified", "is_active", "date_joined", "last_login",
        )


class ActiveSerializer(serializers.Serializer):
    is_active = serializers.BooleanField()


class ActivityEventSerializer(serializers.ModelSerializer):
    actor_email = serializers.EmailField(source="actor.email", read_only=True, default=None)

    class Meta:
        model = ActivityEvent
        fields = ("id", "event_type", "summary", "actor_email", "created_at")
