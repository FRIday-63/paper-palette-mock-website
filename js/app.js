//grab elements from html
const filterButtons = document.querySelectorAll(".filter-btn");
const productCards = document.querySelectorAll(".product-card");


//clicks response

filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const selectedFilter = button.dataset.filter;
        
        //active highlights
        filterButtons.forEach((btn) => btn.classList.remove("active"));
        button.classList.add("active");

        //Show related cards
        productCards.forEach((card) => {
            const cardCategory = card.dataset.category;
            const shouldShow = selectedFilter === "all" || cardCategory === selectedFilter;

            card.style.display = shouldShow ? "" : "none";
        });
    });
});

// Spotlight circle mask on the hero h1 (charcoal circle + lavender letters inside it)
const heroHeadline = document.querySelector(".hero-headline");
const heroTitle = document.querySelector("#hero .hero-title");

if (heroHeadline && heroTitle) {
    heroHeadline.classList.add("has-spotlight");

    const moveSpotlight = (event) => {
        const rect = heroHeadline.getBoundingClientRect();
        heroHeadline.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
        heroHeadline.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
    };

    heroTitle.addEventListener("mouseenter", (event) => {
        moveSpotlight(event);
        heroHeadline.classList.add("is-active");
    });

    heroTitle.addEventListener("mousemove", moveSpotlight);

    heroTitle.addEventListener("mouseleave", () => {
        heroHeadline.classList.remove("is-active");
    });
}

// Transparent navbar at the very top of the page, solid cream + menu icon once scrolled down
const header = document.querySelector("header");
const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector("#nav-links");

if (header) {
    const closeMenu = () => {
        header.classList.remove("menu-open");
        if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
    };

    let wasTop = null;

    const updateHeader = () => {
        const isTop = window.scrollY <= 10;
        if (isTop === wasTop) return;
        wasTop = isTop;

        header.classList.remove("drawer-ready");
        header.classList.toggle("is-top", isTop);
        if (isTop) closeMenu();

        // Flush layout so toggling top/scrolled never flashes the cream drawer
        void header.offsetWidth;
        if (!isTop) header.classList.add("drawer-ready");
    };

    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });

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