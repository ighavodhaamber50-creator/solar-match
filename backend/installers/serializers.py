from rest_framework import serializers

from .models import InstallerDocument, InstallerProfile, InstallerService


class ServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = InstallerService
        fields = ("id", "name", "category", "description", "starting_price")
        read_only_fields = ("id",)

    def validate_name(self, value):
        value = value.strip()
        installer = self.context.get("installer")
        if installer is not None:
            clash = InstallerService.objects.filter(installer=installer, name__iexact=value)
            if self.instance is not None:
                clash = clash.exclude(pk=self.instance.pk)
            if clash.exists():
                raise serializers.ValidationError("You already offer a service with this name.")
        return value


class InstallerProfileSerializer(serializers.ModelSerializer):
    services = ServiceSerializer(many=True, read_only=True)

    class Meta:
        model = InstallerProfile
        fields = (
            "id", "company_name", "description", "state", "city", "years_in_business",
            "website", "verification_status", "rejection_reason", "verified_at", "created_at",
            "services",
        )
        read_only_fields = (
            "id", "verification_status", "rejection_reason", "verified_at", "created_at",
        )


class PublicInstallerSerializer(serializers.ModelSerializer):
    average_rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()
    services = ServiceSerializer(many=True, read_only=True)

    class Meta:
        model = InstallerProfile
        fields = (
            "id", "company_name", "description", "state", "city", "years_in_business",
            "website", "average_rating", "review_count", "services",
        )

    def get_average_rating(self, obj):
        value = getattr(obj, "average_rating", None)
        return round(float(value), 1) if value is not None else None

    def get_review_count(self, obj):
        return getattr(obj, "review_count", 0)


class AdminInstallerSerializer(InstallerProfileSerializer):
    user_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta(InstallerProfileSerializer.Meta):
        fields = InstallerProfileSerializer.Meta.fields + ("user_email",)


class VerificationDecisionSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["approved", "rejected"])
    reason = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        if attrs["status"] == "rejected" and not attrs.get("reason", "").strip():
            raise serializers.ValidationError({"reason": "A reason is required when rejecting."})
        return attrs


class InstallerDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = InstallerDocument
        fields = ("id", "doc_type", "original_name", "content_type", "file_size", "uploaded_at")
        read_only_fields = ("id", "content_type", "file_size", "uploaded_at")
