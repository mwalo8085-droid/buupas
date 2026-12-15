/* ==========================================================================
   Madaraka Express - API Client
   Connects frontend pages to the backend server
   ========================================================================== */

const API_BASE = 'http://localhost:3000/api';

(async () => {
  'use strict';

  // ── Fetch Helper ──────────────────────────────────────────────────────────
  async function apiRequest(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `API error: ${res.status}`);
    }
    return res.json();
  }

  // ── Station Dropdowns (premium-booking.html) ─────────────────────────────
  const fromInput = document.querySelector('input[placeholder="Origin station"]');
  const toInput = document.querySelector('input[placeholder="Destination station"]');

  if (fromInput && toInput) {
    try {
      const stations = await apiRequest('/stations');

      // Populate dropdowns
      function populateDropdown(inputElement, stations) {
        const combobox = inputElement.closest('[role="combobox"]');
        const dropdown = combobox ? combobox.parentElement.querySelector('div[style*="top: 100%"]') : null;
        const ul = dropdown ? dropdown.querySelector('ul[role="listbox"]') : null;
        if (!ul) return;

        ul.innerHTML = '';
        stations.forEach((station, index) => {
          const li = document.createElement('li');
          li.setAttribute('role', 'option');
          li.setAttribute('aria-selected', 'false');
          li.innerHTML = `
            <button type="button" class="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800" data-station="${station.code}">
              <span class="shrink-0 transition-colors text-gray-300 dark:text-gray-600">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="4" y="3" width="16" height="16" rx="2"></rect>
                  <path d="M4 11h16"></path>
                  <path d="M12 3v8"></path>
                  <path d="M8 19l-2 3"></path>
                  <path d="M18 22l-2-3"></path>
                </svg>
              </span>
              <span class="flex-1 text-sm font-medium text-gray-700 dark:text-gray-300"><span>${station.name}</span></span>
            </button>
          `;
          ul.appendChild(li);
        });
      }

      populateDropdown(fromInput, stations);
      populateDropdown(toInput, stations);

      // Wire up station selection to save to backend state
      function setupStationSelection(inputElement, stateKey) {
        const combobox = inputElement.closest('[role="combobox"]');
        const dropdown = combobox ? combobox.parentElement.querySelector('div[style*="top: 100%"]') : null;
        const options = dropdown ? dropdown.querySelectorAll('[role="option"]') : [];

        combobox.addEventListener('click', (e) => {
          e.stopPropagation();
          const isOpen = dropdown.style.opacity === '1';
          dropdown.style.opacity = isOpen ? '0' : '1';
          dropdown.style.transform = isOpen ? 'scaleY(95%) translateY(-10px)' : 'scaleY(1) translateY(0)';
          dropdown.style.pointerEvents = isOpen ? 'none' : 'auto';
          combobox.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
        });

        options.forEach(opt => {
          opt.addEventListener('click', (e) => {
            e.stopPropagation();
            const btn = opt.querySelector('button');
            const code = btn ? btn.dataset.station : null;
            const nameSpan = opt.querySelector('span.flex-1 > span');
            const name = nameSpan ? nameSpan.textContent : '';
            if (code && name) {
              const station = stations.find(s => s.code === code);
              inputElement.value = name;
              window.madarakaState[stateKey] = station;
              dropdown.style.opacity = '0';
              dropdown.style.transform = 'scaleY(95%) translateY(-10px)';
              dropdown.style.pointerEvents = 'none';
              combobox.setAttribute('aria-expanded', 'false');
              // Trigger validation
              if (typeof window.validateForm === 'function') window.validateForm();
            }
          });
        });
      }

      setupStationSelection(fromInput, 'from');
      setupStationSelection(toInput, 'to');

    } catch (err) {
      console.error('Failed to load stations:', err);
    }
  }

  // ── Form Submission → Save Booking to Backend ─────────────────────────────
  const bookingForm = document.querySelector('form');
  if (bookingForm) {
    const originalSubmit = bookingForm.onsubmit;
    bookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const state = window.madarakaState;
      if (!state.from || !state.to || !state.date) {
        alert('Please fill in all required fields.');
        return;
      }

      const totalPassengers = (state.passengers.adult || 0) + (state.passengers.teenager || 0) + (state.passengers.child || 0) + (state.passengers.infant || 0);
      if (totalPassengers === 0) {
        alert('Please select at least one passenger.');
        return;
      }
      if (state.from.code === state.to.code) {
        alert('From and To stations cannot be the same.');
        return;
      }

      // Save to backend
      try {
        await apiRequest('/bookings', {
          method: 'POST',
          body: JSON.stringify({
            booking_ref: 'MAD' + Math.random().toString(36).substr(2, 6).toUpperCase(),
            from_station: state.from.name,
            to_station: state.to.name,
            date: state.date,
            passenger_count: totalPassengers,
            total_amount: 0,
            payment_method: 'pending',
            passenger_name: '',
            passenger_id: '',
            passenger_phone: '',
          }),
        });
      } catch (err) {
        console.warn('Backend save failed (offline mode):', err.message);
      }

      // Continue to train selection
      window.madarakaSave();
      window.location.href = 'train-selection.html';
    });
  }

})();
