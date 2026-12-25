# Nakoda Imitation — Project Architecture Guide

> **Quick Guide:** Everything you need to know about **where files live** and **what each folder does**.

---

## 1. High-Level Workspace Layout

```text
ecommerce-webiste-main/
├── src/                    ← All application source code (frontend + backend APIs + DB models)
├── public/                 ← Static images, logos, favicon, robots.txt, and web manifest
├── tests/                  ← Playwright End-to-End (E2E) automated browser tests (`npm test`)
├── ARCHITECTURE.md         ← This folder & data-flow guide
├── README.md               ← Setup, security rules & environment variable overview
├── package.json            ← Project scripts (`dev`, `build`, `start`, `test`) & dependencies
├── next.config.js          ← Next.js image remote hosts, headers & build configuration
├── tailwind.config.js      ← Tailwind CSS theme tokens, colors, shadows & fonts
└── playwright.config.js    ← Playwright test runner settings
```

---

## 2. Inside `src/` — What Goes Under What

```text
src/
├── proxy.js                ← Next.js 16 security middleware / request guard
│
├── app/                    ← ROUTES & BACKEND APIs (Next.js App Router)
│   ├── layout.jsx          ← Root HTML shell + AuthProvider, CatalogProvider, StoreProvider
│   ├── page.jsx            ← Main storefront (`/?tab=home|catalog|offers|cart|wishlist|profile`)
│   ├── globals.css         ← Tailwind base + custom storefront utility styles
│   ├── error.jsx           ← Global runtime error boundary
│   ├── not-found.jsx       ← Global 404 page
│   ├── loading.jsx         ← Root route loading skeleton
│   ├── sitemap.js          ← Dynamic XML sitemap (`/sitemap.xml`)
│   │
│   ├── product/[id]/       ← Individual Product Detail Page (`/product/PRODUCT_ID`) + `not-found.jsx`
│   ├── products/[slug]/    ← Slug-based Product Detail alias (`/products/slug`) + `not-found.jsx`
│   ├── catalog/            ← Direct `/catalog` entry route
│   ├── collections/[slug]/ ← Dynamic collection landing page
│   ├── offers/             ← Direct `/offers` route
│   ├── cart/ & wishlist/   ← Direct `/cart` and `/wishlist` routes
│   ├── login/ & signup/    ← Customer authentication pages
│   ├── profile/            ← Customer account, addresses, orders & chat
│   ├── contact/ & privacy-policy/ ← Contact form (DPDP consent), Privacy Policy & FAQ
│   ├── admin/              ← Admin Portal (`/admin`, `/admin/login`)
│   │
│   └── api/                ← SERVER REST API ENDPOINTS (JSON responses)
│       ├── catalog/        ← Unified storefront bundle (`GET /api/catalog`)
│       ├── products/       ← Product CRUD, stock, reviews, bulk ops, Excel import, sharing metrics
│       ├── categories/     ← Category CRUD
│       ├── offers/         ← Offers & promo code CRUD + server coupon validation (`/validate`)
│       ├── orders/         ← Order checkout (`POST`), retrieval (`GET`), status (`PUT`), removal (`DELETE`), chat
│       ├── cart/           ← Authenticated customer cart sync (`GET/POST/DELETE`)
│       ├── wishlist/       ← Authenticated wishlist sync (`GET/POST/DELETE`)
│       ├── auth/           ← Customer login, signup, session (`me`), logout, profile
│       ├── admin/          ← Admin login, session check, logout, order accept/reject, review moderation, seed
│       ├── explore/        ← Explore collections & ordering/visibility
│       ├── hero-showcase/  ← Homepage 2x2 showcase cards config
│       ├── contact/ & inquiries/ ← Contact messages & bulk order inquiries
│       ├── conversations/  ← Customer ↔ Seller messaging threads
│       ├── realtime/       ← Server-Sent Events (SSE) live catalog/order sync
│       ├── settings/       ← Store name, WhatsApp number, address & config
│       ├── upload/         ← Cloudinary image upload handler
│       └── email/test/     ← SMTP email test endpoint
│
├── components/             ← UI COMPONENTS (Organized by Feature Domain)
│   ├── layout/             ← `Navbar`, `Footer`, `FloatingCartBar`, `SmoothScrollProvider`, animations
│   ├── home/               ← `HeroSection`, `FeatureBenefits`, `PromoBanner`
│   ├── product/            ← `ProductCard`, `ProductDetailClient`, `ShareProductModal`, `Categories`, `PopularProducts`, `FilterDrawer`, `ProductReviews`, `RecentlyViewed`, `TrackProductView`
│   ├── catalog/            ← `CatalogPage` (search, category filters, sorting, grid)
│   ├── cart/               ← `CartPage` (bag items, wishlist tab, promo input, 3-step CheckoutModal)
│   ├── offers/             ← `OffersPage` (customer coupon & deal cards)
│   ├── orders/             ← `OrderChatModal`
│   ├── profile/            ← `ProfilePage`, `ProfileMessages`
│   ├── contact/            ← `ContactInquirePage`
│   ├── auth/               ← `AuthCard`, `AuthHeader`, `AuthTabs`, `LoginForm`, `SignupForm`, `AuthMessage`
│   ├── chat/               ← `UnifiedChatWindow`
│   ├── common/             ← `AuthModal`, `QuickViewModal`, `BrandLoadingScreen`, `Toast`
│   ├── ui/                 ← `hero-17`, `AccordionGallery`, `InfiniteMenu`, `SwipeToast`, `text-scatter`
│   └── admin/              ← `AdminLayout`, `AdminDashboard`, `AdminProducts`, `AdminCategories`, `AdminOffers`, `AdminOrders`, `AdminInventory`, `AdminReviews`, `AdminExplore`, `AdminHeroShowcase`, `AdminInquiries`, `AdminSettings`, `AdminExcelImport`, `AdminBulkImportModal`, `AdminProductModal`, `ImageCropperModal`, `explore/`
│
├── context/                ← GLOBAL REACT STATE PROVIDERS
│   ├── AuthContext.jsx     ← Customer authentication state & checkout/wishlist auth modal trigger
│   ├── CatalogContext.jsx  ← Storefront & admin catalog data (products, categories, offers, settings, live sync)
│   └── StoreContext.jsx    ← Shared cart, wishlist, orders, toast notifications & `ShareProductModal` state
│
├── models/                 ← MONGODB MONGOOSE SCHEMAS (16 collections)
│   ├── Product.js          ├── Category.js         ├── Offer.js           ├── CouponUsage.js
│   ├── Order.js            ├── Cart.js             ├── Wishlist.js        ├── Review.js
│   ├── User.js             ├── StoreConfig.js      ├── ExploreCollection.js ├── Migration.js
│   ├── Inquiry.js          ├── ContactMessage.js   ├── ContactConsent.js  ├── Conversation.js    └── Message.js
│
├── lib/                    ← SERVER UTILITIES, DATABASE & SECURITY
│   ├── mongodb.js          ← MongoDB Atlas connection pool + Windows SRV DNS resolver & offline timeout guard
│   ├── db.js               ← Database access layer (MongoDB primary + local `db.json` fallback + memory cache)
│   ├── auth.js             ← JWT signing/verification & token revocation (`customer_token`, `admin_token`)
│   ├── couponValidation.js ← Server-side promo code, category, expiry & usage limit checks
│   ├── stockRules.js       ← Stock status & purchasable quantity rules
│   ├── productImport.js    ← Validated bulk/Excel product parsing
│   ├── cloudinary.js       ← Media upload client
│   ├── email.js            ← Nodemailer order & inquiry notifications
│   ├── rateLimit.js        ← Endpoint rate limiting
│   ├── events.js           ← Real-time event broadcaster
│   ├── uploadClient.js     ← Client-side image upload helper
│   └── validations/        ← Zod schemas (`auth.js`, `contact.js`)
│
├── services/               ← FRONTEND API CLIENT HELPERS
│   ├── apiClient.js        ← Base fetch wrapper with error handling
│   ├── authService.js      ├── offerService.js     ├── orderService.js
│   ├── inquiryService.js   └── chatService.js
│
├── utils/                  ← SHARED PURE HELPERS (Browser + Server)
│   ├── productShare.js     ← Canonical product URLs, Open Graph image URLs, WhatsApp share text & tracking
│   ├── productOptions.js   ← Product color & size variant helpers
│   ├── formatPrice.js      ← Currency (`₹`) formatting
│   ├── whatsapp.js         ← Direct store support & WhatsApp ordering links
│   ├── excelTemplate.js    ← Excel template generator
│   ├── validation.js       ← Form & field validators
│   └── confetti.js         ← Order confirmation animation
│
└── data/                   ← STATIC CONFIG & LOCAL FALLBACK STORE
    ├── constants.js        ← Brand defaults (`STORE_CONFIG`, FAQ data, store hours/address)
    └── db.json             ← Local JSON fallback when MongoDB Atlas is offline (categories, offers, users, orders)
```

---

## 3. How Data Flows (End-to-End)

1. **Page Load (SSR):** `src/app/layout.jsx` calls `getCatalogBundle()` in `src/lib/db.js`, querying MongoDB (via `src/lib/mongodb.js` and `src/models/*`) and passing initial catalog data into `CatalogProvider`.
2. **Product Browsing & Sharing:** Clicking any product card opens `/product/[id]` (`src/app/product/[id]/page.jsx`), which renders server-side Open Graph metadata (`generateMetadata`) + `ProductDetailClient`. Clicking the share icon opens `ShareProductModal` via `StoreContext`.
3. **Cart → Login → Checkout:** Guest cart items stay saved in `sessionStorage` (`nakoda_guest_cart_v1`). When a guest signs in or signs up at checkout (`AuthContext` → `StoreContext`), guest items merge cleanly with `/api/cart`, and `CartPage` submits validated orders to `POST /api/orders`.
4. **Admin Operations:** `/admin` (`AdminLayout`) calls admin-protected REST endpoints (`verifyAdminAuth`) to manage products, offers, categories, orders (accept, reject, chat, remove), and storefront settings.
