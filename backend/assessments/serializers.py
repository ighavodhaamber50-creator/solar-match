from rest_framework import serializers

from .calculator import ASSUMPTIONS, calculate
from .models import Assessment

DISCLAIMER = (
    "This is an estimate only. Please have a qualified solar professional "
    "confirm the system size before you buy anything."
)
MAX_APPLIANCES = 50


class ApplianceSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    watts = serializers.IntegerField(min_value=1, max_value=50000)
    quantity = serializers.IntegerField(min_value=1, max_value=500)
    hours_per_day = serializers.FloatField(min_value=0.1, max_value=24)


class AssessmentCreateSerializer(serializers.ModelSerializer):
    appliances = ApplianceSerializer(many=True, allow_empty=False, max_length=MAX_APPLIANCES)

    class Meta:
        model = Assessment
        fields = ("property_type", "objective", "state", "city", "budget", "appliances")

    def create(self, validated_data):
        appliances = [dict(item) for item in validated_data.pop("appliances")]
        results = calculate(appliances, validated_data["objective"])
        return Assessment.objects.create(
            appliances=appliances, assumptions=ASSUMPTIONS, **results, **validated_data
        )


class AssessmentSerializer(serializers.ModelSerializer):
    disclaimer = serializers.SerializerMethodField()

    class Meta:
        model = Assessment
        fields = (
            "id", "property_type", "objective", "state", "city", "budget", "appliances",
            "daily_energy_wh", "peak_load_w", "recommended_inverter_va",
            "recommended_battery_wh", "recommended_array_wp", "recommended_panels",
            "assumptions", "disclaimer", "created_at",
        )

    def get_disclaimer(self, obj):
        return DISCLAIMER
