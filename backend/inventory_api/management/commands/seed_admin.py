from __future__ import annotations

import os

from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model


class Command(BaseCommand):
    help = "Seed a default admin account for local development"

    def handle(self, *args, **options):
        user_model = get_user_model()
        email = os.getenv("SEED_ADMIN_EMAIL", "admin@shop.local").strip().lower()
        password = os.getenv("SEED_ADMIN_PASSWORD", "admin123").strip()

        if not email or not password:
            self.stdout.write(self.style.WARNING("SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD missing."))
            return

        if user_model.objects.filter(email=email).exists():
            self.stdout.write("Admin already exists.")
            return

        user_model.objects.create_superuser(
            username=email,
            email=email,
            password=password,
            role="admin",
            full_name="Store Admin",
        )
        self.stdout.write(self.style.SUCCESS(f"Created admin: {email}"))
