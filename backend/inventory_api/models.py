from __future__ import annotations

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    ROLE_ADMIN = "admin"
    ROLE_MANAGER = "manager"
    ROLE_CASHIER = "cashier"

    ROLE_CHOICES = [
        (ROLE_ADMIN, "Admin"),
        (ROLE_MANAGER, "Manager"),
        (ROLE_CASHIER, "Cashier"),
    ]

    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=255, null=True, blank=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_CASHIER)


class Product(models.Model):
    sku = models.CharField(max_length=64, unique=True)
    name = models.CharField(max_length=255)
    description = models.TextField(null=True, blank=True)
    category = models.CharField(max_length=120, null=True, blank=True)
    barcode = models.CharField(max_length=120, null=True, blank=True)
    cost_price = models.FloatField(default=0)
    selling_price = models.FloatField(default=0)
    gst_rate = models.FloatField(default=18)
    stock_quantity = models.IntegerField(default=0)
    reorder_level = models.IntegerField(default=5)
    image_url = models.CharField(max_length=500, null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="products_created")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class Customer(models.Model):
    TIER_BRONZE = "bronze"
    TIER_SILVER = "silver"
    TIER_GOLD = "gold"
    TIER_PLATINUM = "platinum"

    TIER_CHOICES = [
        (TIER_BRONZE, "Bronze"),
        (TIER_SILVER, "Silver"),
        (TIER_GOLD, "Gold"),
        (TIER_PLATINUM, "Platinum"),
    ]

    name = models.CharField(max_length=255, null=True, blank=True)
    phone = models.CharField(max_length=30, unique=True)
    email = models.EmailField(null=True, blank=True)
    loyalty_points = models.IntegerField(default=0)
    loyalty_tier = models.CharField(max_length=20, choices=TIER_CHOICES, default=TIER_BRONZE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class Sale(models.Model):
    invoice_number = models.CharField(max_length=64, unique=True)
    customer_name = models.CharField(max_length=255, null=True, blank=True)
    customer = models.ForeignKey(Customer, on_delete=models.SET_NULL, null=True, blank=True, related_name="sales")
    total_amount = models.FloatField()
    tax_amount = models.FloatField(default=0)
    discount = models.FloatField(default=0)
    payment_method = models.CharField(max_length=20)
    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name="sales")
    created_at = models.DateTimeField(auto_now_add=True)


class SaleItem(models.Model):
    sale = models.ForeignKey(Sale, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="sale_items")
    quantity = models.IntegerField()
    unit_price = models.FloatField()
    total_price = models.FloatField()


class SaleReturn(models.Model):
    sale = models.ForeignKey(Sale, on_delete=models.CASCADE, related_name="returns")
    reason = models.TextField(null=True, blank=True)
    total_refund = models.FloatField(default=0)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="sale_returns_created")
    created_at = models.DateTimeField(auto_now_add=True)


class SaleReturnItem(models.Model):
    sale_return = models.ForeignKey(SaleReturn, on_delete=models.CASCADE, related_name="items")
    sale_item = models.ForeignKey(SaleItem, on_delete=models.PROTECT, related_name="return_items")
    quantity = models.IntegerField(default=0)
    refund_amount = models.FloatField(default=0)


class SaleAudit(models.Model):
    ACTION_SALE_CREATED = "sale_created"
    ACTION_REFUND_CREATED = "refund_created"

    ACTION_CHOICES = [
        (ACTION_SALE_CREATED, "Sale Created"),
        (ACTION_REFUND_CREATED, "Refund Created"),
    ]

    action = models.CharField(max_length=40, choices=ACTION_CHOICES)
    sale = models.ForeignKey(Sale, on_delete=models.SET_NULL, null=True, blank=True, related_name="audits")
    user = models.ForeignKey(User, on_delete=models.PROTECT, related_name="sale_audits")
    details = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class LoyaltyLedger(models.Model):
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="loyalty_entries")
    sale = models.ForeignKey(Sale, on_delete=models.SET_NULL, null=True, blank=True, related_name="loyalty_entries")
    points_delta = models.IntegerField(default=0)
    reason = models.CharField(max_length=80, default="sale")
    created_at = models.DateTimeField(auto_now_add=True)


class Coupon(models.Model):
    TYPE_FIXED = "fixed"
    TYPE_PERCENT = "percent"

    TYPE_CHOICES = [
        (TYPE_FIXED, "Fixed"),
        (TYPE_PERCENT, "Percent"),
    ]

    code = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=255, null=True, blank=True)
    discount_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default=TYPE_FIXED)
    discount_value = models.FloatField(default=0)
    min_order_total = models.FloatField(default=0)
    max_discount = models.FloatField(null=True, blank=True)
    usage_limit = models.IntegerField(null=True, blank=True)
    used_count = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)
    valid_from = models.DateTimeField(null=True, blank=True)
    valid_to = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="coupons_created")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class CouponRedemption(models.Model):
    coupon = models.ForeignKey(Coupon, on_delete=models.PROTECT, related_name="redemptions")
    sale = models.ForeignKey(Sale, on_delete=models.CASCADE, related_name="coupon_redemptions")
    discount_applied = models.FloatField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)


class Supplier(models.Model):
    name = models.CharField(max_length=255, unique=True)
    contact = models.CharField(max_length=120, null=True, blank=True)
    email = models.EmailField(null=True, blank=True)
    address = models.TextField(null=True, blank=True)
    payment_terms = models.CharField(max_length=120, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class PurchaseOrder(models.Model):
    STATUS_DRAFT = "draft"
    STATUS_RECEIVED = "received"

    STATUS_CHOICES = [
        (STATUS_DRAFT, "Draft"),
        (STATUS_RECEIVED, "Received"),
    ]

    po_number = models.CharField(max_length=64, unique=True)
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT, related_name="purchase_orders")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_DRAFT)
    expected_total = models.FloatField(default=0)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="purchase_orders_created")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class PurchaseOrderItem(models.Model):
    purchase_order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="purchase_items")
    quantity_ordered = models.IntegerField(default=0)
    quantity_received = models.IntegerField(default=0)
    unit_cost = models.FloatField(default=0)


class ProductBatch(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="batches")
    batch_code = models.CharField(max_length=80, null=True, blank=True)
    manufacturing_date = models.DateField(null=True, blank=True)
    expiry_date = models.DateField(null=True, blank=True)
    quantity_available = models.IntegerField(default=0)
    unit_cost = models.FloatField(default=0)
    created_at = models.DateTimeField(default=timezone.now)
