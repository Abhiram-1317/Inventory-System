from __future__ import annotations

import random
import string
import json
from datetime import datetime, timedelta

from django.contrib.auth import authenticate
from django.db.models.deletion import ProtectedError
from django.db import transaction
from django.db.models import Q, Sum
from django.http import HttpRequest
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import AccessToken

from .models import (
    Coupon,
    CouponRedemption,
    Customer,
    LoyaltyLedger,
    Product,
    ProductBatch,
    PurchaseOrder,
    PurchaseOrderItem,
    Sale,
    SaleAudit,
    SaleItem,
    SaleReturn,
    SaleReturnItem,
    Supplier,
    User,
)


def _to_iso(value):
    return value.isoformat() if value else None


def _to_int(value, default: int | None = None) -> int | None:
    try:
        if value is None or value == "":
            return default
        return int(value)
    except (TypeError, ValueError):
        return default


def _to_float(value, default: float = 0.0) -> float:
    try:
        if value is None or value == "":
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _to_datetime(value) -> datetime | None:
    if value in (None, ""):
        return None
    if isinstance(value, datetime):
        dt = value
    else:
        try:
            dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        except (TypeError, ValueError):
            return None
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_current_timezone())
    return dt


def _profile_dict(user: User):
    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "avatar_url": None,
        "created_at": _to_iso(user.date_joined),
    }


def _product_dict(product: Product):
    return {
        "id": str(product.id),
        "sku": product.sku,
        "name": product.name,
        "description": product.description,
        "category": product.category,
        "barcode": product.barcode,
        "cost_price": product.cost_price,
        "selling_price": product.selling_price,
        "gst_rate": product.gst_rate,
        "stock_quantity": product.stock_quantity,
        "reorder_level": product.reorder_level,
        "image_url": product.image_url,
        "created_by": str(product.created_by_id),
        "updated_at": _to_iso(product.updated_at),
    }


def _sale_dict(sale: Sale):
    return {
        "id": str(sale.id),
        "invoice_number": sale.invoice_number,
        "customer_name": sale.customer_name,
        "customer_id": str(sale.customer_id) if sale.customer_id else None,
        "customer_phone": sale.customer.phone if sale.customer_id else None,
        "total_amount": sale.total_amount,
        "tax_amount": sale.tax_amount,
        "discount": sale.discount,
        "payment_method": sale.payment_method,
        "user_id": str(sale.user_id),
        "created_at": _to_iso(sale.created_at),
    }


def _sale_detail_dict(sale: Sale):
    return {
        **_sale_dict(sale),
        "items": [
            {
                "id": str(item.id),
                "product_id": str(item.product_id),
                "product_name": item.product.name,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "total_price": item.total_price,
            }
            for item in sale.items.select_related("product").all()
        ],
    }


def _customer_dict(customer: Customer):
    return {
        "id": str(customer.id),
        "name": customer.name,
        "phone": customer.phone,
        "email": customer.email,
        "loyalty_points": customer.loyalty_points,
        "loyalty_tier": customer.loyalty_tier,
        "created_at": _to_iso(customer.created_at),
    }


def _loyalty_tier_from_points(points: int) -> str:
    if points >= 5000:
        return Customer.TIER_PLATINUM
    if points >= 2000:
        return Customer.TIER_GOLD
    if points >= 800:
        return Customer.TIER_SILVER
    return Customer.TIER_BRONZE


def _sync_customer_tier(customer: Customer):
    calculated_tier = _loyalty_tier_from_points(customer.loyalty_points)
    if customer.loyalty_tier != calculated_tier:
        customer.loyalty_tier = calculated_tier


def _supplier_dict(supplier: Supplier):
    return {
        "id": str(supplier.id),
        "name": supplier.name,
        "contact": supplier.contact,
        "email": supplier.email,
        "address": supplier.address,
        "payment_terms": supplier.payment_terms,
    }


def _coupon_dict(coupon: Coupon):
    return {
        "id": str(coupon.id),
        "code": coupon.code,
        "name": coupon.name,
        "discount_type": coupon.discount_type,
        "discount_value": coupon.discount_value,
        "min_order_total": coupon.min_order_total,
        "max_discount": coupon.max_discount,
        "usage_limit": coupon.usage_limit,
        "used_count": coupon.used_count,
        "is_active": coupon.is_active,
        "valid_from": _to_iso(coupon.valid_from),
        "valid_to": _to_iso(coupon.valid_to),
        "created_at": _to_iso(coupon.created_at),
    }


def _coupon_redemption_dict(redemption: CouponRedemption):
    return {
        "id": str(redemption.id),
        "coupon_id": str(redemption.coupon_id),
        "sale_id": str(redemption.sale_id),
        "invoice_number": redemption.sale.invoice_number,
        "discount_applied": redemption.discount_applied,
        "created_at": _to_iso(redemption.created_at),
    }


def _coupon_discount_amount(coupon: Coupon, subtotal: float) -> float:
    if subtotal <= 0:
        return 0.0
    if subtotal < coupon.min_order_total:
        return 0.0

    if coupon.discount_type == Coupon.TYPE_PERCENT:
        discount = subtotal * (coupon.discount_value / 100.0)
    else:
        discount = coupon.discount_value

    if coupon.max_discount is not None:
        discount = min(discount, coupon.max_discount)

    return max(round(discount, 2), 0.0)


def _coupon_validate(coupon: Coupon, now_dt) -> str | None:
    if not coupon.is_active:
        return "Coupon is inactive."
    if coupon.valid_from and coupon.valid_from > now_dt:
        return "Coupon is not active yet."
    if coupon.valid_to and coupon.valid_to < now_dt:
        return "Coupon is expired."
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return "Coupon usage limit reached."
    return None


def _purchase_dict(po: PurchaseOrder):
    return {
        "id": str(po.id),
        "po_number": po.po_number,
        "supplier_id": str(po.supplier_id),
        "supplier_name": po.supplier.name,
        "status": po.status,
        "expected_total": po.expected_total,
        "created_by": str(po.created_by_id),
        "created_at": _to_iso(po.created_at),
        "items": [
            {
                "id": str(item.id),
                "product_id": str(item.product_id),
                "product_name": item.product.name,
                "quantity_ordered": item.quantity_ordered,
                "quantity_received": item.quantity_received,
                "unit_cost": item.unit_cost,
                "line_total": item.quantity_ordered * item.unit_cost,
            }
            for item in po.items.select_related("product").all()
        ],
    }


def _batch_dict(batch: ProductBatch):
    return {
        "id": str(batch.id),
        "product_id": str(batch.product_id),
        "product_name": batch.product.name,
        "batch_code": batch.batch_code,
        "manufacturing_date": batch.manufacturing_date.isoformat() if batch.manufacturing_date else None,
        "expiry_date": batch.expiry_date.isoformat() if batch.expiry_date else None,
        "quantity_available": batch.quantity_available,
        "unit_cost": batch.unit_cost,
        "created_at": _to_iso(batch.created_at),
    }


def _to_date(value):
    if value in (None, ""):
        return None
    try:
        return datetime.strptime(str(value), "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None


def _require_roles(request: HttpRequest, roles: set[str]):
    if request.user.role not in roles:
        return Response({"message": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)
    return None


def _invoice_number() -> str:
    token = "".join(random.choice(string.ascii_uppercase + string.digits) for _ in range(6))
    return f"INV-{datetime.utcnow():%Y%m%d}-{token}"


def _po_number() -> str:
    token = "".join(random.choice(string.ascii_uppercase + string.digits) for _ in range(6))
    return f"PO-{datetime.utcnow():%Y%m%d}-{token}"


@api_view(["GET"])
@permission_classes([AllowAny])
def health(_request: HttpRequest):
    return Response({"status": "ok", "service": "inventory-backend-django"})


@api_view(["POST"])
@permission_classes([AllowAny])
def auth_register(request: HttpRequest):
    payload = request.data or {}
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", "")).strip()
    full_name = payload.get("full_name")
    role = str(payload.get("role", User.ROLE_CASHIER)).strip().lower()

    if not email or not password:
        return Response({"message": "Email and password are required."}, status=status.HTTP_400_BAD_REQUEST)

    if User.objects.filter(email=email).exists():
        return Response({"message": "Email already exists."}, status=status.HTTP_409_CONFLICT)

    if role not in {User.ROLE_ADMIN, User.ROLE_MANAGER, User.ROLE_CASHIER}:
        role = User.ROLE_CASHIER

    user = User.objects.create_user(
        username=email,
        email=email,
        password=password,
        full_name=full_name,
        role=role,
    )

    token = str(AccessToken.for_user(user))
    return Response({"token": token, "profile": _profile_dict(user)}, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([AllowAny])
def auth_login(request: HttpRequest):
    payload = request.data or {}
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", "")).strip()

    user = authenticate(request, username=email, password=password)
    if not user:
        return Response({"message": "Invalid email or password."}, status=status.HTTP_401_UNAUTHORIZED)

    token = str(AccessToken.for_user(user))
    return Response({"token": token, "profile": _profile_dict(user)})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def auth_me(request: HttpRequest):
    return Response(_profile_dict(request.user))


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def customers(request: HttpRequest):
    if request.method == "GET":
        phone = str(request.query_params.get("phone", "")).strip()
        q = str(request.query_params.get("q", "")).strip()

        queryset = Customer.objects.all().order_by("-updated_at")
        if phone:
            queryset = queryset.filter(phone__icontains=phone)
        if q:
            queryset = queryset.filter(Q(name__icontains=q) | Q(phone__icontains=q))

        tier = str(request.query_params.get("tier", "")).strip().lower()
        if tier in {Customer.TIER_BRONZE, Customer.TIER_SILVER, Customer.TIER_GOLD, Customer.TIER_PLATINUM}:
            queryset = queryset.filter(loyalty_tier=tier)

        return Response([_customer_dict(row) for row in queryset[:100]])

    payload = request.data or {}
    phone = str(payload.get("phone", "")).strip()
    if not phone:
        return Response({"message": "Customer phone is required."}, status=status.HTTP_400_BAD_REQUEST)

    customer, _ = Customer.objects.get_or_create(
        phone=phone,
        defaults={
            "name": payload.get("name"),
            "email": payload.get("email"),
        },
    )

    if payload.get("name") and not customer.name:
        customer.name = payload.get("name")
        customer.save(update_fields=["name", "updated_at"])

    return Response(_customer_dict(customer), status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def customer_history(_request: HttpRequest, customer_id: int):
    customer = Customer.objects.filter(id=customer_id).first()
    if not customer:
        return Response({"message": "Customer not found."}, status=status.HTTP_404_NOT_FOUND)

    sales_rows = customer.sales.prefetch_related("items__product").all().order_by("-created_at")[:200]
    ledger_rows = customer.loyalty_entries.select_related("sale").all().order_by("-created_at")[:200]

    return Response(
        {
            "customer": _customer_dict(customer),
            "sales": [_sale_detail_dict(row) for row in sales_rows],
            "loyalty_ledger": [
                {
                    "id": str(row.id),
                    "sale_id": str(row.sale_id) if row.sale_id else None,
                    "invoice_number": row.sale.invoice_number if row.sale_id else None,
                    "points_delta": row.points_delta,
                    "reason": row.reason,
                    "created_at": _to_iso(row.created_at),
                }
                for row in ledger_rows
            ],
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def customer_points_adjust(request: HttpRequest, customer_id: int):
    denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER})
    if denied:
        return denied

    customer = Customer.objects.filter(id=customer_id).first()
    if not customer:
        return Response({"message": "Customer not found."}, status=status.HTTP_404_NOT_FOUND)

    payload = request.data or {}
    points_delta = _to_int(payload.get("points_delta"), 0) or 0
    reason = str(payload.get("reason", "manual_adjustment")).strip() or "manual_adjustment"

    if points_delta == 0:
        return Response({"message": "points_delta must be non-zero."}, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        customer = Customer.objects.select_for_update().get(id=customer.id)
        if points_delta < 0 and customer.loyalty_points < abs(points_delta):
            return Response({"message": "Insufficient loyalty points to deduct."}, status=status.HTTP_400_BAD_REQUEST)

        customer.loyalty_points += points_delta
        _sync_customer_tier(customer)
        customer.save(update_fields=["loyalty_points", "loyalty_tier", "updated_at"])

        LoyaltyLedger.objects.create(
            customer=customer,
            sale=None,
            points_delta=points_delta,
            reason=reason,
        )

    return Response(_customer_dict(customer))


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def coupons(request: HttpRequest):
    if request.method == "GET":
        active_only = str(request.query_params.get("active", "false")).lower() == "true"
        rows = Coupon.objects.all().order_by("-created_at")
        if active_only:
            rows = rows.filter(is_active=True)
        return Response([_coupon_dict(row) for row in rows[:300]])

    denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER})
    if denied:
        return denied

    payload = request.data or {}
    code = str(payload.get("code", "")).strip().upper()
    if not code:
        return Response({"message": "Coupon code is required."}, status=status.HTTP_400_BAD_REQUEST)

    if Coupon.objects.filter(code=code).exists():
        return Response({"message": "Coupon code already exists."}, status=status.HTTP_409_CONFLICT)

    discount_type = str(payload.get("discount_type", Coupon.TYPE_FIXED)).strip().lower()
    if discount_type not in {Coupon.TYPE_FIXED, Coupon.TYPE_PERCENT}:
        return Response({"message": "Invalid discount_type."}, status=status.HTTP_400_BAD_REQUEST)

    valid_from_raw = payload.get("valid_from")
    valid_to_raw = payload.get("valid_to")
    valid_from = _to_datetime(valid_from_raw)
    valid_to = _to_datetime(valid_to_raw)
    if valid_from_raw not in (None, "") and not valid_from:
        return Response({"message": "Invalid valid_from datetime."}, status=status.HTTP_400_BAD_REQUEST)
    if valid_to_raw not in (None, "") and not valid_to:
        return Response({"message": "Invalid valid_to datetime."}, status=status.HTTP_400_BAD_REQUEST)
    if valid_from and valid_to and valid_to < valid_from:
        return Response({"message": "valid_to cannot be before valid_from."}, status=status.HTTP_400_BAD_REQUEST)

    usage_limit = _to_int(payload.get("usage_limit")) if payload.get("usage_limit") not in (None, "") else None
    if usage_limit is not None and usage_limit < 0:
        return Response({"message": "usage_limit cannot be negative."}, status=status.HTTP_400_BAD_REQUEST)

    max_discount = _to_float(payload.get("max_discount")) if payload.get("max_discount") not in (None, "") else None
    if max_discount is not None and max_discount < 0:
        return Response({"message": "max_discount cannot be negative."}, status=status.HTTP_400_BAD_REQUEST)

    coupon = Coupon.objects.create(
        code=code,
        name=payload.get("name"),
        discount_type=discount_type,
        discount_value=max(_to_float(payload.get("discount_value"), 0), 0),
        min_order_total=max(_to_float(payload.get("min_order_total"), 0), 0),
        max_discount=max_discount,
        usage_limit=usage_limit,
        is_active=bool(payload.get("is_active", True)),
        valid_from=valid_from,
        valid_to=valid_to,
        created_by=request.user,
    )
    return Response(_coupon_dict(coupon), status=status.HTTP_201_CREATED)


@api_view(["PUT", "DELETE"])
@permission_classes([IsAuthenticated])
def coupon_detail(request: HttpRequest, coupon_id: int):
    denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER})
    if denied:
        return denied

    coupon = Coupon.objects.filter(id=coupon_id).first()
    if not coupon:
        return Response({"message": "Coupon not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "DELETE":
        redemption_count = CouponRedemption.objects.filter(coupon_id=coupon.id).count()
        if redemption_count > 0:
            return Response(
                {
                    "message": "Coupon cannot be deleted because it has redemption history.",
                    "redemption_count": redemption_count,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        coupon.delete()
        return Response({"success": True, "message": "Coupon deleted successfully."})

    payload = request.data or {}

    if "code" in payload:
        code = str(payload.get("code", "")).strip().upper()
        if not code:
            return Response({"message": "Coupon code cannot be blank."}, status=status.HTTP_400_BAD_REQUEST)
        if Coupon.objects.filter(code=code).exclude(id=coupon.id).exists():
            return Response({"message": "Coupon code already exists."}, status=status.HTTP_409_CONFLICT)
        coupon.code = code

    if "name" in payload:
        name = payload.get("name")
        coupon.name = str(name).strip() if name not in (None, "") else None

    if "discount_type" in payload:
        discount_type = str(payload.get("discount_type", "")).strip().lower()
        if discount_type not in {Coupon.TYPE_FIXED, Coupon.TYPE_PERCENT}:
            return Response({"message": "Invalid discount_type."}, status=status.HTTP_400_BAD_REQUEST)
        coupon.discount_type = discount_type

    if "discount_value" in payload:
        coupon.discount_value = max(_to_float(payload.get("discount_value"), 0), 0)

    if "min_order_total" in payload:
        coupon.min_order_total = max(_to_float(payload.get("min_order_total"), 0), 0)

    if "max_discount" in payload:
        max_discount_raw = payload.get("max_discount")
        max_discount = _to_float(max_discount_raw) if max_discount_raw not in (None, "") else None
        if max_discount is not None and max_discount < 0:
            return Response({"message": "max_discount cannot be negative."}, status=status.HTTP_400_BAD_REQUEST)
        coupon.max_discount = max_discount

    if "usage_limit" in payload:
        usage_limit_raw = payload.get("usage_limit")
        usage_limit = _to_int(usage_limit_raw) if usage_limit_raw not in (None, "") else None
        if usage_limit is not None and usage_limit < 0:
            return Response({"message": "usage_limit cannot be negative."}, status=status.HTTP_400_BAD_REQUEST)
        if usage_limit is not None and usage_limit < coupon.used_count:
            return Response(
                {"message": "usage_limit cannot be less than current used_count."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        coupon.usage_limit = usage_limit

    if "is_active" in payload:
        coupon.is_active = bool(payload.get("is_active"))

    valid_from_raw = payload.get("valid_from") if "valid_from" in payload else coupon.valid_from
    valid_to_raw = payload.get("valid_to") if "valid_to" in payload else coupon.valid_to
    valid_from = _to_datetime(valid_from_raw)
    valid_to = _to_datetime(valid_to_raw)

    if "valid_from" in payload and valid_from_raw not in (None, "") and not valid_from:
        return Response({"message": "Invalid valid_from datetime."}, status=status.HTTP_400_BAD_REQUEST)
    if "valid_to" in payload and valid_to_raw not in (None, "") and not valid_to:
        return Response({"message": "Invalid valid_to datetime."}, status=status.HTTP_400_BAD_REQUEST)
    if valid_from and valid_to and valid_to < valid_from:
        return Response({"message": "valid_to cannot be before valid_from."}, status=status.HTTP_400_BAD_REQUEST)

    if "valid_from" in payload:
        coupon.valid_from = valid_from
    if "valid_to" in payload:
        coupon.valid_to = valid_to

    coupon.save()
    return Response(_coupon_dict(coupon))


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def coupon_redemptions(_request: HttpRequest, coupon_id: int):
    coupon = Coupon.objects.filter(id=coupon_id).first()
    if not coupon:
        return Response({"message": "Coupon not found."}, status=status.HTTP_404_NOT_FOUND)

    rows = (
        CouponRedemption.objects.select_related("sale")
        .filter(coupon_id=coupon.id)
        .order_by("-created_at")[:200]
    )
    return Response([_coupon_redemption_dict(row) for row in rows])


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def coupon_analytics(_request: HttpRequest):
    now_dt = timezone.now()
    coupons = list(Coupon.objects.all())
    redemptions = CouponRedemption.objects.select_related("coupon").all()

    counts = {
        "total": len(coupons),
        "active_now": 0,
        "upcoming": 0,
        "expired": 0,
        "inactive": 0,
    }

    for coupon in coupons:
        if not coupon.is_active:
            counts["inactive"] += 1
            continue
        if coupon.valid_from and coupon.valid_from > now_dt:
            counts["upcoming"] += 1
            continue
        if coupon.valid_to and coupon.valid_to < now_dt:
            counts["expired"] += 1
            continue
        counts["active_now"] += 1

    discount_given_total = round(sum(row.discount_applied for row in redemptions), 2)
    redemptions_total = redemptions.count()

    coupon_totals: dict[int, dict[str, float | int | str]] = {}
    for row in redemptions:
        item = coupon_totals.setdefault(
            row.coupon_id,
            {
                "coupon_id": str(row.coupon_id),
                "code": row.coupon.code,
                "redemptions": 0,
                "discount_total": 0.0,
            },
        )
        item["redemptions"] = int(item["redemptions"]) + 1
        item["discount_total"] = round(float(item["discount_total"]) + row.discount_applied, 2)

    top_coupons = sorted(
        coupon_totals.values(),
        key=lambda item: (float(item["discount_total"]), int(item["redemptions"])),
        reverse=True,
    )[:10]

    return Response(
        {
            "counts": counts,
            "redemptions_total": redemptions_total,
            "discount_given_total": discount_given_total,
            "top_coupons": top_coupons,
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def coupon_validate(request: HttpRequest):
    payload = request.data or {}
    code = str(payload.get("code", "")).strip().upper()
    subtotal = max(_to_float(payload.get("subtotal"), 0), 0)
    if not code:
        return Response({"message": "Coupon code is required."}, status=status.HTTP_400_BAD_REQUEST)

    coupon = Coupon.objects.filter(code=code).first()
    if not coupon:
        return Response({"message": "Coupon not found."}, status=status.HTTP_404_NOT_FOUND)

    now_dt = timezone.now()
    invalid_message = _coupon_validate(coupon, now_dt)
    if invalid_message:
        return Response({"message": invalid_message}, status=status.HTTP_400_BAD_REQUEST)

    discount_amount = _coupon_discount_amount(coupon, subtotal)
    if discount_amount <= 0:
        return Response({"message": "Coupon is not applicable for this order total."}, status=status.HTTP_400_BAD_REQUEST)

    return Response(
        {
            "coupon": _coupon_dict(coupon),
            "discount_amount": discount_amount,
        }
    )


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def products(request: HttpRequest):
    if request.method == "GET":
        q = str(request.query_params.get("q", "")).strip()
        category = str(request.query_params.get("category", "")).strip()
        low_stock = str(request.query_params.get("low_stock", "false")).lower() == "true"

        queryset = Product.objects.all().order_by("-updated_at")

        if q:
            queryset = queryset.filter(Q(name__icontains=q) | Q(sku__icontains=q) | Q(barcode__icontains=q))

        if category:
            queryset = queryset.filter(category=category)

        products_list = list(queryset)
        if low_stock:
            products_list = [product for product in products_list if product.stock_quantity <= product.reorder_level]

        return Response([_product_dict(product) for product in products_list])

    denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER})
    if denied:
        return denied

    payload = request.data or {}
    sku = str(payload.get("sku", "")).strip()
    name = str(payload.get("name", "")).strip()
    if not sku or not name:
        return Response({"message": "SKU and name are required."}, status=status.HTTP_400_BAD_REQUEST)

    if Product.objects.filter(sku=sku).exists():
        return Response({"message": "SKU already exists."}, status=status.HTTP_409_CONFLICT)

    created_by_id = payload.get("created_by")
    created_by = request.user
    if created_by_id:
        safe_created_by_id = _to_int(created_by_id)
        if safe_created_by_id is not None:
            created_by = User.objects.filter(id=safe_created_by_id).first() or request.user

    product = Product.objects.create(
        sku=sku,
        name=name,
        description=payload.get("description"),
        category=payload.get("category"),
        barcode=payload.get("barcode"),
        cost_price=_to_float(payload.get("cost_price", 0), 0),
        selling_price=_to_float(payload.get("selling_price", 0), 0),
        gst_rate=_to_float(payload.get("gst_rate", 18), 18),
        stock_quantity=_to_int(payload.get("stock_quantity", 0), 0) or 0,
        reorder_level=_to_int(payload.get("reorder_level", 5), 5) or 5,
        image_url=payload.get("image_url"),
        created_by=created_by,
    )

    return Response(_product_dict(product), status=status.HTTP_201_CREATED)


@api_view(["GET", "PUT", "DELETE"])
@permission_classes([IsAuthenticated])
def product_detail(request: HttpRequest, product_id: int):
    product = Product.objects.filter(id=product_id).first()
    if not product:
        return Response({"message": "Product not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        return Response(_product_dict(product))

    if request.method == "PUT":
        denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER})
        if denied:
            return denied

        payload = request.data or {}
        for field in ["sku", "name", "description", "category", "barcode", "image_url"]:
            if field in payload:
                setattr(product, field, payload.get(field))

        for field in ["cost_price", "selling_price", "gst_rate"]:
            if field in payload:
                setattr(product, field, _to_float(payload.get(field), 0))

        for field in ["stock_quantity", "reorder_level"]:
            if field in payload:
                setattr(product, field, _to_int(payload.get(field), 0) or 0)

        product.save()
        return Response(_product_dict(product))

    denied = _require_roles(request, {User.ROLE_ADMIN})
    if denied:
        return denied

    try:
        product.delete()
    except ProtectedError:
        return Response(
            {
                "message": "This product has sale history and cannot be deleted. Archive it or set stock to 0 instead."
            },
            status=status.HTTP_409_CONFLICT,
        )

    return Response({"success": True})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def low_stock_alerts(_request: HttpRequest):
    products_list = Product.objects.all().order_by("-updated_at")
    low_stock = [product for product in products_list if product.stock_quantity <= product.reorder_level]
    return Response([_product_dict(product) for product in low_stock])


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def expiry_alerts(request: HttpRequest):
    days = _to_int(request.query_params.get("days"), 30) or 30
    threshold = timezone.now().date() + timedelta(days=days)

    rows = ProductBatch.objects.select_related("product").filter(quantity_available__gt=0, expiry_date__isnull=False).order_by(
        "expiry_date"
    )

    alerts = []
    for batch in rows:
        if batch.expiry_date is None:
            continue
        if batch.expiry_date > threshold:
            continue

        days_left = (batch.expiry_date - timezone.now().date()).days
        if days_left < 0:
            suggested_discount = 100
        elif days_left <= 7:
            suggested_discount = 20
        elif days_left <= 15:
            suggested_discount = 10
        else:
            suggested_discount = 5

        alerts.append(
            {
                **_batch_dict(batch),
                "days_left": days_left,
                "suggested_discount_percent": suggested_discount,
            }
        )

    return Response(alerts)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def sales(request: HttpRequest):
    if request.method == "GET":
        sale_rows = Sale.objects.prefetch_related("items__product").all().order_by("-created_at")[:200]
        return Response([_sale_detail_dict(row) for row in sale_rows])

    denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER, User.ROLE_CASHIER})
    if denied:
        return denied

    payload = request.data or {}
    items = payload.get("items", [])
    if not isinstance(items, list) or len(items) == 0:
        return Response({"message": "Sale items are required."}, status=status.HTTP_400_BAD_REQUEST)

    invoice = str(payload.get("invoice_number") or _invoice_number())
    if Sale.objects.filter(invoice_number=invoice).exists():
        invoice = _invoice_number()

    sale_user = request.user
    user_id_payload = payload.get("user_id")
    if user_id_payload:
        safe_user_id = _to_int(user_id_payload)
        if safe_user_id is not None:
            sale_user = User.objects.filter(id=safe_user_id).first() or request.user

    normalized_items: list[tuple[Product, int, float, float]] = []
    sale_customer = None
    points_redeemed = max(_to_int(payload.get("points_redeemed"), 0) or 0, 0)
    coupon_code = str(payload.get("coupon_code", "")).strip().upper()
    coupon_obj = None
    coupon_discount = 0.0
    customer_phone = str(payload.get("customer_phone", "")).strip()
    customer_id_payload = _to_int(payload.get("customer_id"))
    if customer_id_payload is not None:
        sale_customer = Customer.objects.filter(id=customer_id_payload).first()
    elif customer_phone:
        sale_customer, _ = Customer.objects.get_or_create(
            phone=customer_phone,
            defaults={"name": payload.get("customer_name")},
        )
        if payload.get("customer_name") and not sale_customer.name:
            sale_customer.name = payload.get("customer_name")
            sale_customer.save(update_fields=["name", "updated_at"])

    if points_redeemed > 0 and not sale_customer:
        return Response(
            {"message": "Customer is required to redeem loyalty points."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if sale_customer and points_redeemed > sale_customer.loyalty_points:
        return Response(
            {"message": "Insufficient loyalty points for redemption."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        for item in items:
            product_id = _to_int(item.get("product_id"))
            quantity = _to_int(item.get("quantity"), 0) or 0

            if product_id is None:
                return Response({"message": "Invalid product_id in sale items."}, status=status.HTTP_400_BAD_REQUEST)

            if quantity <= 0:
                return Response({"message": "Invalid quantity in sale items."}, status=status.HTTP_400_BAD_REQUEST)

            product = Product.objects.select_for_update().filter(id=product_id).first()
            if not product:
                return Response({"message": f"Product {product_id} not found."}, status=status.HTTP_404_NOT_FOUND)

            if product.stock_quantity < quantity:
                return Response({"message": f"Insufficient stock for {product.name}."}, status=status.HTTP_400_BAD_REQUEST)

            normalized_items.append(
                (
                    product,
                    quantity,
                    _to_float(item.get("unit_price"), 0),
                    _to_float(item.get("total_price"), 0),
                )
            )

        if coupon_code:
            coupon_obj = Coupon.objects.select_for_update().filter(code=coupon_code).first()
            if not coupon_obj:
                return Response({"message": "Coupon not found."}, status=status.HTTP_404_NOT_FOUND)

            invalid_message = _coupon_validate(coupon_obj, timezone.now())
            if invalid_message:
                return Response({"message": invalid_message}, status=status.HTTP_400_BAD_REQUEST)

            subtotal_amount = sum(line_total for _, _, _, line_total in normalized_items)
            coupon_discount = _coupon_discount_amount(coupon_obj, subtotal_amount)
            if coupon_discount <= 0:
                return Response({"message": "Coupon is not applicable for this order total."}, status=status.HTTP_400_BAD_REQUEST)

        sale = Sale.objects.create(
            invoice_number=invoice,
            customer_name=payload.get("customer_name"),
            customer=sale_customer,
            total_amount=_to_float(payload.get("total_amount", 0), 0),
            tax_amount=_to_float(payload.get("tax_amount", 0), 0),
            discount=_to_float(payload.get("discount", 0), 0),
            payment_method=str(payload.get("payment_method", "cash")),
            user=sale_user,
        )

        for product, quantity, unit_price, total_price in normalized_items:
            remaining = quantity

            # FEFO allocation: consume earliest-expiring batch quantities first.
            batches = list(
                ProductBatch.objects.select_for_update()
                .filter(product_id=product.id, quantity_available__gt=0)
                .order_by("created_at")
            )
            batches.sort(key=lambda b: (b.expiry_date is None, b.expiry_date or timezone.now().date(), b.created_at))

            for batch in batches:
                if remaining <= 0:
                    break
                consumed = min(batch.quantity_available, remaining)
                batch.quantity_available -= consumed
                batch.save(update_fields=["quantity_available"])
                remaining -= consumed

            product.stock_quantity -= quantity
            product.save()

            SaleItem.objects.create(
                sale=sale,
                product=product,
                quantity=quantity,
                unit_price=unit_price,
                total_price=total_price,
            )

        if coupon_obj:
            CouponRedemption.objects.create(
                coupon=coupon_obj,
                sale=sale,
                discount_applied=coupon_discount,
            )
            coupon_obj.used_count += 1
            coupon_obj.save(update_fields=["used_count", "updated_at"])

        if sale_customer:
            if points_redeemed > 0:
                sale_customer.loyalty_points = max(0, sale_customer.loyalty_points - points_redeemed)
                _sync_customer_tier(sale_customer)
                sale_customer.save(update_fields=["loyalty_points", "loyalty_tier", "updated_at"])
                LoyaltyLedger.objects.create(
                    customer=sale_customer,
                    sale=sale,
                    points_delta=-points_redeemed,
                    reason="sale_redeem",
                )

            earned_points = max(int(sale.total_amount // 100), 0)
            if earned_points > 0:
                sale_customer.loyalty_points += earned_points
                _sync_customer_tier(sale_customer)
                sale_customer.save(update_fields=["loyalty_points", "loyalty_tier", "updated_at"])
                LoyaltyLedger.objects.create(
                    customer=sale_customer,
                    sale=sale,
                    points_delta=earned_points,
                    reason="sale_earn",
                )

        SaleAudit.objects.create(
            action=SaleAudit.ACTION_SALE_CREATED,
            sale=sale,
            user=request.user,
            details=json.dumps(
                {
                    "payment_method": payload.get("payment_method", "cash"),
                    "payment_breakup": payload.get("payment_breakup"),
                    "invoice_number": sale.invoice_number,
                    "coupon_code": coupon_code or None,
                    "coupon_discount": coupon_discount,
                    "points_redeemed": points_redeemed,
                }
            ),
        )

    return Response(_sale_dict(sale), status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def sale_by_invoice(_request: HttpRequest, invoice_number: str):
    sale = Sale.objects.prefetch_related("items__product").filter(invoice_number=invoice_number).first()
    if not sale:
        return Response({"message": "Sale not found."}, status=status.HTTP_404_NOT_FOUND)
    return Response(_sale_detail_dict(sale))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def sale_refund(request: HttpRequest, sale_id: int):
    denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER, User.ROLE_CASHIER})
    if denied:
        return denied

    sale = Sale.objects.prefetch_related("items__product", "items__return_items").filter(id=sale_id).first()
    if not sale:
        return Response({"message": "Sale not found."}, status=status.HTTP_404_NOT_FOUND)

    payload = request.data or {}
    reason = str(payload.get("reason", "")).strip() or "Customer return"
    request_items = payload.get("items") if isinstance(payload.get("items"), list) else []

    if len(request_items) == 0:
        request_items = [{"sale_item_id": item.id, "quantity": item.quantity} for item in sale.items.all()]

    requested_map = {}
    for row in request_items:
        sale_item_id = _to_int(row.get("sale_item_id"))
        quantity = _to_int(row.get("quantity"), 0) or 0
        if sale_item_id is None or quantity <= 0:
            continue
        requested_map[sale_item_id] = quantity

    if len(requested_map) == 0:
        return Response({"message": "No valid refund items provided."}, status=status.HTTP_400_BAD_REQUEST)

    total_refund = 0.0
    created_items: list[tuple[SaleItem, int, float]] = []

    with transaction.atomic():
        sale_items = list(sale.items.select_related("product").all())

        for item in sale_items:
            if item.id not in requested_map:
                continue

            already_refunded = sum(ret.quantity for ret in item.return_items.all())
            refundable = max(item.quantity - already_refunded, 0)
            requested_qty = requested_map[item.id]
            qty = min(requested_qty, refundable)

            if qty <= 0:
                continue

            product = Product.objects.select_for_update().get(id=item.product_id)
            product.stock_quantity += qty
            product.save(update_fields=["stock_quantity", "updated_at"])

            ProductBatch.objects.create(
                product=product,
                batch_code=f"RETURN-{sale.invoice_number}",
                manufacturing_date=None,
                expiry_date=None,
                quantity_available=qty,
                unit_cost=product.cost_price,
            )

            refund_amount = qty * item.unit_price
            total_refund += refund_amount
            created_items.append((item, qty, refund_amount))

        if len(created_items) == 0:
            return Response({"message": "Items are already fully refunded."}, status=status.HTTP_400_BAD_REQUEST)

        refund = SaleReturn.objects.create(
            sale=sale,
            reason=reason,
            total_refund=round(total_refund, 2),
            created_by=request.user,
        )

        for item, qty, amount in created_items:
            SaleReturnItem.objects.create(
                sale_return=refund,
                sale_item=item,
                quantity=qty,
                refund_amount=round(amount, 2),
            )

        if sale.customer_id:
            points_reversal = max(int(total_refund // 100), 0)
            if points_reversal > 0:
                sale.customer.loyalty_points = max(0, sale.customer.loyalty_points - points_reversal)
                _sync_customer_tier(sale.customer)
                sale.customer.save(update_fields=["loyalty_points", "loyalty_tier", "updated_at"])
                LoyaltyLedger.objects.create(
                    customer=sale.customer,
                    sale=sale,
                    points_delta=-points_reversal,
                    reason="refund_reversal",
                )

        SaleAudit.objects.create(
            action=SaleAudit.ACTION_REFUND_CREATED,
            sale=sale,
            user=request.user,
            details=json.dumps(
                {
                    "sale_return_id": refund.id,
                    "invoice_number": sale.invoice_number,
                    "reason": reason,
                    "total_refund": refund.total_refund,
                }
            ),
        )

    return Response(
        {
            "success": True,
            "sale_id": str(sale.id),
            "invoice_number": sale.invoice_number,
            "total_refund": round(total_refund, 2),
            "reason": reason,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def suppliers(request: HttpRequest):
    if request.method == "GET":
        rows = Supplier.objects.all().order_by("name")
        return Response([_supplier_dict(row) for row in rows])

    denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER})
    if denied:
        return denied

    payload = request.data or {}
    name = str(payload.get("name", "")).strip()
    if not name:
        return Response({"message": "Supplier name is required."}, status=status.HTTP_400_BAD_REQUEST)

    supplier, _ = Supplier.objects.get_or_create(
        name=name,
        defaults={
            "contact": payload.get("contact"),
            "email": payload.get("email"),
            "address": payload.get("address"),
            "payment_terms": payload.get("payment_terms"),
        },
    )

    return Response(_supplier_dict(supplier), status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def reorder_suggestions(_request: HttpRequest):
    rows = Product.objects.all().order_by("name")
    suggestions = []
    for product in rows:
        if product.stock_quantity > product.reorder_level:
            continue

        suggested_qty = max(product.reorder_level * 2 - product.stock_quantity, 1)
        suggestions.append(
            {
                "product_id": str(product.id),
                "sku": product.sku,
                "name": product.name,
                "stock_quantity": product.stock_quantity,
                "reorder_level": product.reorder_level,
                "suggested_qty": suggested_qty,
                "estimated_unit_cost": product.cost_price,
                "estimated_cost": round(suggested_qty * product.cost_price, 2),
            }
        )

    return Response(suggestions)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def purchases(request: HttpRequest):
    if request.method == "GET":
        rows = PurchaseOrder.objects.select_related("supplier").prefetch_related("items__product").order_by("-created_at")[:200]
        return Response([_purchase_dict(row) for row in rows])

    denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER})
    if denied:
        return denied

    payload = request.data or {}
    supplier_id = _to_int(payload.get("supplier_id"))
    if supplier_id is None:
        return Response({"message": "supplier_id is required."}, status=status.HTTP_400_BAD_REQUEST)

    supplier = Supplier.objects.filter(id=supplier_id).first()
    if not supplier:
        return Response({"message": "Supplier not found."}, status=status.HTTP_404_NOT_FOUND)

    items = payload.get("items") or []
    if not isinstance(items, list) or len(items) == 0:
        return Response({"message": "At least one purchase item is required."}, status=status.HTTP_400_BAD_REQUEST)

    po_number = str(payload.get("po_number") or _po_number())
    if PurchaseOrder.objects.filter(po_number=po_number).exists():
        po_number = _po_number()

    with transaction.atomic():
        po = PurchaseOrder.objects.create(
            po_number=po_number,
            supplier=supplier,
            status=PurchaseOrder.STATUS_DRAFT,
            created_by=request.user,
        )

        expected_total = 0.0
        for raw in items:
            product_id = _to_int(raw.get("product_id"))
            quantity_ordered = _to_int(raw.get("quantity_ordered"), 0) or 0
            unit_cost = _to_float(raw.get("unit_cost"), 0)

            if product_id is None or quantity_ordered <= 0:
                return Response({"message": "Invalid purchase item payload."}, status=status.HTTP_400_BAD_REQUEST)

            product = Product.objects.filter(id=product_id).first()
            if not product:
                return Response({"message": f"Product {product_id} not found."}, status=status.HTTP_404_NOT_FOUND)

            PurchaseOrderItem.objects.create(
                purchase_order=po,
                product=product,
                quantity_ordered=quantity_ordered,
                quantity_received=0,
                unit_cost=unit_cost,
            )
            expected_total += quantity_ordered * unit_cost

        po.expected_total = round(expected_total, 2)
        po.save(update_fields=["expected_total", "updated_at"])

    po = PurchaseOrder.objects.select_related("supplier").prefetch_related("items__product").get(id=po.id)
    return Response(_purchase_dict(po), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def purchase_receive(request: HttpRequest, purchase_id: int):
    denied = _require_roles(request, {User.ROLE_ADMIN, User.ROLE_MANAGER})
    if denied:
        return denied

    po = PurchaseOrder.objects.select_related("supplier").prefetch_related("items__product").filter(id=purchase_id).first()
    if not po:
        return Response({"message": "Purchase order not found."}, status=status.HTTP_404_NOT_FOUND)

    payload = request.data or {}
    received_items = payload.get("items") if isinstance(payload.get("items"), list) else []
    received_map = {}
    for item in received_items:
        purchase_item_id = _to_int(item.get("purchase_item_id"))
        if purchase_item_id is None:
            continue

        received_map[purchase_item_id] = {
            "quantity_received": _to_int(item.get("quantity_received"), 0) or 0,
            "batch_code": item.get("batch_code"),
            "manufacturing_date": _to_date(item.get("manufacturing_date")),
            "expiry_date": _to_date(item.get("expiry_date")),
        }

    with transaction.atomic():
        po_items = list(po.items.select_related("product").all())
        for item in po_items:
            default_remaining = max(item.quantity_ordered - item.quantity_received, 0)
            custom = received_map.get(item.id)
            qty = custom["quantity_received"] if custom else default_remaining
            qty = max(0, min(qty, default_remaining))

            if qty == 0:
                continue

            product = Product.objects.select_for_update().get(id=item.product_id)
            product.stock_quantity += qty
            product.save(update_fields=["stock_quantity", "updated_at"])

            ProductBatch.objects.create(
                product=product,
                batch_code=(custom or {}).get("batch_code") if custom else None,
                manufacturing_date=(custom or {}).get("manufacturing_date") if custom else None,
                expiry_date=(custom or {}).get("expiry_date") if custom else None,
                quantity_available=qty,
                unit_cost=item.unit_cost,
            )

            item.quantity_received += qty
            item.save(update_fields=["quantity_received"])

        if all(item.quantity_received >= item.quantity_ordered for item in po_items):
            po.status = PurchaseOrder.STATUS_RECEIVED
            po.save(update_fields=["status", "updated_at"])

    po = PurchaseOrder.objects.select_related("supplier").prefetch_related("items__product").get(id=po.id)
    return Response(_purchase_dict(po))


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def batches(request: HttpRequest):
    product_id = _to_int(request.query_params.get("product_id"))
    queryset = ProductBatch.objects.select_related("product").order_by("expiry_date", "created_at")
    if product_id is not None:
        queryset = queryset.filter(product_id=product_id)
    return Response([_batch_dict(row) for row in queryset[:500]])


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def profit_summary(_request: HttpRequest):
    sale_items = SaleItem.objects.select_related("product", "sale").all()

    total_revenue = 0.0
    total_cost = 0.0
    by_category: dict[str, dict[str, float]] = {}
    by_day: dict[str, float] = {}
    by_week: dict[str, float] = {}
    by_month: dict[str, float] = {}
    by_product: dict[str, dict[str, float | str]] = {}

    for item in sale_items:
        revenue = item.total_price
        cost = item.quantity * (item.product.cost_price or 0)
        profit = revenue - cost
        category = item.product.category or "Uncategorized"

        total_revenue += revenue
        total_cost += cost

        bucket = by_category.setdefault(category, {"revenue": 0.0, "cost": 0.0, "profit": 0.0})
        bucket["revenue"] += revenue
        bucket["cost"] += cost
        bucket["profit"] += profit

        day_key = item.sale.created_at.strftime("%Y-%m-%d")
        week_key = item.sale.created_at.strftime("%Y-W%W")
        month_key = item.sale.created_at.strftime("%Y-%m")
        by_day[day_key] = by_day.get(day_key, 0.0) + profit
        by_week[week_key] = by_week.get(week_key, 0.0) + profit
        by_month[month_key] = by_month.get(month_key, 0.0) + profit

        product_key = str(item.product_id)
        product_bucket = by_product.setdefault(
            product_key,
            {
                "product_id": str(item.product_id),
                "name": item.product.name,
                "profit": 0.0,
                "units": 0.0,
            },
        )
        product_bucket["profit"] = float(product_bucket["profit"]) + profit
        product_bucket["units"] = float(product_bucket["units"]) + item.quantity

    gross_profit = total_revenue - total_cost
    margin = (gross_profit / total_revenue * 100) if total_revenue > 0 else 0.0

    performers = sorted(by_product.values(), key=lambda row: float(row["profit"]), reverse=True)
    low_movers = Product.objects.filter(stock_quantity__gt=0).annotate(units_sold=Sum("sale_items__quantity")).filter(
        Q(units_sold__isnull=True) | Q(units_sold__lte=2)
    )[:10]

    return Response(
        {
            "totals": {
                "revenue": round(total_revenue, 2),
                "cost": round(total_cost, 2),
                "profit": round(gross_profit, 2),
                "margin_percent": round(margin, 2),
            },
            "by_category": [
                {
                    "category": key,
                    "revenue": round(value["revenue"], 2),
                    "cost": round(value["cost"], 2),
                    "profit": round(value["profit"], 2),
                }
                for key, value in sorted(by_category.items())
            ],
            "trend": {
                "daily": [{"period": key, "profit": round(value, 2)} for key, value in sorted(by_day.items())],
                "weekly": [{"period": key, "profit": round(value, 2)} for key, value in sorted(by_week.items())],
                "monthly": [{"period": key, "profit": round(value, 2)} for key, value in sorted(by_month.items())],
            },
            "performers": {
                "best": performers[:10],
                "worst": list(reversed(performers[-10:])),
                "dead_stock": [
                    {
                        "product_id": str(row.id),
                        "name": row.name,
                        "sku": row.sku,
                        "stock_quantity": row.stock_quantity,
                        "units_sold": int(row.units_sold or 0),
                    }
                    for row in low_movers
                ],
            },
        }
    )
