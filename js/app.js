// The Paper Palette — shared interactivity across all pages
const CART_KEY = "paperPaletteCart";
const USER_KEY = "paperPaletteUser";
const PRODUCTS = window.PAPER_PALETTE_PRODUCTS || [];
const H = window.PPHelpers || null;

// --- Cart helpers (localStorage) ---
const readCart = () => {
    try {
        const parsed = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const writeCart = (items) => {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    updateCartBadge(items);
};

const getCartCount = (items) => items.reduce((sum, item) => sum + (item.qty || 0), 0);

const updateCartBadge = (items = readCart()) => {
    const count = getCartCount(items);
    document.querySelectorAll("#cart-btn").forEach((btn) => {
        btn.textContent = `Cart (${count})`;
    });
};

const addToCart = (id, qty = 1) => {
    const product = PRODUCTS.find((p) => p.id === String(id));
    if (!product) return;
    const cart = readCart();
    const existing = cart.find((item) => item.id === product.id);
    if (existing) {
        existing.qty += qty;
    } else {
        cart.push({ id: product.id, qty });
    }
    writeCart(cart);
};

// Always sync navbar Cart badge on load
updateCartBadge();

// Shared product detail renderer (used by both the in-page expanding modal & standalone product.html)
const renderProductContent = (product, { includeBack = false, includeRelated = false } = {}) => {
    if (!product || !H) return "";
    const savings = Math.max(0, product.oldPrice - product.price);
    const stars = H.renderStars(product.rating);

    const highlightsHtml = product.highlights
        .map((h) => `<li>${H.escapeHtml(h)}</li>`)
        .join("");

    const reviewsHtml = product.reviews
        .map(
            (r) => `
            <article class="review-card">
                <div class="review-head">
                    <strong>${H.escapeHtml(r.author)}</strong>
                    <span class="review-date">${H.escapeHtml(r.date)}</span>
                </div>
                <div class="stars" aria-label="${r.rating} out of 5 stars">${H.renderStars(r.rating)}</div>
                <p>${H.escapeHtml(r.text)}</p>
            </article>
        `
        )
        .join("");

    const relatedHtml = includeRelated
        ? `<section class="related-section">
                <h2>You Might Also Like</h2>
                <div class="product-grid">
                    ${PRODUCTS.filter((p) => p.id !== product.id && p.category === product.category)
                        .concat(PRODUCTS.filter((p) => p.id !== product.id && p.category !== product.category))
                        .slice(0, 4)
                        .map((p) => H.renderCard(p))
                        .join("")}
                </div>
            </section>`
        : "";

    const backHtml = includeBack
        ? `<a href="shop.html?category=${encodeURIComponent(product.category)}" class="back-link">&larr; Back to ${H.escapeHtml(product.categoryLabel)}</a>`
        : "";

    return `
        ${backHtml}
        <div class="detail-layout">
            <div class="detail-media">
                ${H.renderMedia(product, "detail-img")}
            </div>

            <div class="detail-info">
                <span class="detail-cat">${H.escapeHtml(product.categoryLabel)}</span>
                <${includeBack ? "h1" : "h2"}>${H.escapeHtml(product.name)}</${includeBack ? "h1" : "h2"}>
                <div class="product-meta detail-meta">
                    <span class="stars" aria-label="${product.rating} out of 5 stars">${stars}</span>
                    <span class="rating-num">${product.rating.toFixed(1)} (${product.reviewCount} reviews)</span>
                    <span class="meta-dot" aria-hidden="true">&middot;</span>
                    <span class="bought-count">${product.bought} bought</span>
                </div>

                <div class="detail-price-row">
                    <span class="detail-price"><del class="old-price">$${product.oldPrice.toFixed(2)}</del> $${product.price.toFixed(2)}</span>
                    ${savings > 0 ? `<span class="save-badge">Save $${savings.toFixed(0)}</span>` : ""}
                </div>

                <p class="detail-desc">${H.escapeHtml(product.description)}</p>

                <ul class="detail-highlights">${highlightsHtml}</ul>

                <div class="detail-actions">
                    <div class="qty-control" aria-label="Quantity">
                        <button type="button" class="qty-minus" aria-label="Decrease quantity">&minus;</button>
                        <span class="detail-qty-value">1</span>
                        <button type="button" class="qty-plus" aria-label="Increase quantity">+</button>
                    </div>
                    <button type="button" class="cta-btn add-to-cart detail-add-btn" data-id="${product.id}">Add to Cart</button>
                </div>
            </div>
        </div>

        <section class="reviews-section">
            <h2>Customer Reviews</h2>
            <div class="reviews-grid">${reviewsHtml}</div>
        </section>

        ${relatedHtml}
    `;
};

const bindQtyControls = (scope) => {
    const qtyEl = scope.querySelector(".detail-qty-value");
    if (!qtyEl) return;
    let qty = 1;
    scope.querySelector(".qty-minus")?.addEventListener("click", () => {
        qty = Math.max(1, qty - 1);
        qtyEl.textContent = String(qty);
    });
    scope.querySelector(".qty-plus")?.addEventListener("click", () => {
        qty = Math.min(20, qty + 1);
        qtyEl.textContent = String(qty);
    });
};

// In-page GPU-accelerated expanding product modal (zero page reload, zero flash!)
let activeModal = null;
let lastSourceCard = null;
let modalCloseTimer = null;

const getFlipTransform = (card, sheet) => {
    const src = card.getBoundingClientRect();
    const dst = sheet.getBoundingClientRect();
    const dx = src.left - dst.left + (src.width - dst.width) / 2;
    const dy = src.top - dst.top + (src.height - dst.height) / 2;
    const sx = Math.max(0.15, Math.min(1, src.width / dst.width));
    const sy = Math.max(0.15, Math.min(1, src.height / dst.height));
    return `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
};

const closeProductModal = ({ fromPopState = false } = {}) => {
    if (!activeModal) return;
    const modal = activeModal;
    const sheet = modal.querySelector(".product-modal-sheet");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    activeModal = null;

    clearTimeout(modalCloseTimer);
    if (!fromPopState && new URLSearchParams(window.location.search).has("item")) {
        history.back();
    }

    const finish = () => {
        modal.remove();
        document.body.classList.remove("modal-open");
        if (lastSourceCard && document.body.contains(lastSourceCard)) {
            lastSourceCard.focus({ preventScroll: true });
        }
        lastSourceCard = null;
    };

    if (reduced) {
        finish();
        return;
    }

    if (lastSourceCard && document.body.contains(lastSourceCard)) {
        sheet.style.transform = getFlipTransform(lastSourceCard, sheet);
    } else {
        sheet.style.transform = "scale(0.94)";
    }
    sheet.style.opacity = "0";
    modal.classList.remove("is-open");
    modalCloseTimer = setTimeout(finish, 280);
};

const openProductModal = (productId, sourceCard = null, { pushHistory = true } = {}) => {
    const product = PRODUCTS.find((p) => p.id === String(productId));
    if (!product || !H) return;

    // Close any open modal instantly before opening a new one
    if (activeModal) {
        activeModal.remove();
        activeModal = null;
    }
    clearTimeout(modalCloseTimer);

    lastSourceCard = sourceCard;
    const modal = document.createElement("div");
    modal.className = "product-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", product.name);
    modal.innerHTML = `
        <div class="product-modal-backdrop" data-close-modal="true"></div>
        <div class="product-modal-sheet">
            <button type="button" class="product-modal-close" data-close-modal="true" aria-label="Close">&times;</button>
            <div class="product-modal-body">
                ${renderProductContent(product, { includeBack: false, includeRelated: false })}
                <div class="modal-fullpage-link">
                    <a href="product.html?id=${encodeURIComponent(product.id)}">Open standalone page &nearr;</a>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    document.body.classList.add("modal-open");
    bindQtyControls(modal);
    activeModal = modal;

    const sheet = modal.querySelector(".product-modal-sheet");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!reduced && sourceCard) {
        sheet.style.transition = "none";
        sheet.style.transform = getFlipTransform(sourceCard, sheet);
        sheet.style.opacity = "0.55";
        void sheet.offsetWidth; // flush layout for FLIP animation
        sheet.style.transition = "";
    }

    requestAnimationFrame(() => {
        modal.classList.add("is-open");
        sheet.style.transform = "translate(0, 0) scale(1)";
        sheet.style.opacity = "1";
        modal.querySelector(".product-modal-close")?.focus({ preventScroll: true });
    });

    if (pushHistory) {
        const url = new URL(window.location.href);
        url.searchParams.set("item", product.id);
        history.pushState({ productModal: product.id }, "", url);
    }
};

window.addEventListener("popstate", () => {
    const itemId = new URLSearchParams(window.location.search).get("item");
    if (!itemId && activeModal) {
        closeProductModal({ fromPopState: true });
    } else if (itemId && !activeModal) {
        openProductModal(itemId, null, { pushHistory: false });
    }
});

// Global click handler for Add to Cart, modal close, and clickable product cards
document.addEventListener("click", (event) => {
    const closeTarget = event.target.closest("[data-close-modal]");
    if (closeTarget) {
        closeProductModal();
        return;
    }

    const addBtn = event.target.closest(".add-to-cart");
    if (addBtn) {
        event.stopPropagation();
        event.preventDefault();
        const id = addBtn.dataset.id;
        const container = addBtn.closest(".detail-info");
        const qtyEl = container ? container.querySelector(".detail-qty-value") : null;
        const qty = addBtn.classList.contains("detail-add-btn") && qtyEl
            ? Math.max(1, parseInt(qtyEl.textContent, 10) || 1)
            : 1;
        addToCart(id, qty);

        const orig = addBtn.dataset.origLabel || addBtn.textContent;
        addBtn.dataset.origLabel = orig;
        addBtn.textContent = "Added ✓";
        addBtn.classList.add("is-added");
        clearTimeout(addBtn._resetTimer);
        addBtn._resetTimer = setTimeout(() => {
            addBtn.textContent = orig;
            addBtn.classList.remove("is-added");
        }, 1100);
        return;
    }

    const card = event.target.closest(".product-card--clickable");
    if (card && card.dataset.productId) {
        if (window._ppCarouselDragged) return;
        openProductModal(card.dataset.productId, card);
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && activeModal) {
        closeProductModal();
        return;
    }
    if (event.key !== "Enter") return;
    const card = event.target.closest(".product-card--clickable");
    if (card && card.dataset.productId) {
        if (window._ppCarouselDragged) return;
        openProductModal(card.dataset.productId, card);
    }
});

// Open item modal directly if URL already has ?item=...
const initialItem = new URLSearchParams(window.location.search).get("item");
if (initialItem && !document.querySelector("#product-detail")) {
    openProductModal(initialItem, null, { pushHistory: false });
}

// --- Auth indicator (localStorage mock user) ---
const readUser = () => {
    try {
        return JSON.parse(localStorage.getItem(USER_KEY) || "null");
    } catch {
        return null;
    }
};

const updateLoginBadge = () => {
    const user = readUser();
    document.querySelectorAll("#login-btn").forEach((btn) => {
        btn.classList.toggle("is-logged-in", Boolean(user));
        btn.setAttribute("aria-label", user ? `Account (${user.name})` : "Login");
    });
};

updateLoginBadge();

// --- Home Featured infinite carousel (touch-scrollable + smooth auto-loop) ---
const featuredTrack = document.querySelector("#featured-track");
const carouselViewport = document.querySelector(".carousel-viewport");
if (featuredTrack && carouselViewport && H) {
    const featured = PRODUCTS.filter((p) => p.featured);
    const groupMarkup = featured.map((p) => H.renderCard(p)).join("");
    // Duplicate set seamlessly for infinite horizontal loop
    featuredTrack.innerHTML = `
        <div class="carousel-group">${groupMarkup}</div>
        <div class="carousel-group" aria-hidden="true">${groupMarkup}</div>
    `;
    featuredTrack.querySelectorAll('.carousel-group[aria-hidden="true"] .product-card').forEach((card) => {
        card.setAttribute("tabindex", "-1");
    });

    const firstGroup = featuredTrack.querySelector(".carousel-group");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let isHovered = false;
    let isTouching = false;
    let resumeTimer = null;
    let floatScroll = 0;
    let lastTime = 0;
    let dragStartX = 0;
    window._ppCarouselDragged = false;

    const getHalfWidth = () => (firstGroup ? firstGroup.getBoundingClientRect().width : 0);

    const wrapScroll = () => {
        const half = getHalfWidth();
        if (half <= 0) return;
        if (carouselViewport.scrollLeft >= half) {
            carouselViewport.scrollLeft -= half;
            floatScroll = carouselViewport.scrollLeft;
        } else if (carouselViewport.scrollLeft < 0) {
            carouselViewport.scrollLeft += half;
            floatScroll = carouselViewport.scrollLeft;
        }
    };

    const tick = (now) => {
        if (!lastTime) lastTime = now;
        const dt = Math.min(64, now - lastTime) / 1000;
        lastTime = now;

        const half = getHalfWidth();
        if (!reduced && !isHovered && !isTouching && !activeModal && half > 0) {
            const speed = window.innerWidth <= 600 ? 32 : 38; // px per second
            floatScroll += speed * dt;
            if (floatScroll >= half) floatScroll -= half;
            carouselViewport.scrollLeft = floatScroll;
        } else {
            floatScroll = carouselViewport.scrollLeft;
        }

        requestAnimationFrame(tick);
    };

    // Keep desktop mouse hover pause without freezing touch devices
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        carouselViewport.addEventListener("mouseenter", () => { isHovered = true; });
        carouselViewport.addEventListener("mouseleave", () => { isHovered = false; });
    }

    // Native touch swipe support with smooth auto-resume + swipe-vs-tap guard
    carouselViewport.addEventListener("touchstart", (event) => {
        isTouching = true;
        clearTimeout(resumeTimer);
        window._ppCarouselDragged = false;
        dragStartX = event.touches[0].clientX;
    }, { passive: true });

    carouselViewport.addEventListener("touchmove", (event) => {
        if (Math.abs(event.touches[0].clientX - dragStartX) > 8) {
            window._ppCarouselDragged = true;
        }
        wrapScroll();
    }, { passive: true });

    const endTouch = () => {
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(() => {
            wrapScroll();
            floatScroll = carouselViewport.scrollLeft;
            isTouching = false;
            window._ppCarouselDragged = false;
        }, 1200);
    };

    carouselViewport.addEventListener("touchend", endTouch, { passive: true });
    carouselViewport.addEventListener("touchcancel", endTouch, { passive: true });

    // Also allow wrap-around during trackpad/wheel horizontal scroll
    carouselViewport.addEventListener("scroll", () => {
        if (isTouching || isHovered) wrapScroll();
    }, { passive: true });

    requestAnimationFrame(tick);
}

// --- Shop page rendering + tile & live search filtering ---
const shopGrid = document.querySelector("#shop-product-grid");
const categoryTiles = document.querySelectorAll(".category-tile[data-category-link]");
const emptyMsg = document.querySelector(".empty-msg");
const searchInput = document.querySelector("#shop-search");
const searchClear = document.querySelector("#search-clear");
const searchResults = document.querySelector("#search-results");
const searchWrap = document.querySelector(".search-wrap");

const normalizeText = (str) =>
    String(str || "")
        .toLowerCase()
        .replace(/[-_&/]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

const productMatchesQuery = (product, query) => {
    if (!query) return true;
    const tokens = normalizeText(query).split(" ").filter(Boolean);
    const haystack = normalizeText(
        `${product.name} ${product.shortDesc} ${product.description} ${product.categoryLabel} ${(product.highlights || []).join(" ")}`
    );
    return tokens.every((tok) => haystack.includes(tok));
};

if (shopGrid && H) {
    shopGrid.innerHTML = PRODUCTS.map((p) => H.renderCard(p)).join("");
    const shopCards = shopGrid.querySelectorAll(".product-card");
    let activeCategory = new URLSearchParams(window.location.search).get("category") || "all";
    let searchQuery = (new URLSearchParams(window.location.search).get("q") || "").trim();

    if (searchInput && searchQuery) {
        searchInput.value = searchQuery;
    }

    const hideDropdown = () => {
        if (searchResults) searchResults.hidden = true;
    };

    const renderDropdown = (matches) => {
        if (!searchResults) return;
        if (!searchQuery) {
            searchResults.hidden = true;
            searchResults.innerHTML = "";
            return;
        }

        if (matches.length === 0) {
            searchResults.innerHTML = `<p class="search-empty">No items match "${H.escapeHtml(searchQuery)}"</p>`;
            searchResults.hidden = false;
            return;
        }

        searchResults.innerHTML = matches
            .slice(0, 6)
            .map(
                (p) => `
                <button type="button" class="search-result-item" data-open-id="${p.id}">
                    ${p.image ? `<img src="${p.image}" alt="" />` : ""}
                    <span class="search-result-text">
                        <strong>${H.escapeHtml(p.name)}</strong>
                        <span class="search-result-meta">${H.escapeHtml(p.categoryLabel)} &middot; $${p.price.toFixed(2)}</span>
                    </span>
                </button>
            `
            )
            .join("");
        searchResults.hidden = false;

        searchResults.querySelectorAll(".search-result-item").forEach((btn) => {
            btn.addEventListener("click", () => {
                hideDropdown();
                const id = btn.dataset.openId;
                const matchingCard = shopGrid.querySelector(`.product-card[data-product-id="${id}"]`);
                openProductModal(id, matchingCard);
            });
        });
    };

    const applyFilter = ({ showDropdown = false } = {}) => {
        categoryTiles.forEach((tile) => {
            tile.classList.toggle("active", tile.dataset.categoryLink === activeCategory);
        });

        if (searchClear) {
            searchClear.hidden = searchQuery.length === 0;
        }

        const matchedProducts = [];
        shopCards.forEach((card) => {
            const product = PRODUCTS.find((p) => p.id === card.dataset.productId);
            const matchesCategory = activeCategory === "all" || card.dataset.category === activeCategory;
            const matchesSearch = product ? productMatchesQuery(product, searchQuery) : true;
            const shouldShow = matchesCategory && matchesSearch;
            card.style.display = shouldShow ? "" : "none";
            if (shouldShow && product) matchedProducts.push(product);
        });

        if (emptyMsg) {
            emptyMsg.hidden = matchedProducts.length > 0;
            if (matchedProducts.length === 0) {
                emptyMsg.textContent = searchQuery
                    ? `No items match "${searchQuery}" — try another search or tap All.`
                    : "Coming soon — check back shortly!";
            }
        }

        if (showDropdown) {
            renderDropdown(matchedProducts);
        }
    };

    categoryTiles.forEach((tile) => {
        const href = tile.getAttribute("href") || "";
        if (!href.startsWith("#")) return;
        tile.addEventListener("click", (event) => {
            event.preventDefault();
            activeCategory = tile.dataset.categoryLink;
            hideDropdown();
            applyFilter();
            const target = document.querySelector("#products");
            if (target) target.scrollIntoView({ behavior: "smooth" });
        });
    });

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            searchQuery = searchInput.value.trim();
            // Always search across ALL categories when typing so active tile never hides matches
            if (searchQuery) activeCategory = "all";
            applyFilter({ showDropdown: true });
        });

        searchInput.addEventListener("focus", () => {
            if (searchQuery) applyFilter({ showDropdown: true });
        });

        searchInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                searchQuery = searchInput.value.trim();
                if (searchQuery) activeCategory = "all";
                hideDropdown();
                applyFilter();
                const target = document.querySelector("#products");
                if (target) target.scrollIntoView({ behavior: "smooth" });
            } else if (event.key === "Escape") {
                hideDropdown();
            }
        });
    }

    if (searchClear && searchInput) {
        searchClear.addEventListener("click", () => {
            searchInput.value = "";
            searchQuery = "";
            hideDropdown();
            applyFilter();
            searchInput.focus();
        });
    }

    document.addEventListener("click", (event) => {
        if (searchWrap && !searchWrap.contains(event.target)) {
            hideDropdown();
        }
    });

    applyFilter();
}

// --- Standalone Product Detail page (product.html?id=...) ---
const detailContainer = document.querySelector("#product-detail");
if (detailContainer && H) {
    const productId = new URLSearchParams(window.location.search).get("id");
    const product = PRODUCTS.find((p) => p.id === productId) || PRODUCTS[0];

    if (product) {
        document.title = `${product.name} — THE PAPER PALETTE`;
        detailContainer.innerHTML = renderProductContent(product, { includeBack: true, includeRelated: true });
        bindQtyControls(detailContainer);
    }
}

// --- Cart page ---
const cartRoot = document.querySelector("#cart-root");
if (cartRoot && H) {
    let checkoutDone = false;

    const renderCartPage = () => {
        const items = readCart().filter((item) => PRODUCTS.some((p) => p.id === item.id));

        if (checkoutDone) {
            cartRoot.innerHTML = `
                <div class="cart-empty">
                    <h2>Order placed!</h2>
                    <p>This is a mock storefront — no real payment was charged. Thank you for exploring The Paper Palette!</p>
                    <a href="shop.html" class="cta-btn">Continue Shopping</a>
                </div>
            `;
            return;
        }

        if (items.length === 0) {
            cartRoot.innerHTML = `
                <div class="cart-empty">
                    <h2>Your cart is empty</h2>
                    <p>Looks like you haven't picked any paper goods yet.</p>
                    <a href="shop.html" class="cta-btn">Browse the Shop</a>
                </div>
            `;
            return;
        }

        let subtotal = 0;
        const rowsHtml = items
            .map((entry) => {
                const p = PRODUCTS.find((prod) => prod.id === entry.id);
                const lineTotal = p.price * entry.qty;
                subtotal += lineTotal;
                return `
                    <article class="cart-item" data-id="${p.id}">
                        <a href="product.html?id=${encodeURIComponent(p.id)}" class="cart-item-media">
                            ${H.renderMedia(p, "cart-thumb")}
                        </a>
                        <div class="cart-item-info">
                            <a href="product.html?id=${encodeURIComponent(p.id)}"><h3>${H.escapeHtml(p.name)}</h3></a>
                            <p class="cart-unit"><del class="old-price">$${p.oldPrice.toFixed(2)}</del> $${p.price.toFixed(2)} each</p>
                            <div class="cart-item-controls">
                                <div class="qty-control qty-control--sm">
                                    <button type="button" class="cart-dec" data-id="${p.id}" aria-label="Decrease quantity">&minus;</button>
                                    <span>${entry.qty}</span>
                                    <button type="button" class="cart-inc" data-id="${p.id}" aria-label="Increase quantity">+</button>
                                </div>
                                <button type="button" class="cart-remove" data-id="${p.id}">Remove</button>
                            </div>
                        </div>
                        <div class="cart-item-total">$${lineTotal.toFixed(2)}</div>
                    </article>
                `;
            })
            .join("");

        const shipping = subtotal >= 35 ? 0 : 4.99;
        const total = subtotal + shipping;

        cartRoot.innerHTML = `
            <div class="cart-layout">
                <div class="cart-list">${rowsHtml}</div>
                <aside class="cart-summary">
                    <h2>Order Summary</h2>
                    <div class="summary-row"><span>Subtotal</span><span>$${subtotal.toFixed(2)}</span></div>
                    <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? "Free" : `$${shipping.toFixed(2)}`}</span></div>
                    ${shipping > 0 ? `<p class="free-ship-note">Add $${(35 - subtotal).toFixed(2)} more for free shipping.</p>` : `<p class="free-ship-note">You unlocked free shipping!</p>`}
                    <div class="summary-row summary-total"><span>Total</span><span>$${total.toFixed(2)}</span></div>
                    <button type="button" id="checkout-btn" class="cta-btn summary-cta">Checkout (Demo)</button>
                    <button type="button" id="clear-cart-btn" class="cart-clear-btn">Clear Cart</button>
                    <p class="mock-note">Mock checkout — no real payment or order is processed.</p>
                </aside>
            </div>
        `;

        cartRoot.querySelectorAll(".cart-inc").forEach((btn) => {
            btn.addEventListener("click", () => {
                const cart = readCart();
                const it = cart.find((x) => x.id === btn.dataset.id);
                if (it) it.qty += 1;
                writeCart(cart);
                renderCartPage();
            });
        });

        cartRoot.querySelectorAll(".cart-dec").forEach((btn) => {
            btn.addEventListener("click", () => {
                let cart = readCart();
                const it = cart.find((x) => x.id === btn.dataset.id);
                if (it) {
                    it.qty -= 1;
                    if (it.qty <= 0) cart = cart.filter((x) => x.id !== btn.dataset.id);
                }
                writeCart(cart);
                renderCartPage();
            });
        });

        cartRoot.querySelectorAll(".cart-remove").forEach((btn) => {
            btn.addEventListener("click", () => {
                const cart = readCart().filter((x) => x.id !== btn.dataset.id);
                writeCart(cart);
                renderCartPage();
            });
        });

        cartRoot.querySelector("#clear-cart-btn")?.addEventListener("click", () => {
            writeCart([]);
            renderCartPage();
        });

        cartRoot.querySelector("#checkout-btn")?.addEventListener("click", () => {
            checkoutDone = true;
            writeCart([]);
            renderCartPage();
        });
    };

    renderCartPage();
}

// --- Mock Login / Register page ---
const authRoot = document.querySelector("#auth-root");
if (authRoot) {
    let mode = "login";

    const renderAuth = () => {
        const user = readUser();
        if (user) {
            authRoot.innerHTML = `
                <div class="auth-card">
                    <h2>Welcome back, ${H ? H.escapeHtml(user.name) : user.name}!</h2>
                    <p>You're signed in as <strong>${H ? H.escapeHtml(user.email) : user.email}</strong> (mock account stored only in your browser).</p>
                    <div class="auth-actions">
                        <a href="shop.html" class="cta-btn">Go to Shop</a>
                        <a href="cart.html" class="auth-secondary-btn">View Cart</a>
                    </div>
                    <button type="button" id="logout-btn" class="cart-clear-btn">Sign Out</button>
                </div>
            `;
            authRoot.querySelector("#logout-btn")?.addEventListener("click", () => {
                localStorage.removeItem(USER_KEY);
                updateLoginBadge();
                renderAuth();
            });
            return;
        }

        authRoot.innerHTML = `
            <div class="auth-card">
                <div class="auth-tabs" role="tablist">
                    <button type="button" class="auth-tab ${mode === "login" ? "active" : ""}" data-mode="login">Sign In</button>
                    <button type="button" class="auth-tab ${mode === "register" ? "active" : ""}" data-mode="register">Create Account</button>
                </div>

                <form id="auth-form" class="contact-form">
                    ${
                        mode === "register"
                            ? `<div class="form-row">
                                <label for="auth-name">Full Name</label>
                                <input id="auth-name" type="text" placeholder="Your name" required />
                            </div>`
                            : ""
                    }
                    <div class="form-row">
                        <label for="auth-email">Email</label>
                        <input id="auth-email" type="email" placeholder="you@example.com" required />
                    </div>
                    <div class="form-row">
                        <label for="auth-password">Password</label>
                        <input id="auth-password" type="password" placeholder="Enter any password (mock)" minlength="4" required />
                    </div>
                    <button type="submit" class="cta-btn">${mode === "login" ? "Sign In" : "Create Account"}</button>
                </form>
                <p class="mock-note">Demo authentication only — nothing leaves your browser.</p>
            </div>
        `;

        authRoot.querySelectorAll(".auth-tab").forEach((tab) => {
            tab.addEventListener("click", () => {
                mode = tab.dataset.mode;
                renderAuth();
            });
        });

        authRoot.querySelector("#auth-form")?.addEventListener("submit", (event) => {
            event.preventDefault();
            const email = authRoot.querySelector("#auth-email").value.trim();
            const nameInput = authRoot.querySelector("#auth-name");
            const fallbackName = email.split("@")[0] || "Friend";
            const name = nameInput ? nameInput.value.trim() || fallbackName : fallbackName;

            localStorage.setItem(USER_KEY, JSON.stringify({ name, email }));
            updateLoginBadge();
            renderAuth();
        });
    };

    renderAuth();
}

// --- Smooth round brush-trail spotlight mask on the hero h1 (one single SVG <path> per stroke) ---
const heroHeadline = document.querySelector(".hero-headline");
const heroTitle = document.querySelector("#hero .hero-title");
const drawMask = document.querySelector("#hero-draw-mask");
const drawStrokes = document.querySelector("#hero-draw-strokes");
const brushTip = document.querySelector("#hero-brush-tip");
const SVG_NS = "http://www.w3.org/2000/svg";

// Enable brush-trail on BOTH mouse hover and mobile touch dragging
if (heroHeadline && heroTitle && drawMask && drawStrokes && brushTip) {
    heroHeadline.classList.add("has-spotlight");

    let activePath = null;
    let activeD = "";
    let lastPoint = null;
    let idleTimer = null;
    const getRadius = () => Math.min(33, Math.max(25, window.innerWidth * 0.02 + 7));

    const syncMaskSize = () => {
        const rect = heroHeadline.getBoundingClientRect();
        drawMask.setAttribute("width", String(Math.ceil(rect.width)));
        drawMask.setAttribute("height", String(Math.ceil(rect.height)));
    };

    const fadePath = (path) => {
        if (!path) return;
        const anim = path.animate(
            [
                { opacity: 1, offset: 0 },
                { opacity: 1, offset: 0.72 },
                { opacity: 0, offset: 1 }
            ],
            { duration: 2400, easing: "ease-out", fill: "forwards" }
        );
        anim.onfinish = () => path.remove();
    };

    const finishActivePath = () => {
        clearTimeout(idleTimer);
        idleTimer = null;
        if (!activePath) return;
        const pathToFade = activePath;
        activePath = null;
        activeD = "";
        lastPoint = null;
        fadePath(pathToFade);
    };

    const startPath = (x, y, diameter) => {
        activePath = document.createElementNS(SVG_NS, "path");
        activePath.setAttribute("fill", "none");
        activePath.setAttribute("stroke", "white");
        activePath.setAttribute("stroke-linecap", "round");
        activePath.setAttribute("stroke-linejoin", "round");
        activePath.setAttribute("stroke-width", String(diameter));
        activeD = `M ${x} ${y} L ${x} ${y}`;
        activePath.setAttribute("d", activeD);
        drawStrokes.appendChild(activePath);
    };

    const moveBrush = (event) => {
        const rect = heroHeadline.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const radius = getRadius();

        brushTip.setAttribute("cx", x);
        brushTip.setAttribute("cy", y);
        brushTip.setAttribute("r", radius);
        brushTip.style.r = `${radius}px`;

        if (!activePath) {
            startPath(x, y, radius * 2);
            lastPoint = { x, y };
        } else {
            const dist = Math.hypot(x - lastPoint.x, y - lastPoint.y);
            if (dist >= 1.5) {
                activeD += ` L ${x} ${y}`;
                activePath.setAttribute("d", activeD);
                lastPoint = { x, y };
            }
        }

        clearTimeout(idleTimer);
        idleTimer = setTimeout(finishActivePath, 1000);
    };

    let isScrolling = false;
    let scrollTimer = null;

    const fadeOutAllStrokes = () => {
        drawStrokes.querySelectorAll("path").forEach((path) => {
            if (path.dataset.clearing) return;
            path.dataset.clearing = "true";
            const currentOpacity = getComputedStyle(path).opacity;
            path.getAnimations().forEach((a) => a.cancel());
            const anim = path.animate(
                [{ opacity: currentOpacity }, { opacity: 0 }],
                { duration: 280, easing: "ease-out", fill: "forwards" }
            );
            anim.onfinish = () => path.remove();
        });
    };

    const resetBrushOnScroll = () => {
        if (!isScrolling) {
            isScrolling = true;
            clearTimeout(idleTimer);
            idleTimer = null;
            activePath = null;
            activeD = "";
            lastPoint = null;
            fadeOutAllStrokes();
            brushTip.setAttribute("r", "0");
            brushTip.style.r = "0px";
        }

        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
            isScrolling = false;
        }, 180);
    };

    syncMaskSize();
    window.addEventListener("resize", syncMaskSize);
    window.addEventListener("scroll", resetBrushOnScroll, { passive: true });

    let isTouchingHero = false;

    heroTitle.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "mouse" || isScrolling) return;
        syncMaskSize();
        finishActivePath();
        moveBrush(event);
    });

    heroTitle.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "mouse") return;
        isTouchingHero = true;
        isScrolling = false;
        syncMaskSize();
        finishActivePath();
        moveBrush(event);
    });

    heroTitle.addEventListener("pointermove", (event) => {
        if (event.pointerType === "mouse") {
            if (isScrolling) return;
            moveBrush(event);
        } else if (isTouchingHero) {
            moveBrush(event);
        }
    });

    const endHeroPointer = (event) => {
        if (event.pointerType !== "mouse") isTouchingHero = false;
        finishActivePath();
        brushTip.setAttribute("r", "0");
        brushTip.style.r = "0px";
    };

    heroTitle.addEventListener("pointerup", endHeroPointer);
    heroTitle.addEventListener("pointercancel", endHeroPointer);
    heroTitle.addEventListener("pointerleave", (event) => {
        if (event.pointerType === "mouse") endHeroPointer(event);
    });
}

// --- Transparent navbar on home top, solid cream + slide-out drawer when scrolled or on subpages ---
const header = document.querySelector("header");
const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector("#nav-links");

if (header) {
    const isSubpage = header.classList.contains("subpage-header");

    const closeMenu = () => {
        header.classList.remove("menu-open");
        if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
    };

    if (isSubpage) {
        header.classList.add("drawer-ready");
    } else {
        let wasTop = null;

        const updateHeader = () => {
            const isTop = window.scrollY <= 10;
            if (isTop === wasTop) return;
            wasTop = isTop;

            header.classList.remove("drawer-ready");
            header.classList.toggle("is-top", isTop);
            if (isTop) closeMenu();

            void header.offsetWidth;
            if (!isTop) header.classList.add("drawer-ready");
        };

        updateHeader();
        window.addEventListener("scroll", updateHeader, { passive: true });
    }

    if (menuToggle && navLinks) {
        menuToggle.addEventListener("click", () => {
            const isOpen = header.classList.toggle("menu-open");
            menuToggle.setAttribute("aria-expanded", String(isOpen));
        });

        navLinks.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", closeMenu);
        });

        document.addEventListener("click", (event) => {
            if (!header.contains(event.target)) closeMenu();
        });
    }
}

// --- Mock contact form confirmation ---
const contactForm = document.querySelector("#contact-form");
const formStatus = document.querySelector("#form-status");

if (contactForm && formStatus) {
    contactForm.addEventListener("submit", (event) => {
        event.preventDefault();
        formStatus.textContent = "Note received! This is a mock storefront, so no message was actually sent — thanks for trying it out.";
        formStatus.hidden = false;
        contactForm.reset();
    });
}
