from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from quotations.permissions import IsCustomer

from .models import Assessment
from .serializers import AssessmentCreateSerializer, AssessmentSerializer


class StandardPagination(PageNumberPagination):
    page_size = 20


class AssessmentListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsCustomer]
    pagination_class = StandardPagination
    serializer_class = AssessmentSerializer

    def get_queryset(self):
        return Assessment.objects.filter(customer=self.request.user)

    def create(self, request, *args, **kwargs):
        serializer = AssessmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save(customer=request.user)
        return Response(AssessmentSerializer(instance).data, status=status.HTTP_201_CREATED)


class AssessmentDetailView(generics.RetrieveAPIView):
    permission_classes = [IsCustomer]
    serializer_class = AssessmentSerializer

    def get_queryset(self):
        return Assessment.objects.filter(customer=self.request.user)
