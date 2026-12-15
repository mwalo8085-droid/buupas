// Wait for the DOM to fully load
document.addEventListener('DOMContentLoaded', function() {
    
    // Select all accordion headers
    const accordionHeaders = document.querySelectorAll('.accordion-header');

    accordionHeaders.forEach(header => {
        header.addEventListener('click', function() {
            // Get the parent accordion item
            const currentItem = this.parentElement;
            
            // Check if the current item is already active
            const isActive = currentItem.classList.contains('active');

            // Optional: Close all other items in the same column first
            const parentAccordion = currentItem.parentElement;
            const allItemsInThisColumn = parentAccordion.querySelectorAll('.accordion-item');
            
            allItemsInThisColumn.forEach(item => {
                item.classList.remove('active');
                // Change icon back to plus
                item.querySelector('.icon').classList.remove('fa-minus-circle');
                item.querySelector('.icon').classList.add('fa-plus-circle');
            });

            // If it wasn't active, open it now
            if (!isActive) {
                currentItem.classList.add('active');
                // Change icon to minus
                currentItem.querySelector('.icon').classList.remove('fa-plus-circle');
                currentItem.querySelector('.icon').classList.add('fa-minus-circle');
            }
        });
    });
});

// Back to top button function (same as other pages)
function scrollToTop() {
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}