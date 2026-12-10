from django.urls import path

from .views import (
    AcceptQuotationView,
    CustomerRequestDetailView,
    CustomerRequestListCreateView,
    InstallerInboxView,
    MyQuotationsView,
    SubmitQuotationView,
)

urlpatterns = [
    path("requests/", CustomerRequestListCreateView.as_view(), name="request-list"),
    path("requests/<int:pk>/", CustomerRequestDetailView.as_view(), name="request-detail"),
    path("<int:pk>/accept/", AcceptQuotationView.as_view(), name="quotation-accept"),
    path("inbox/", InstallerInboxView.as_view(), name="inbox"),
    path("inbox/<int:pk>/quote/", SubmitQuotationView.as_view(), name="quote-submit"),
    path("mine/", MyQuotationsView.as_view(), name="my-quotations"),
]
