from rest_framework import serializers

from quotations.models import Quotation

from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    reviewer_name = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = ("id", "rating", "comment", "reviewer_name", "created_at")

    def get_reviewer_name(self, obj):
        first = obj.customer.first_name or "Customer"
        last = obj.customer.last_name.strip()
        return f"{first} {last[0]}." if last else first


class AdminReviewSerializer(serializers.ModelSerializer):
    customer_email = serializers.EmailField(source="customer.email", read_only=True)
    installer_id = serializers.IntegerField(source="installer.id", read_only=True)
    company_name = serializers.CharField(source="installer.company_name", read_only=True)

    class Meta:
        model = Review
        fields = (
            "id", "rating", "comment", "status", "moderation_note",
            "customer_email", "installer_id", "company_name", "created_at",
        )


class ReviewCreateSerializer(serializers.Serializer):
    quotation_id = serializers.IntegerField()
    rating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(required=False, allow_blank=True, max_length=2000)

    def validate_quotation_id(self, value):
        user = self.context["request"].user
        quotation = (
            Quotation.objects.select_related("installer")
            .filter(pk=value, quotation_request__customer=user, status=Quotation.Status.ACCEPTED)
            .first()
        )
        if quotation is None:
            raise serializers.ValidationError(
                "You can only review an installer whose quotation you accepted."
            )
        if Review.objects.filter(quotation=quotation).exists():
            raise serializers.ValidationError("You have already reviewed this installation.")
        return quotation

    def create(self, validated_data):
        quotation = validated_data["quotation_id"]
        return Review.objects.create(
            quotation=quotation,
            customer=self.context["request"].user,
            installer=quotation.installer,
            rating=validated_data["rating"],
            comment=validated_data.get("comment", ""),
        )


class ModerationSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["visible", "hidden"])
    note = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        if attrs["status"] == "hidden" and not attrs.get("note", "").strip():
            raise serializers.ValidationError({"note": "A note is required when hiding a review."})
        return attrs
