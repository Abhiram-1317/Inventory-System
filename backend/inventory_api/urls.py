from django.urls import path

from . import views

urlpatterns = [
    path("health", views.health),
    path("auth/register", views.auth_register),
    path("auth/login", views.auth_login),
    path("auth/me", views.auth_me),
    path("customers", views.customers),
    path("customers/<int:customer_id>/history", views.customer_history),
    path("customers/<int:customer_id>/points-adjust", views.customer_points_adjust),
    path("coupons", views.coupons),
    path("coupons/analytics", views.coupon_analytics),
    path("coupons/<int:coupon_id>", views.coupon_detail),
    path("coupons/<int:coupon_id>/redemptions", views.coupon_redemptions),
    path("coupons/validate", views.coupon_validate),
    path("products", views.products),
    path("products/<int:product_id>", views.product_detail),
    path("alerts/low-stock", views.low_stock_alerts),
    path("alerts/expiry", views.expiry_alerts),
    path("sales", views.sales),
    path("sales/by-invoice/<str:invoice_number>", views.sale_by_invoice),
    path("sales/<int:sale_id>/refund", views.sale_refund),
    path("batches", views.batches),
    path("suppliers", views.suppliers),
    path("reorders/suggestions", views.reorder_suggestions),
    path("purchases", views.purchases),
    path("purchases/<int:purchase_id>/receive", views.purchase_receive),
    path("reports/profit", views.profit_summary),
]
