from django.contrib import admin

from .models import Product, Sale, SaleItem, User

admin.site.register(User)
admin.site.register(Product)
admin.site.register(Sale)
admin.site.register(SaleItem)
