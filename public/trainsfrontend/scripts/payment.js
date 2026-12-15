// Trigger the slow image load
document.addEventListener('DOMContentLoaded', () => {
    const heroBg = document.getElementById('slow-load-bg');
    
    // Guard: only run if the slow-load background element exists on this page
    if (!heroBg) return;

    // Slight delay (100ms) before applying the 'loaded' class.
    // The CSS transition will fade the image in over 3 seconds.
    setTimeout(() => {
        heroBg.classList.add('loaded');
    }, 100);
});

// Back to top button functionality
function scrollToTop() {
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}