/* ==========================================================================
   Madaraka Express - Complete Booking JavaScript
   Handles: Station selection → Train selection → Seat selection → Payment
   ========================================================================== */

(function () {
  'use strict';

  // ── Station data (9 SGR stations) ─────────────────────────────────────────
  const STATIONS = [
    { code: 'NBO', name: 'Nairobi', full: 'Nairobi Terminus' },
    { code: 'EML', name: 'Emali', full: 'Emali Railway Station' },
    { code: 'KBZ', name: 'Kibwezi', full: 'Kibwezi Railway Station' },
    { code: 'MKI', name: 'Mariakani', full: 'Mariakani Railway Station' },
    { code: 'MSY', name: 'Miasenyi', full: 'Miasenyi Railway Station' },
    { code: 'MBA', name: 'Mombasa', full: 'Mombasa Terminus' },
    { code: 'MTA', name: 'Mtito Andei', full: 'Mtito Andei Railway Station' },
    { code: 'VOI', name: 'Voi', full: 'Voi Railway Station' },
    { code: 'ATH', name: 'Athi River', full: 'Athi River Railway Station' },
  ];

  // ── Train data ────────────────────────────────────────────────────────────
  const TRAINS = [
    {
      id: 'train-1',
      name: 'Inter-County Express',
      type: 'Inter-County',
      departure: '08:00',
      arrival: '14:30',
      duration: '6h 30m',
      price: 1200,
      class: 'Economy & First Class',
      stops: ['Mariakani', 'Miasenyi', 'Voi', 'Mtito Andei', 'Kibwezi', 'Emali', 'Athi River'],
    },
    {
      id: 'train-2',
      name: 'Afternoon Express',
      type: 'Express',
      departure: '15:00',
      arrival: '21:30',
      duration: '6h 30m',
      price: 1500,
      class: 'Economy & First Class',
      stops: ['Voi', 'Mtito Andei'],
    },
    {
      id: 'train-3',
      name: 'Night Express',
      type: 'Express',
      departure: '22:00',
      arrival: '04:30',
      duration: '6h 30m',
      price: 1500,
      class: 'Economy & First Class',
      stops: ['Voi', 'Mtito Andei'],
    },
    {
      id: 'train-4',
      name: 'Suswa Leisure Train',
      type: 'Leisure',
      departure: '08:50',
      arrival: '11:10',
      duration: '2h 20m',
      price: 1000,
      class: 'Economy Class',
      stops: ['Suswa'],
    },
  ];

  // ── State ─────────────────────────────────────────────────────────────────
  const state = {
    page: 'search', // search | trains | seats | payment | confirmation
    tripType: 'one-way',
    from: null,
    to: null,
    date: null,
    passengers: { adult: 0, teenager: 0, child: 0, infant: 0 },
    selectedTrain: null,
    selectedSeats: [],
    paymentMethod: null,
    totalAmount: 0,
  };

  // ── DOM Cache ─────────────────────────────────────────────────────────────
  const els = {};

  function cacheElements() {
    const tripGrid = document.querySelector('.grid.grid-cols-3.gap-3.mb-5');
    els.tripButtons = tripGrid ? tripGrid.querySelectorAll('button') : [];

    els.fromInput = document.querySelector('input[placeholder="Origin station"]');
    els.toInput = document.querySelector('input[placeholder="Destination station"]');

    if (els.fromInput) {
      const fromCombobox = els.fromInput.closest('[role="combobox"]');
      // Store the dropdown container <div> (visibility classes live on it), not the <ul>
      els.fromDropdown = fromCombobox ? fromCombobox.parentElement.querySelector('div[style*="top: 100%"]') : null;
      els.fromOptions = els.fromDropdown ? els.fromDropdown.querySelectorAll('[role="option"]') : [];
    }

    if (els.toInput) {
      const toCombobox = els.toInput.closest('[role="combobox"]');
      els.toDropdown = toCombobox ? toCombobox.parentElement.querySelector('div[style*="top: 100%"]') : null;
      els.toOptions = els.toDropdown ? els.toDropdown.querySelectorAll('[role="option"]') : [];
    }

    els.dateInput = document.querySelector('input[type="date"]');

    // Passenger section — support both markup styles (search page & premium booking).
    // The passenger wrapper is the one that actually contains the +/- counter buttons
    // and count displays, so locate it by those children rather than by a generic class
    // that also matches the station comboboxes (which appear earlier in the DOM).
    let passengerSection = null;
    const passengerCandidates = document.querySelectorAll(
      '.relative.flex.flex-col.gap-1, .flex.flex-col.gap-1'
    );
    for (const cand of passengerCandidates) {
      if (cand.querySelector('button.w-8.h-8') && cand.querySelector('span.tabular-nums')) {
        passengerSection = cand;
        break;
      }
    }
    if (!passengerSection) {
      passengerSection = document.querySelector('.relative.flex.flex-col.gap-1') || document.querySelector('.flex.flex-col.gap-1');
    }
    if (passengerSection) {
      els.passengerBtn = passengerSection.querySelector('button[type="button"]');
      // Dropdown container: inline style (search page) or Tailwind absolute dropdown (premium booking)
      els.passengerDropdown =
        passengerSection.querySelector('div[style*="top: 100%"]') ||
        passengerSection.querySelector('div[class*="absolute"][class*="top-"][class*="z-"][class*="opacity-"]');
      els.passengerButtons = passengerSection.querySelectorAll('button.w-8.h-8');
      els.countDisplays = passengerSection.querySelectorAll('span.tabular-nums');
    }

    els.adultCountDisplay = els.countDisplays ? els.countDisplays[0] : null;
    els.teenagerCountDisplay = els.countDisplays ? els.countDisplays[1] : null;
    els.childCountDisplay = els.countDisplays ? els.countDisplays[2] : null;
    els.infantCountDisplay = els.countDisplays ? els.countDisplays[3] : null;

    els.adultMinus = els.passengerButtons ? els.passengerButtons[0] : null;
    els.adultPlus = els.passengerButtons ? els.passengerButtons[1] : null;
    els.teenagerMinus = els.passengerButtons ? els.passengerButtons[2] : null;
    els.teenagerPlus = els.passengerButtons ? els.passengerButtons[3] : null;
    els.childMinus = els.passengerButtons ? els.passengerButtons[4] : null;
    els.childPlus = els.passengerButtons ? els.passengerButtons[5] : null;
    els.infantMinus = els.passengerButtons ? els.passengerButtons[6] : null;
    els.infantPlus = els.passengerButtons ? els.passengerButtons[7] : null;

    // Passenger summary — support both markup styles
    els.passengerSummary =
      document.querySelector('.px-5.py-3.border-t span.text-sm.font-bold') ||
      document.querySelector('.px-5.py-3.border-t span.text-sm.font-bold.text-primary') ||
      document.querySelector('.px-5.py-3.border-t span.text-sm.font-bold');
    els.submitBtn = document.querySelector('form button[type="submit"]');
    els.bookingForm = document.querySelector('form');
  }

  // ── Trip Type ─────────────────────────────────────────────────────────────
  function initTripType() {
    els.tripButtons.forEach((btn, index) => {
      btn.addEventListener('click', () => {
        els.tripButtons.forEach(b => {
          b.classList.remove('border-primary', 'bg-primary', 'text-white', 'shadow-md');
          b.classList.add('border-gray-200', 'dark:border-gray-700', 'bg-white', 'dark:bg-gray-900', 'text-gray-700', 'dark:text-gray-300');
        });
        btn.classList.remove('border-gray-200', 'dark:border-gray-700', 'bg-white', 'dark:bg-gray-900', 'text-gray-700', 'dark:text-gray-300');
        btn.classList.add('border-primary', 'bg-primary', 'text-white', 'shadow-md');

        if (index === 0) state.tripType = 'one-way';
        if (index === 1) state.tripType = 'round-trip';
        if (index === 2) state.tripType = 'multi';

        validateForm();
      });
    });
  }

  // ── Station Dropdowns ─────────────────────────────────────────────────────
  function populateDropdown(dropdownContainer, stations) {
    if (!dropdownContainer) return;
    const ul = dropdownContainer.querySelector('ul[role="listbox"]');
    if (!ul) return;
    ul.innerHTML = '';
    stations.forEach((station, index) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      li.innerHTML = `
        <button type="button" class="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800" data-station="${station.code}" data-index="${index}">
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

  function openDropdown(dropdown) {
    if (!dropdown) return;
    dropdown.style.opacity = '1';
    dropdown.style.transform = 'scaleY(1) translateY(0)';
    dropdown.style.pointerEvents = 'auto';
  }

  function closeDropdown(dropdown, combobox) {
    if (!dropdown) return;
    dropdown.style.opacity = '0';
    dropdown.style.transform = 'scaleY(95%) translateY(-10px)';
    dropdown.style.pointerEvents = 'none';
    if (combobox) combobox.setAttribute('aria-expanded', 'false');
  }

  function selectStation(input, dropdown, combobox, stationCode, stationName, stateKey) {
    const station = STATIONS.find(s => s.code === stationCode);
    if (!station) return;
    state[stateKey] = { code: stationCode, name: stationName, full: station.full };
    if (input) input.value = stationName;
    closeDropdown(dropdown, combobox);
    validateForm();
  }

  function initStationDropdowns() {
    populateDropdown(els.fromDropdown, STATIONS);
    populateDropdown(els.toDropdown, STATIONS);

    // Re-query the live option buttons after populateDropdown() replaced the innerHTML.
    // (els.fromOptions / els.toOptions were captured earlier in cacheElements() and now
    //  refer to detached elements, so their click listeners would never fire.)
    els.fromOptions = els.fromDropdown ? els.fromDropdown.querySelectorAll('[role="option"]') : [];
    els.toOptions = els.toDropdown ? els.toDropdown.querySelectorAll('[role="option"]') : [];

    const fromCombobox = els.fromInput ? els.fromInput.closest('[role="combobox"]') : null;
    if (fromCombobox) {
      fromCombobox.addEventListener('click', (e) => {
        e.stopPropagation();
        if (els.fromDropdown.style.opacity === '1') {
          closeDropdown(els.fromDropdown, fromCombobox);
        } else {
          openDropdown(els.fromDropdown);
        }
      });
    }

    els.fromOptions.forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const btn = opt.querySelector('button');
        const code = btn ? btn.dataset.station : null;
        const nameSpan = opt.querySelector('span.flex-1 > span');
        const name = nameSpan ? nameSpan.textContent : '';
        if (code && name) {
          selectStation(els.fromInput, els.fromDropdown, fromCombobox, code, name, 'from');
        }
      });
    });

    const toCombobox = els.toInput ? els.toInput.closest('[role="combobox"]') : null;
    if (toCombobox) {
      toCombobox.addEventListener('click', (e) => {
        e.stopPropagation();
        if (els.toDropdown.style.opacity === '1') {
          closeDropdown(els.toDropdown, toCombobox);
        } else {
          openDropdown(els.toDropdown);
        }
      });
    }

    els.toOptions.forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const btn = opt.querySelector('button');
        const code = btn ? btn.dataset.station : null;
        const nameSpan = opt.querySelector('span.flex-1 > span');
        const name = nameSpan ? nameSpan.textContent : '';
        if (code && name) {
          selectStation(els.toInput, els.toDropdown, toCombobox, code, name, 'to');
        }
      });
    });

    document.addEventListener('click', (e) => {
      if (fromCombobox && !fromCombobox.contains(e.target) && els.fromDropdown && !els.fromDropdown.contains(e.target)) {
        closeDropdown(els.fromDropdown, fromCombobox);
      }
      if (toCombobox && !toCombobox.contains(e.target) && els.toDropdown && !els.toDropdown.contains(e.target)) {
        closeDropdown(els.toDropdown, toCombobox);
      }
    });
  }

  // ── Date Picker ───────────────────────────────────────────────────────────
  function initDatePicker() {
    if (!els.dateInput) return;
    const today = new Date();
    const minDate = today.toISOString().split('T')[0];
    const maxDate = new Date(today.getTime() + 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    els.dateInput.min = minDate;
    els.dateInput.max = maxDate;

    els.dateInput.addEventListener('change', () => {
      state.date = els.dateInput.value;
      validateForm();
    });
  }

  // ── Passenger Selection ───────────────────────────────────────────────────
  function updatePassengerDisplay() {
    if (els.adultCountDisplay) els.adultCountDisplay.textContent = state.passengers.adult;
    if (els.teenagerCountDisplay) els.teenagerCountDisplay.textContent = state.passengers.teenager;
    if (els.childCountDisplay) els.childCountDisplay.textContent = state.passengers.child;
    if (els.infantCountDisplay) els.infantCountDisplay.textContent = state.passengers.infant;

    const total = state.passengers.adult + state.passengers.teenager + state.passengers.child + state.passengers.infant;
    if (els.passengerSummary) {
      els.passengerSummary.textContent = total === 1 ? '1 Passenger' : `${total} Passengers`;
    }

    if (els.passengerBtn) {
      const textSpan = els.passengerBtn.querySelector('span.flex-1');
      if (textSpan) {
        textSpan.textContent = total === 0 ? '0 Passengers' : total === 1 ? '1 Passenger' : `${total} Passengers`;
      }
    }

    if (els.adultMinus) els.adultMinus.disabled = state.passengers.adult === 0;
    if (els.teenagerMinus) els.teenagerMinus.disabled = state.passengers.teenager === 0;
    if (els.childMinus) els.childMinus.disabled = state.passengers.child === 0;
    if (els.infantMinus) els.infantMinus.disabled = state.passengers.infant === 0;

    validateForm();
  }

  function changePassenger(type, delta) {
    state.passengers[type] = Math.max(0, state.passengers[type] + delta);
    updatePassengerDisplay();
  }

  function initPassengers() {
    if (!els.passengerBtn || !els.passengerDropdown) return;

    const usesClasses = els.passengerDropdown.classList.contains('opacity-0');

    function openDropdown() {
      if (usesClasses) {
        els.passengerDropdown.classList.remove('opacity-0', 'scale-y-95', '-translate-y-1', 'pointer-events-none');
        els.passengerDropdown.classList.add('opacity-100', 'scale-y-100', 'translate-y-0', 'pointer-events-auto');
      } else {
        els.passengerDropdown.style.opacity = '1';
        els.passengerDropdown.style.transform = 'scaleY(1) translateY(0)';
        els.passengerDropdown.style.pointerEvents = 'auto';
      }
    }

    function closeDropdown() {
      if (usesClasses) {
        els.passengerDropdown.classList.add('opacity-0', 'scale-y-95', '-translate-y-1', 'pointer-events-none');
        els.passengerDropdown.classList.remove('opacity-100', 'scale-y-100', 'translate-y-0', 'pointer-events-auto');
      } else {
        els.passengerDropdown.style.opacity = '0';
        els.passengerDropdown.style.transform = 'scaleY(95%) translateY(-10px)';
        els.passengerDropdown.style.pointerEvents = 'none';
      }
    }

    els.passengerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (els.passengerDropdown.style.opacity === '1' || els.passengerDropdown.classList.contains('opacity-100')) {
        closeDropdown();
      } else {
        openDropdown();
      }
    });

    if (els.adultMinus) els.adultMinus.addEventListener('click', () => changePassenger('adult', -1));
    if (els.adultPlus) els.adultPlus.addEventListener('click', () => changePassenger('adult', 1));
    if (els.teenagerMinus) els.teenagerMinus.addEventListener('click', () => changePassenger('teenager', -1));
    if (els.teenagerPlus) els.teenagerPlus.addEventListener('click', () => changePassenger('teenager', 1));
    if (els.childMinus) els.childMinus.addEventListener('click', () => changePassenger('child', -1));
    if (els.childPlus) els.childPlus.addEventListener('click', () => changePassenger('child', 1));
    if (els.infantMinus) els.infantMinus.addEventListener('click', () => changePassenger('infant', -1));
    if (els.infantPlus) els.infantPlus.addEventListener('click', () => changePassenger('infant', 1));

    document.addEventListener('click', (e) => {
      const container = els.passengerBtn.closest('.relative.flex.flex-col.gap-1') || els.passengerBtn.closest('.flex.flex-col.gap-1');
      if (container && !container.contains(e.target)) {
        closeDropdown();
      }
    });
  }

  // ── Validation ────────────────────────────────────────────────────────────
  function validateForm() {
    const hasFrom = !!state.from;
    const hasTo = !!state.to;
    const hasDate = !!state.date;
    const totalPassengers = state.passengers.adult + state.passengers.teenager + state.passengers.child + state.passengers.infant;
    const hasPassengers = totalPassengers > 0;
    const sameStation = state.from && state.to && state.from.code === state.to.code;

    const isValid = hasFrom && hasTo && hasDate && hasPassengers && !sameStation;

    if (els.submitBtn) {
      if (isValid) {
        els.submitBtn.removeAttribute('disabled');
        els.submitBtn.classList.remove('opacity-40', 'cursor-not-allowed');
        els.submitBtn.classList.add('hover:bg-accent-dark');
      } else {
        els.submitBtn.setAttribute('disabled', '');
        els.submitBtn.classList.add('opacity-40', 'cursor-not-allowed');
        els.submitBtn.classList.remove('hover:bg-accent-dark');
      }
    }

    showValidationHint(els.fromInput, !hasFrom, 'Please select a departure station');
    showValidationHint(els.toInput, !hasTo, 'Please select a destination station');
    showValidationHint(els.dateInput, !hasDate, 'Please select a travel date');
  }

  function showValidationHint(input, show, message) {
    if (!input) return;
    const parent = input.closest('[role="combobox"]') || input.parentElement;
    const existing = parent.querySelector('.validation-hint');
    if (existing) existing.remove();
    if (show) {
      const hint = document.createElement('p');
      hint.className = 'validation-hint text-xs text-red-500 dark:text-red-400 mt-1 px-1';
      hint.textContent = message;
      parent.appendChild(hint);
    }
  }

  function highlightField(input, highlight) {
    if (!input) return;
    const wrapper = input.closest('[role="combobox"]') || input.parentElement;
    if (highlight) {
      wrapper.classList.add('border-red-500', 'dark:border-red-500');
      wrapper.classList.remove('border-gray-200', 'dark:border-gray-700');
    } else {
      wrapper.classList.remove('border-red-500', 'dark:border-red-500');
      wrapper.classList.add('border-gray-200', 'dark:border-gray-700');
    }
  }

  // ── Form Submission - Go to Train Selection ───────────────────────────────
  function initFormSubmission() {
    if (!els.bookingForm) return;
    els.bookingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateFormBeforeSubmit()) return;
      saveBookingState();
      navigateToPage('trains');
    });
  }

  function validateFormBeforeSubmit() {
    let valid = true;
    if (!state.from) { highlightField(els.fromInput, true); valid = false; } else { highlightField(els.fromInput, false); }
    if (!state.to) { highlightField(els.toInput, true); valid = false; } else { highlightField(els.toInput, false); }
    if (!state.date) { highlightField(els.dateInput, true); valid = false; } else { highlightField(els.dateInput, false); }
    const total = state.passengers.adult + state.passengers.teenager + state.passengers.child + state.passengers.infant;
    if (total === 0) { alert('Please select at least one passenger.'); valid = false; }
    if (state.from && state.to && state.from.code === state.to.code) { alert('From and To stations cannot be the same.'); valid = false; }
    return valid;
  }

  // ── Page Navigation ───────────────────────────────────────────────────────
  function saveBookingState() {
    sessionStorage.setItem('madaraka_booking', JSON.stringify(state));
  }

  function loadBookingState() {
    const saved = sessionStorage.getItem('madaraka_booking');
    if (saved) {
      Object.assign(state, JSON.parse(saved));
    }
  }

  function navigateToPage(page) {
    state.page = page;
    saveBookingState();

    if (page === 'search') {
      // Stay on current page
    } else if (page === 'trains') {
      window.location.href = 'train-selection.html';
    } else if (page === 'passenger-details') {
      window.location.href = 'passenger-details.html';
    } else if (page === 'seats') {
      window.location.href = 'seat-selection.html';
    } else if (page === 'payment') {
      window.location.href = 'payment.html';
    } else if (page === 'confirmation') {
      window.location.href = 'booking-confirmation.html';
    }
  }

  // ── Initialization ────────────────────────────────────────────────────────
  function init() {
    loadBookingState();
    cacheElements();
    initTripType();
    initStationDropdowns();
    initDatePicker();
    initPassengers();
    initFormSubmission();
    updatePassengerDisplay();
    validateForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Expose for other pages
  window.madarakaState = state;
  window.madarakaNavigate = navigateToPage;
  window.madarakaSave = saveBookingState;
})();
