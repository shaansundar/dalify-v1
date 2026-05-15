# Dalify Minimal Shopify Theme

A lean Shopify Online Store 2.0 theme for Dalify, an organic pulses and grains brand shipping across India.

## What is included

- Minimal Liquid theme structure with no build step.
- Product, collection, cart, page, list-collections, and 404 templates.
- Home page sections for hero, featured collection, and brand value props.
- One CSS file and one tiny JS file for the mobile menu.

## Setup

1. In Shopify admin, set the store name to `Dalify`.
2. Create products for pulses, grains, rice, and millets.
3. Create collections such as `Pulses`, `Grains`, `Rice`, and `Millets`.
4. Add a `main-menu` menu with links to Home, Shop, and Cart.
5. Upload this theme folder with Shopify CLI:

```bash
shopify theme push
```

Or zip the folder contents and upload them from Shopify admin under **Online Store > Themes**.

## Minimal configuration

The theme intentionally avoids app dependencies, custom metafields, and complex settings. Most storefront content comes from Shopify-native products, collections, menus, and pages.
