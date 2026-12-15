document.addEventListener('DOMContentLoaded', () => {
    // Select all elements that need to animate
    const animatedItems = document.querySelectorAll('.animate-item');

    // Loop through each item
    animatedItems.forEach((item, index) => {
        // 1. We use setTimeout to create a delay for each item sequentially.
        // 2. We multiply the index by 600ms. So item 1 waits 600ms, item 2 waits 1200ms, etc.
        // 3. If you have 10 items, the last one will appear after 6 seconds (10 * 600ms = 6000ms).
        
        setTimeout(() => {
            item.classList.add('visible');
        }, index * 600); // 600ms delay between each item
    });
});

// Back to top button functionality
function scrollToTop() {
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}