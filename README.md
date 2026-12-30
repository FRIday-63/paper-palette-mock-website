# The Paper Palette

> *"Make Every Day a Little More Alive and Creative."*

A multi-page mock stationery and desk-goods storefront built with plain HTML, CSS, and vanilla JavaScript — designed around a minimal, youthful, cheerful, and organised aesthetic.

## Credits & AI Disclosure

The **design, visual direction, layout concepts, feature ideas, and brand feel** were created and directed by me. The **programming/code implementation** was written with AI assistance.

## Brand Palette

- **Lavender:** `#B8A5E8` *(deepened `#7B5FC7` for high-contrast highlights)*
- **Cream:** `#FFF8EB`
- **Charcoal:** `#303030`
- **Soft Coral:** `#F28B82`

## Pages & Features

- **Home (`index.html`):** Full-screen hero with an interactive smooth brush-trail spotlight reveal, transparent-to-cream scroll-aware navbar with a slide-out drawer, fountain-pen **Featured** banner with a slow looping product carousel, **Shop by Category** tiles, and an **About** preview.
- **Shop (`shop.html`):** All 16 products with matching editorial photography, red-strikethrough sale pricing, star ratings, bought counts, **live search bar**, and category tile filtering (`All`, `Notebooks`, `Pens`, `Stickers`, `Basic Items`, `Bags`, `Desktop Accessories`).
- **Product Details (`product.html` & in-page expanding sheet):** Clicking any item opens a GPU-smooth expanding sheet directly from the card (no page reload) with full description, highlights, quantity stepper, **Add to Cart**, and customer reviews.
- **Cart (`cart.html`):** Persistent `localStorage` cart synced across every page with live badge count, quantity controls, remove/clear actions, free shipping over `$35`, and mock demo checkout.
- **Account (`auth.html`):** Demo Sign In / Create Account flow stored locally in the browser (`localStorage`).
- **About (`about.html`) & Contact (`contact.html`):** Brand story, core values, and a mock contact form.

## Running Locally

Open `index.html` directly in a browser or serve the folder with VS Code's **Live Server** extension.
