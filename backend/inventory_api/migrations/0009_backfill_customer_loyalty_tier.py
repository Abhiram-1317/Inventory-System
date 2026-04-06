from django.db import migrations


def forwards(apps, schema_editor):
    Customer = apps.get_model("inventory_api", "Customer")
    for customer in Customer.objects.all().iterator():
        points = customer.loyalty_points or 0
        if points >= 5000:
            tier = "platinum"
        elif points >= 2000:
            tier = "gold"
        elif points >= 800:
            tier = "silver"
        else:
            tier = "bronze"
        if customer.loyalty_tier != tier:
            customer.loyalty_tier = tier
            customer.save(update_fields=["loyalty_tier"])


def backwards(apps, schema_editor):
    Customer = apps.get_model("inventory_api", "Customer")
    Customer.objects.all().update(loyalty_tier="bronze")


class Migration(migrations.Migration):

    dependencies = [
        ("inventory_api", "0008_customer_loyalty_tier"),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
    ]
