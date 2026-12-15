/* ==========================================================================
   Madaraka Express - Shared Booking Utilities
   Common helpers used across the booking flow pages.
   ========================================================================== */

(function () {
  'use strict';

  // ── Storage key ───────────────────────────────────────────────────────────
  const STORAGE_KEY = 'madaraka_booking';

  // ── Default state ─────────────────────────────────────────────────────────
  const defaultState = {
    page: 'search',
    tripType: 'one-way',
    from: null,
    to: null,
    date: null,
    passengers: { adult: 0, teenager: 0, child: 0, infant: 0 },
    selectedTrain: null,
    selectedSeats: [],
    paymentMethod: null,
    totalAmount: 0,
    passengerInfo: null,
    passengerDetails: [],
    paymentComplete: false,
  };

  // ── Save booking state to sessionStorage ──────────────────────────────────
  window.madarakaSave = function (state) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Failed to save booking state:', e);
    }
  };

  // ── Load booking state from sessionStorage ────────────────────────────────
  window.madarakaLoad = function () {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (!saved) return null;
      return { ...defaultState, ...JSON.parse(saved) };
    } catch (e) {
      console.error('Failed to load booking state:', e);
      return null;
    }
  };

  // ── Clear booking state ───────────────────────────────────────────────────
  window.madarakaClear = function () {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error('Failed to clear booking state:', e);
    }
  };

  // ── Navigation helper ─────────────────────────────────────────────────────
  window.madarakaNavigate = function (page) {
    const pages = {
      search: 'index.html',
      trains: 'train-selection.html',
      'passenger-details': 'passenger-details.html',
      seats: 'seat-selection.html',
      payment: 'payment.html',
      confirmation: 'booking-confirmation.html',
    };
    const target = pages[page] || page;
    window.location.href = target;
  };

  // ── Generate a booking reference ──────────────────────────────────────────
  window.madarakaBookingRef = function () {
    return 'MAD' + Math.random().toString(36).substr(2, 6).toUpperCase();
  };

  // ── Format currency ───────────────────────────────────────────────────────
  window.madarakaFormatMoney = function (amount) {
    return 'KES ' + (amount || 0).toLocaleString();
  };

  // ── Total passengers from state ───────────────────────────────────────────
  window.madarakaTotalPassengers = function (state) {
    const p = state && state.passengers ? state.passengers : { adult: 0, teenager: 0, child: 0, infant: 0 };
    return p.adult + p.teenager + p.child + p.infant;
  };

  // ── Scroll to top ─────────────────────────────────────────────────────────
  window.scrollToTop = function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

})();
