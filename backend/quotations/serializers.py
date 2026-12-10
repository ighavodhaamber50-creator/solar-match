from django.utils import timezone
from rest_framework import serializers

from installers.models import InstallerProfile

from .models import Quotation, QuotationRequest

MAX_INSTALLERS = 5


class InstallerSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = InstallerProfile
        fields = ("id", "company_name")


class QuotationSerializer(serializers.ModelSerializer):
    installer_id = serializers.IntegerField(source="installer.id", read_only=True)
    company_name = serializers.CharField(source="installer.company_name", read_only=True)

    class Meta:
        model = Quotation
        fields = (
            "id", "installer_id", "company_name", "amount", "system_description",
            "estimated_duration_days", "valid_until", "notes", "status", "created_at",
        )
        read_only_fields = ("id", "status", "created_at")
        extra_kwargs = {
            "amount": {"min_value": 1},
            "estimated_duration_days": {"min_value": 1},
        }

    def validate_valid_until(self, value):
        if value < timezone.localdate():
            raise serializers.ValidationError("The validity date cannot be in the past.")
        return value


class QuotationRequestSerializer(serializers.ModelSerializer):
    installers = InstallerSummarySerializer(many=True, read_only=True)
    quotations = QuotationSerializer(many=True, read_only=True)

    class Meta:
        model = QuotationRequest
        fields = (
            "id", "property_type", "state", "city", "description", "budget_min",
            "budget_max", "status", "created_at", "installers", "quotations",
        )


class QuotationRequestCreateSerializer(serializers.ModelSerializer):
    installer_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, min_length=1, max_length=MAX_INSTALLERS
    )

    class Meta:
        model = QuotationRequest
        fields = (
            "property_type", "state", "city", "description",
            "budget_min", "budget_max", "installer_ids",
        )

    def validate_installer_ids(self, ids):
        unique_ids = set(ids)
        profiles = list(
            InstallerProfile.objects.filter(
                pk__in=unique_ids,
                verification_status=InstallerProfile.VerificationStatus.APPROVED,
            )
        )
        if len(profiles) != len(unique_ids):
            raise serializers.ValidationError("Choose only verified installers from the directory.")
        return profiles

    def validate(self, attrs):
        low, high = attrs.get("budget_min"), attrs.get("budget_max")
        if low is not None and high is not None and low > high:
            raise serializers.ValidationError(
                {"budget_max": "The maximum budget must be at least the minimum."}
            )
        return attrs

    def create(self, validated_data):
        profiles = validated_data.pop("installer_ids")
        instance = super().create(validated_data)
        instance.installers.set(profiles)
        return instance


class InboxRequestSerializer(serializers.ModelSerializer):
    customer_first_name = serializers.SerializerMethodField()
    my_quotation = serializers.SerializerMethodField()
    customer_contact = serializers.SerializerMethodField()

    class Meta:
        model = QuotationRequest
        fields = (
            "id", "property_type", "state", "city", "description", "budget_min",
            "budget_max", "status", "created_at", "customer_first_name",
            "my_quotation", "customer_contact",
        )

    def _my_quotation(self, obj):
        if not hasattr(obj, "_cached_my_quotation"):
            obj._cached_my_quotation = obj.quotations.filter(
                installer=self.context["profile"]
            ).first()
        return obj._cached_my_quotation

    def get_customer_first_name(self, obj):
        return obj.customer.first_name or "Customer"

    def get_my_quotation(self, obj):
        quotation = self._my_quotation(obj)
        return QuotationSerializer(quotation).data if quotation else None

    def get_customer_contact(self, obj):
        quotation = self._my_quotation(obj)
        if quotation and quotation.status == Quotation.Status.ACCEPTED:
            return {"email": obj.customer.email, "phone_number": obj.customer.phone_number}
        return None
