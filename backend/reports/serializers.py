from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Report

User = get_user_model()


class ReportCreateSerializer(serializers.Serializer):
    reported_user_id = serializers.IntegerField()
    reason = serializers.ChoiceField(choices=Report.Reason.choices)
    details = serializers.CharField(required=False, allow_blank=True, max_length=2000)

    def validate_reported_user_id(self, value):
        reporter = self.context["request"].user
        if value == reporter.id:
            raise serializers.ValidationError("You cannot report yourself.")
        user = User.objects.filter(pk=value, is_active=True).first()
        if user is None:
            raise serializers.ValidationError("User not found.")
        already_open = Report.objects.filter(
            reporter=reporter, reported_user=user, status=Report.Status.OPEN
        ).exists()
        if already_open:
            raise serializers.ValidationError("You already have an open report about this user.")
        return user

    def create(self, validated_data):
        return Report.objects.create(
            reporter=self.context["request"].user,
            reported_user=validated_data["reported_user_id"],
            reason=validated_data["reason"],
            details=validated_data.get("details", ""),
        )


class ReportSerializer(serializers.ModelSerializer):
    reported_user_id = serializers.IntegerField(source="reported_user.id", read_only=True)

    class Meta:
        model = Report
        fields = ("id", "reported_user_id", "reason", "details", "status", "created_at")


class AdminReportSerializer(serializers.ModelSerializer):
    reporter_email = serializers.EmailField(source="reporter.email", read_only=True)
    reported_user_id = serializers.IntegerField(source="reported_user.id", read_only=True)
    reported_user_email = serializers.EmailField(source="reported_user.email", read_only=True)

    class Meta:
        model = Report
        fields = (
            "id", "reporter_email", "reported_user_id", "reported_user_email", "reason",
            "details", "status", "resolution_note", "resolved_at", "created_at",
        )


class ResolveSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["actioned", "dismissed"])
    note = serializers.CharField(allow_blank=False)
