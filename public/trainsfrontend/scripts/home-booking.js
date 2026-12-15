/* ==========================================================================
   Madaraka Express - Homepage Booking JavaScript
   Connects index.html booking widget to the full booking flow:
   Search → Train Selection → Seat Selection → Payment → Confirmation
   ========================================================================== */

(function () {
  'use strict';

  // ── Station data (matches premium booking stations) ──────────────────────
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

  const state = {
    trainType: '',
    from: null,
    to: null,
    date: null,
    passengers: { adult: 1, teenager: 0, child: 0, infant: 0 }, // Default 1 adult
  };

  const els = {};

  function cacheElements() {
    els.trainTypeSelect = document.getElementById('trainType');
    els.fromSelect = document.getElementById('fromStation');
    els.toSelect = document.getElementById('toStation');
    els.dateInput = document.getElementById('departureDate');
    els.bookingForm = document.querySelector('.booking-form');
    els.bookBtn = document.querySelector('.btn-book');
  }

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

  function initSelects() {
    if (els.trainTypeSelect) {
      els.trainTypeSelect.addEventListener('change', (e) => {
        state.trainType = e.target.value;
        validateForm();
      });
    }
    if (els.fromSelect) {
      els.fromSelect.addEventListener('change', (e) => {
        const selected = els.fromSelect.options[e.target.selectedIndex];
        state.from = { code: e.target.value, name: selected.text, full: selected.text };
        validateForm();
      });
    }
    if (els.toSelect) {
      els.toSelect.addEventListener('change', (e) => {
        const selected = els.toSelect.options[e.target.selectedIndex];
        state.to = { code: e.target.value, name: selected.text, full: selected.text };
        validateForm();
      });
    }
  }

  function validateForm() {
    const hasTrainType = !!state.trainType;
    const hasFrom = !!state.from;
    const hasTo = !!state.to;
    const hasDate = !!state.date;
    const sameStation = state.from && state.to && state.from.code === state.to.code;

    // Homepage form doesn't have passenger UI - default to 1 adult
    const hasPassengers = true;

    const isValid = hasTrainType && hasFrom && hasTo && hasDate && hasPassengers && !sameStation;

    if (els.bookBtn) {
      if (isValid) {
        els.bookBtn.removeAttribute('disabled');
        els.bookBtn.classList.remove('opacity-40', 'cursor-not-allowed', 'bg-gray-300');
        els.bookBtn.classList.add('bg-accent', 'hover:bg-accent-dark');
        els.bookBtn.style.opacity = '1';
        els.bookBtn.style.cursor = 'pointer';
      } else {
        els.bookBtn.setAttribute('disabled', '');
        els.bookBtn.classList.add('opacity-40', 'cursor-not-allowed', 'bg-gray-300');
        els.bookBtn.classList.remove('bg-accent', 'hover:bg-accent-dark');
        els.bookBtn.style.opacity = '0.5';
        els.bookBtn.style.cursor = 'not-allowed';
      }
    }

    // Visual error highlighting on select inputs
    highlightField(els.trainTypeSelect, !hasTrainType);
    highlightField(els.fromSelect, !hasFrom);
    highlightField(els.toSelect, !hasTo);
    highlightField(els.dateInput, !hasDate);

    // Same station warning
    if (state.from && state.to && state.from.code === state.to.code) {
      showSameStationError();
    } else {
      hideSameStationError();
    }
  }

  function highlightField(input, highlight) {
    if (!input) return;
    if (highlight) {
      input.classList.add('border-red-500', 'dark:border-red-500', 'focus-within:ring-red-500/20');
      input.classList.remove('border-gray-200', 'dark:border-gray-700');
    } else {
      input.classList.remove('border-red-500', 'dark:border-red-500', 'focus-within:ring-red-500/20');
      input.classList.add('border-gray-200', 'dark:border-gray-700');
    }
  }

  function showSameStationError() {
    let existing = document.querySelector('.same-station-error');
    if (!existing) {
      const hint = document.createElement('p');
      hint.className = 'same-station-error text-xs text-red-500 dark:text-red-400 mt-1 px-1';
      hint.textContent = 'FROM and TO stations cannot be the same.';
      if (els.toSelect && els.toSelect.parentElement) {
        els.toSelect.parentElement.appendChild(hint);
      }
    }
  }

  function hideSameStationError() {
    const existing = document.querySelector('.same-station-error');
    if (existing) existing.remove();
  }

  function initFormSubmission() {
    if (!els.bookingForm) return;
    els.bookingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.trainType || !state.from || !state.to || !state.date) {
        alert('Please fill in all fields before booking.');
        return;
      }
      if (state.from.code === state.to.code) {
        alert('FROM and TO stations cannot be the same.');
        return;
      }
      // Save state and navigate to train selection
      window.madarakaState = state;
      sessionStorage.setItem('madaraka_booking', JSON.stringify(state));
      window.location.href = 'train-selection.html';
    });
  }

  window.madarakaSave = function () {
    sessionStorage.setItem('madaraka_booking', JSON.stringify(state));
  };

  window.madarakaNavigate = function (page) {
    if (page === 'trains') {
      window.location.href = 'train-selection.html';
    } else if (page === 'seats') {
      window.location.href = 'seat-selection.html';
    } else if (page === 'payment') {
      window.location.href = 'payment.html';
    } else if (page === 'confirmation') {
      window.location.href = 'booking-confirmation.html';
    }
  };

  function init() {
    cacheElements();
    initDatePicker();
    initSelects();
    initFormSubmission();
    validateForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
