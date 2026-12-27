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