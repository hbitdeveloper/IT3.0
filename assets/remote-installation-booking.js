const selector = '[data-remote-installation-booking]';
const acceptedPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxPhotoSize = 5 * 1024 * 1024;
const instances = new WeakSet();
const calendars = new WeakMap();
const photoUploadCleanups = new WeakMap();
const reviewPhotoUrls = new WeakMap();
const detailRequests = new WeakMap();

function validateBookingPhotoFiles(files) {
  return files.some(file => !acceptedPhotoTypes.includes(file.type) || file.size > maxPhotoSize)
    ? 'Select JPG, PNG or WebP files of 5 MB or less each.'
    : '';
}

function bookingErrorMessage(error, fallback) {
  const message = error?.message || error?.statusText || fallback;
  return message === 'Support is closed for a public holiday. Please choose another date.'
    ? 'Unavailable on public holidays. Please choose another date.'
    : message;
}

async function waitForBookingRequests() {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (typeof window.Jackery?.Utils?.get === 'function' && typeof window.Jackery?.Utils?.post === 'function') return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Unable to load booking services. Please refresh the page and try again.');
}

function trackBookingAction(module, buttonName, popup = false) {
  const params = { module, button_name: buttonName };
  const eventName = popup ? 'support_popup_click' : 'support_page_user_click';
  if (popup) params.section_name = 'cancel_booking_popup';
  window.dataLayer = window.dataLayer || [];
  if (typeof gaPushDataLayer === 'function') {
    gaPushDataLayer(eventName, params);
  } else {
    window.dataLayer.push({ event_parameters: null });
    window.dataLayer.push({
      event: 'ga4Event',
      event_name: eventName,
      event_parameters: { current_page: window.location.href, ...params }
    });
  }
}

function initBooking(root, initMeterPhotos) {
  if (instances.has(root)) return;
  const find = selector => root.querySelector(selector);
  const trackedButtons = [
    ['[data-step="0"] jds-button[type="submit"]', 'your_details', 'next_to_schedule'],
    ['[data-step="1"] [data-go="0"]', 'choose_a_time', 'back_to_details'],
    ['[data-step="1"] jds-button[type="submit"]', 'choose_a_time', 'next_to_review'],
    ['[data-step="2"] [data-go="0"]', 'review_booking', 'back_to_details'],
    ['[data-confirm-booking]', 'review_booking', 'confirm_booking'],
    ['[data-open-manage]', 'confirmation', 'manage_booking'],
    ['[data-open-cancel]', 'manage_booking', 'cancel_booking'],
    ['[data-open-reschedule]', 'manage_booking', 'reschedule'],
    ['[data-keep-booking]', 'cancel_popup', 'keep_booking', true],
    ['[data-confirm-cancel]', 'cancel_popup', 'confirm_cancel', true],
    ['[data-reschedule-dialog] [data-close-dialog]', 'reschedule_form', 'keep_current_booking'],
    ['[data-save-reschedule]', 'reschedule_form', 'confirm_new_time']
  ];
  for (const [selector, module, buttonName, popup] of trackedButtons) {
    root.querySelectorAll(selector).forEach(button => {
      button.addEventListener('click', () => {
        if (!button.disabled && button.getAttribute('aria-disabled') !== 'true') {
          trackBookingAction(module, buttonName, popup);
        }
      }, { capture: true });
    });
  }
  const steps = [...root.querySelectorAll('[data-step]')];
  const progress = [...root.querySelectorAll('.rb-steps li')];
  const details = find('[data-step="0"]');
  const channels = details?.elements.channel;
  const channelNames = { official: 'Official website', amazon: 'Amazon', retail: 'Third-party retailer' };
  const loggedIn = root.dataset.customerLoggedIn === 'true' || !!window.pageInfo?.customerInfo?.id;
  const accountEmail = loggedIn ? window.pageInfo?.customerInfo?.email || root.dataset.customerEmail || '' : '';
  let officialOrderNames = [];
  const orderOptions = find('[data-order-options]');
  const orderDropdown = find('[data-order-dropdown]');
  const closeOrderOptions = () => {
    orderOptions.hidden = true;
    details.elements.order.setAttribute('aria-expanded', 'false');
  };
  const openOrderOptions = () => {
    if (channel !== 'official' || !officialOrderNames.length) return;
    orderOptions.hidden = false;
    details.elements.order.setAttribute('aria-expanded', 'true');
  };
  const selectedOrders = () => [...orderOptions.querySelectorAll('input:checked')].map(input => input.value);
  const syncOrderOptions = () => {
    const values = details.elements.order.value.split(',').map(value => value.trim()).filter(Boolean);
    orderOptions.querySelectorAll('input').forEach(input => { input.checked = values.includes(input.value); });
  };
  const sampleOrder = { official: { order: '', email: accountEmail }, amazon: { order: '', email: '' }, retail: { order: '', email: '' } };
  let channel = 'official';
  let orderDrafts = { ...sampleOrder };
  let step = 0;
  let submitting = false;
  let cancelling = false;
  let rescheduling = false;
  const uploadedPhotos = new WeakMap();

  const records = [];
  let managedRecord;
  let dialogRecord;
  const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'UTC' });
  const showDate = date => dateFormat.format(new Date(date + 'T00:00:00Z'));
  const showTime = ({ date, dateText, time, timeZone }) => (dateText || showDate(date)) + ' · ' + time + ' ' + (timeZone || 'GMT');

  function showStep(index, focus = true) {
    step = index;
    steps.forEach((part, position) => { part.hidden = position !== index; });
    if (find('[data-review-intro]')) find('[data-review-intro]').hidden = index !== 2;
    root.style.setProperty('--rb-progress', index / (progress.length - 1) * 100 + '%');
    progress.forEach((item, position) => {
      item.classList.toggle('rb-done', position < index);
      item.querySelector('.rb-step-number').textContent = String(position + 1).padStart(2, '0');
      if (position === index) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    if (focus) {
      const heading = index === 2 ? find('[data-review-heading]') : steps[index].querySelector('h2[tabindex="-1"]');
      if (index === 1) window.scrollTo({ top: 0, behavior: 'instant' });
      else (index === 2 ? heading : steps[index]).scrollIntoView({ block: 'start' });
      heading.focus({ preventScroll: true });
    }
  }

  function updateChannel(nextChannel) {
    orderDrafts[channel] = { order: details.elements.order.value, email: details.elements.email.value };
    channel = nextChannel;
    const usesProof = channel === 'retail';
    find('[data-account-order-hint]').hidden = channel !== 'official';
    find('[data-order-fields]').hidden = usesProof;
    closeOrderOptions();
    orderDropdown.classList.toggle('rb-has-orders', channel === 'official' && officialOrderNames.length > 0);
    find('[data-proof-fields]').hidden = !usesProof;
    details.elements.order.disabled = usesProof;
    details.elements.proof.disabled = !usesProof;
    details.elements.proof.required = usesProof;
    if (!usesProof) {
      details.elements.order.value = orderDrafts[channel].order;
    }
    details.elements.email.value = orderDrafts[channel].email;
    syncOrderOptions();
  }

  async function loadOfficialOrders() {
    let response;
    try {
      await waitForBookingRequests();
      response = await window.Jackery.Utils.get('/userapi/v1/orders/diy/index', {
        orderStatus: '0,10,20', notFinancialStatus: 'refunded', beforeMonth: 6
      });
    } catch {
      return;
    }
    if (!root.isConnected || response?.code !== 200 || !Array.isArray(response.data)) return;
    officialOrderNames = [...new Set(response.data.map(order => order?.orderName).filter(name => typeof name === 'string' && name.trim()))];
    officialOrderNames.forEach(name => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = name;
      label.addEventListener('pointerdown', event => {
        if (event.target !== input) event.preventDefault();
      });
      label.append(input, document.createTextNode(name));
      orderOptions.append(label);
    });
    if (officialOrderNames.length === 1) {
      const order = details.elements.order;
      if (channel === 'official' && !order.value.trim()) {
        order.value = officialOrderNames[0];
        order.dispatchEvent(new Event('input', { bubbles: true }));
      } else if (channel !== 'official' && !orderDrafts.official.order.trim()) {
        orderDrafts.official.order = officialOrderNames[0];
      }
    }
    orderDropdown.classList.toggle('rb-has-orders', channel === 'official' && officialOrderNames.length > 0);
    syncOrderOptions();
  }

  if (details) {
    details.elements.email.setAttribute('pattern', "[^\\s@]+@[^\\s@.]+(?:\\.[^\\s@.]+)*\\.[a-zA-Z]{2,}");
    details.elements.phone.required = true;
    details.elements.phone.setAttribute('aria-describedby', find('[id^="rb-phone-hint"]').id);
    details.elements.phone.setCustomValidity('');
    details.elements.phone.setAttribute('inputmode', 'numeric');
    details.elements.phone.setAttribute('pattern', '[0-9]{1,16}');
    details.elements.phone.addEventListener('input', () => {
      details.elements.phone.value = details.elements.phone.value.replace(/[^0-9]/g, '');
    });
    for (const radio of channels) {
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        updateChannel(radio.value);
      });
    }
    const selectedChannel = [...channels].find(radio => radio.checked)?.value;
    if (selectedChannel) {
      channel = selectedChannel;
      if (channel === 'official' && !details.elements.email.value) details.elements.email.value = accountEmail;
      updateChannel(selectedChannel);
    }

    details.elements.order.addEventListener('input', () => {
      if (channel === 'official') syncOrderOptions();
    });
    details.elements.order.addEventListener('click', openOrderOptions);
    details.elements.order.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' || channel !== 'official' || !officialOrderNames.length) return;
      event.preventDefault();
      openOrderOptions();
      orderOptions.querySelector('input')?.focus();
    });
    orderDropdown.addEventListener('focusout', event => {
      if (!orderDropdown.contains(event.relatedTarget)) closeOrderOptions();
    });
    orderDropdown.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || orderOptions.hidden) return;
      event.preventDefault();
      closeOrderOptions();
      details.elements.order.focus();
    });
    document.addEventListener('click', event => {
      if (!orderDropdown.contains(event.target)) closeOrderOptions();
    });

    orderOptions.addEventListener('change', event => {
      if (channel !== 'official' || !officialOrderNames.includes(event.target.value)) return;
      const manualOrders = details.elements.order.value.split(',').map(value => value.trim()).filter(value => value && !officialOrderNames.includes(value));
      details.elements.order.value = [...manualOrders, ...selectedOrders()].join(',');
      details.elements.order.dispatchEvent(new Event('input', { bubbles: true }));
    });

    photoUploadCleanups.set(root, initMeterPhotos(details, validateBookingPhotoFiles));
    if (loggedIn) loadOfficialOrders();
  }

  function createPicker(container) {
    container.append(find('[data-picker-template]').content.cloneNode(true));
    const get = selector => container.querySelector(selector);
    const isBooking = container.dataset.picker === 'booking';
    const consent = get('[data-booking-consent] input');
    get('[data-booking-consent]').hidden = false;
    consent.disabled = false;
    consent.addEventListener('invalid', () => {
      get('[data-consent-error]').textContent = 'Please confirm the service scope and attendance of your electrician.';
      selection();
    });
    consent.addEventListener('change', () => { get('[data-consent-error]').textContent = ''; });
    const slots = get('[data-slots]');
    let date = '';
    let time = '';
    let availableDates = new Set();
    let loading = false;
    let requestMonth = '';
    let requestId = 0;
    let daySlots = [];
    let slotsLoading = false;
    let slotsRequestId = 0;
    let destroyed = false;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const firstMonth = today.slice(0, 7);
    const lastDate = new Date(Number(firstMonth.slice(0, 4)), Number(firstMonth.slice(5)) + 1, 0);
    const lastMonth = window.flatpickr.formatDate(lastDate, 'Y-m');
    const slotLabel = slot => slot.startTime + '–' + slot.endTime;

    function clearDaySlots() {
      slotsRequestId++;
      daySlots = [];
      slotsLoading = false;
      time = '';
      get('[data-slots-error]').textContent = '';
      get('[data-slots-retry]').hidden = true;
    }

    async function loadDaySlots() {
      if (!date) return;
      const selectedDate = date;
      const id = ++slotsRequestId;
      daySlots = [];
      slotsLoading = true;
      get('[data-slots-error]').textContent = '';
      get('[data-slots-retry]').hidden = true;
      renderSlots();
      try {
        const response = await window.Jackery.Utils.get('/osconsumerapi/cus/remote-install/day-slots', {
          date: selectedDate, shopifyShopId: root.dataset.shopId
        });
        if (destroyed || id !== slotsRequestId || date !== selectedDate) return;
        if (response.code !== 200 || !Array.isArray(response.data)) throw response;
        daySlots = response.data;
      } catch (error) {
        if (destroyed || id !== slotsRequestId || date !== selectedDate) return;
        get('[data-slots-error]').textContent = bookingErrorMessage(error, 'Unable to load available times. Please try again.');
        get('[data-slots-retry]').hidden = false;
      } finally {
        if (!destroyed && id === slotsRequestId && date === selectedDate) {
          slotsLoading = false;
          if (!daySlots.some(slot => slot.available === true && slotLabel(slot) === time)) time = '';
          renderSlots();
        }
      }
    }

    async function loadMonth(picker = calendar) {
      const month = picker.currentYear + '-' + String(picker.currentMonth + 1).padStart(2, '0');
      if (loading && requestMonth === month) return;
      requestMonth = month;
      const id = ++requestId;
      loading = true;
      availableDates = new Set();
      get('.rb-calendar').setAttribute('aria-busy', 'true');
      get('[data-calendar-status]').hidden = false;
      get('[data-calendar-error]').textContent = '';
      get('[data-calendar-retry]').hidden = true;
      if (date && !date.startsWith(month + '-')) {
        date = '';
        clearDaySlots();
        picker.clear(false, false);
      }
      picker.redraw();
      updateCalendarControls([], date, picker);
      renderSlots();
      try {
        const response = await window.Jackery.Utils.get('/osconsumerapi/cus/remote-install/month-schedule', {
          month, shopifyShopId: root.dataset.shopId
        });
        if (destroyed || id !== requestId) return;
        if (response.code !== 200 || !Array.isArray(response.data?.days)) throw response;
        availableDates = new Set(response.data.days.filter(day => day.available === true && day.date.startsWith(month + '-')).map(day => day.date));
      } catch (error) {
        if (destroyed || id !== requestId) return;
        get('[data-calendar-error]').textContent = bookingErrorMessage(error, 'Unable to load available dates. Please try again.');
        get('[data-calendar-retry]').hidden = false;
      } finally {
        if (!destroyed && id === requestId) {
          loading = false;
          get('.rb-calendar').setAttribute('aria-busy', 'false');
          get('[data-calendar-status]').hidden = true;
          if (date && !availableDates.has(date)) {
            date = '';
            clearDaySlots();
            picker.clear(false, false);
          }
          renderCalendar();
          if (date) loadDaySlots();
        }
      }
    }

    function updateCalendarControls(selectedDates, dateString, picker) {
      get('[data-month-label]').textContent = monthFormat.format(new Date(Date.UTC(picker.currentYear, picker.currentMonth, 1)));
      get('[data-month-prev]').disabled = picker.currentYear + '-' + String(picker.currentMonth + 1).padStart(2, '0') <= firstMonth;
      get('[data-month-next]').disabled = picker.currentYear + '-' + String(picker.currentMonth + 1).padStart(2, '0') >= lastMonth;
      const days = [...picker.daysContainer.querySelectorAll('.flatpickr-day:not(.flatpickr-disabled):not(.hidden):not(.prevMonthDay):not(.nextMonthDay)')];
      days.forEach(day => {
        day.tabIndex = -1;
        day.setAttribute('aria-pressed', String(day.classList.contains('selected')));
      });
      const entry = days.find(day => day.classList.contains('selected')) || days[0];
      if (entry) entry.tabIndex = 0;
    }

    const calendar = window.flatpickr(get('[data-calendar-input]'), {
      inline: true,
      appendTo: get('[data-calendar-mount]'),
      dateFormat: 'Y-m-d',
      ariaDateFormat: 'l, j F Y',
      locale: { ...window.flatpickr.l10ns.en, firstDayOfWeek: 1 },
      disableMobile: true,
      animate: false,
      minDate: firstMonth + '-01',
      maxDate: lastDate,
      enable: [day => !loading && availableDates.has(window.flatpickr.formatDate(day, 'Y-m-d'))],
      onDayCreate(selectedDates, dateString, picker, day) {
        day.setAttribute('role', 'button');
        day.setAttribute('aria-disabled', String(day.classList.contains('flatpickr-disabled')));
      },
      onReady: updateCalendarControls,
      onMonthChange(selectedDates, dateString, picker) { loadMonth(picker); },
      onYearChange(selectedDates, dateString, picker) { loadMonth(picker); },
      onChange(selectedDates, dateString, picker) {
        if (date !== dateString) time = '';
        date = dateString;
        get('[data-picker-error]').textContent = '';
        if (date) loadDaySlots();
        else {
          clearDaySlots();
          renderSlots();
        }
        updateCalendarControls(selectedDates, dateString, picker);
      }
    });
    calendar.input.hidden = true;
    get('[data-calendar-retry]').addEventListener('click', () => loadMonth());
    get('[data-calendar-retry]').addEventListener('keydown', event => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      loadMonth();
    });
    get('[data-slots-retry]').addEventListener('click', () => loadDaySlots());
    get('[data-slots-retry]').addEventListener('keydown', event => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      loadDaySlots();
    });
    calendar.calendarContainer.addEventListener('keydown', event => {
      if (event.key === ' ' && event.target.matches('.flatpickr-day[aria-disabled="false"]')) {
        event.preventDefault();
        event.target.click();
      }
    });

    function renderSlots() {
      slots.replaceChildren();
      get('[data-slots-description]').textContent = date ? showDate(date).replace(/^[^,]+, /, '') : 'Choose a date first';
      get('.rb-times').setAttribute('aria-busy', String(slotsLoading));
      get('[data-slots-status]').hidden = !slotsLoading;
      get('[data-slots-empty]').hidden = !!date && (slotsLoading || daySlots.length > 0 || !get('[data-slots-retry]').hidden);
      get('[data-slots-empty]').textContent = date ? 'No time slots are available for this date.' : 'Choose a date to see available time slots.';
      slots.hidden = !date || slotsLoading || !daySlots.length;
      if (date && !slotsLoading) {
        for (const slot of daySlots) {
          const text = slotLabel(slot);
          const button = document.createElement('jds-button');
          const label = document.createElement('strong');
          const status = document.createElement('small');
          button.type = 'button';
          button.setAttribute('variant', 'text');
          button.className = 'rb-slot';
          button.disabled = slot.available !== true;
          button.dataset.slot = text;
          button.dataset.slotType = slot.type;
          button.setAttribute('aria-pressed', String(text === time));
          label.textContent = text;
          status.textContent = text === time ? 'Selected' : button.disabled ? 'Fully booked' : '2 hours';
          button.append(label, status);
          slots.append(button);
          button.updateComplete?.then(() => {
            button.shadowRoot?.querySelector('button')?.setAttribute('aria-pressed', String(text === time));
          });
        }
      }
      const choice = get('[data-time-choice]');
      choice.hidden = !time || slotsLoading;
      choice.querySelector('span').textContent = time ? 'Selected ' + showDate(date).replace(/^[^,]+, /, '') + '·' + time + ' GMT' : '';
    }

    for (const [selector, direction] of [['[data-month-prev]', -1], ['[data-month-next]', 1]]) {
      get(selector).addEventListener('click', () => {
        calendar.changeMonth(direction);
        if (get(selector).disabled) {
          get(direction === 1 ? '[data-month-prev]' : '[data-month-next]').focus();
        }
      });
    }
    slots.addEventListener('click', event => {
      const selected = event.target.closest('[data-slot]');
      if (!selected || selected.disabled || loading || slotsLoading || !daySlots.some(slot => slot.available === true && slotLabel(slot) === selected.dataset.slot)) return;
      time = selected.dataset.slot;
      get('[data-picker-error]').textContent = '';
      renderSlots();
      const button = [...slots.children].find(button => button.dataset.slot === time);
      button.updateComplete.then(() => button.focus());
    });
    slots.addEventListener('keydown', event => {
      const selected = event.target.closest('[data-slot]');
      if (!selected || selected.disabled || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      selected.click();
    });

    function reset(load = true) {
      date = '';
      clearDaySlots();
      if (!isBooking) consent.checked = false;
      get('[data-consent-error]').textContent = '';
      get('[data-picker-error]').textContent = '';
      calendar.clear(false);
      calendar.jumpToDate(today);
      if (load) render();
      else renderCalendar();
    }

    function renderCalendar() {
      if (date && !availableDates.has(date)) {
        date = '';
        clearDaySlots();
        calendar.clear(false);
      }
      if (!daySlots.some(slot => slot.available === true && slotLabel(slot) === time)) time = '';
      calendar.redraw();
      updateCalendarControls([], date, calendar);
      renderSlots();
    }

    function render() {
      return loadMonth();
    }

    function selection() {
      if (loading) {
        get('[data-picker-error]').textContent = 'Please wait for available dates to finish loading.';
        return null;
      }
      if (slotsLoading) {
        get('[data-picker-error]').textContent = 'Please wait for available times to finish loading.';
        return null;
      }
      const selected = daySlots.find(slot => slot.available === true && slotLabel(slot) === time);
      if (availableDates.has(date) && selected) return { date, time, type: selected.type, startTime: selected.startTime, endTime: selected.endTime };
      get('[data-picker-error]').textContent = date ? 'Please choose an available time slot.' : 'Please choose an available date.';
      const firstAvailable = date ? slots.querySelector('jds-button:not([disabled])') : calendar.daysContainer.querySelector('.flatpickr-day[tabindex="0"]');
      firstAvailable?.focus();
      return null;
    }

    reset(false);
    return { reset, render, selection, destroy: () => { destroyed = true; requestId++; slotsRequestId++; calendar.destroy(); } };
  }

  const bookingMount = find('[data-picker="booking"]');
  const rescheduleMount = find('[data-picker="reschedule"]');
  const bookingPicker = bookingMount ? createPicker(bookingMount) : null;
  const reschedulePicker = rescheduleMount ? createPicker(rescheduleMount) : null;
  calendars.set(root, [bookingPicker, reschedulePicker].filter(Boolean));
  const rescheduleDialog = find('[data-reschedule-dialog]');
  const cancelDialog = find('[data-cancel-dialog]');

  function closeCancellation(focus = true) {
    cancelDialog.hidden = true;
    find('[data-cancelled-result]').hidden = true;
    find('[data-completed-result]').hidden = true;
    if (find('[data-rescheduled-result]').open) find('[data-rescheduled-result]').close();
    find('[data-management-content]').hidden = false;
    if (focus) find('[data-open-cancel]').focus();
  }

  function displaySummary(target, fields) {
    const rows = fields.map(([name, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = name;
      description.textContent = value;
      row.append(term, description);
      return row;
    });
    target.replaceChildren(...rows);
  }

  function bookingDetails(record) {
    return [
      ['Appointment date', showDate(record.date)], ['Time slot', record.time + ' GMT'],
      ['Purchase channel', channelNames[record.channel]],
      ...(record.channel === 'retail'
        ? [['Proof of purchase', record.proofCount + ' photo(s) selected']]
        : [['Order number', record.order]]),
      ['Email address', record.email],
      ['Phone number', record.phone],
      ['Electricity meter model', record.meter || 'Not provided'],
      ['Electricity meter photos', record.meterPhotoCount ? record.meterPhotoCount + ' photo(s) selected' : 'Not provided']
    ];
  }

  function renderReview(appointment) {
    find('[data-apply-error]').textContent = '';
    const record = draftFromDetails(appointment);
    find('[data-review-date]').textContent = showDate(record.date).replace(/^[^,]+, /, '');
    find('[data-review-time]').textContent = record.time;
    const fields = bookingDetails(record).slice(2).map(([name, value]) => [name === 'Email address' ? 'Customer email' : name, value]);
    displaySummary(find('[data-review]'), fields);
    (reviewPhotoUrls.get(root) || []).forEach(url => URL.revokeObjectURL(url));
    const urls = [];
    reviewPhotoUrls.set(root, urls);
    for (const [name, input] of [['Proof of purchase', details.elements.proof], ['Electricity meter photos', details.elements.meterPhotos]]) {
      const index = fields.findIndex(([label]) => label === name);
      if (index === -1 || !input.files.length) continue;
      const row = find('[data-review]').children[index];
      const photos = row.querySelector('dd');
      photos.replaceChildren();
      photos.classList.add('rb-review-photos');
      for (const file of input.files) {
        const url = URL.createObjectURL(file);
        urls.push(url);
        const button = document.createElement('jds-button');
        button.type = 'button';
        button.setAttribute('variant', 'text');
        button.setAttribute('label', 'Preview ' + file.name);
        button.setAttribute('aria-haspopup', 'dialog');
        button.dataset.previewPhoto = url;
        const thumbnail = document.createElement('img');
        thumbnail.src = url;
        thumbnail.alt = file.name;
        button.append(thumbnail);
        photos.append(button);
      }
    }
  }

  function draftFromDetails(appointment) {
    const form = details.elements;
    const nationalNumber = form.phone.value.replace(/\D/g, '').replace(/^0/, '');
    const dialCode = String(details.querySelector('jky-phoneselect')?.dataset.iso || form.country?.value || '+44').replace(/\D/g, '');
    return {
      ...appointment, channel,
      order: channel === 'retail' ? '' : form.order.value.trim(),
      email: form.email.value.trim(),
      proofCount: channel === 'retail' ? form.proof.files.length : 0,
      phone: '+' + dialCode + ' ' + nationalNumber,
      nationalPhone: form.phone.value.replace(/\D/g, ''),
      phoneCr: details.querySelector('jky-phoneselect')?.dataset.cr || '',
      meter: form.meter.value.trim(), meterPhotoCount: form.meterPhotos.files.length
    };
  }

  async function uploadBookingPhotos(files) {
    const validationError = validateBookingPhotoFiles(files);
    if (validationError) throw new Error(validationError);
    const pending = [...new Set(files.filter(file => !uploadedPhotos.has(file)))];
    if (pending.length) {
      const response = await window.Jackery.Utils.get('/osconsumerapi/v1/aws/get-sts', { auth: false });
      if (response.code !== 200 || !response.data || !window.AWS) throw new Error('Unable to upload photos. Please try again.');
      const results = await Promise.allSettled(pending.map(async file => {
        const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
        const result = await window.Jackery.Utils.uploadToS3({
          file, filename: 'remote-installation/' + window.crypto.randomUUID() + '.' + extension
        }, response.data);
        if (!/^https?:\/\//i.test(result.Location || '')) throw new Error('Unable to upload photos. Please try again.');
        uploadedPhotos.set(file, result.Location);
      }));
      const failed = results.find(result => result.status === 'rejected');
      if (failed) throw failed.reason;
    }
    return files.map(file => uploadedPhotos.get(file));
  }

  async function loadManagement(appointmentNo = new URLSearchParams(window.location.search).get('appointmentNo') || '') {
    if (cancelling || rescheduling) return;
    const reference = appointmentNo.trim();
    find('[data-completed-result]').hidden = true;
    if (find('[data-rescheduled-result]').open) find('[data-rescheduled-result]').close();
    find('[data-management-content]').hidden = false;
    const request = {};
    detailRequests.set(root, request);
    managedRecord = undefined;
    find('[data-management-details]').hidden = true;
    find('[data-management-actions]').hidden = true;
    find('[data-record-picker]').hidden = true;
    find('[data-management-error]').textContent = '';
    find('[data-management-retry]').hidden = true;
    find('[data-management-loading]').hidden = !reference;
    find('[data-management-content]').setAttribute('aria-busy', String(!!reference));
    if (!reference) {
      find('[data-management-error]').textContent = 'Please open the booking management link from your confirmation email.';
      return;
    }
    try {
      if (reference.length > 64) throw new Error('Enter a booking reference of up to 64 characters.');
      await waitForBookingRequests();
      if (!root.isConnected || detailRequests.get(root) !== request) return;
      const response = await window.Jackery.Utils.get('/osconsumerapi/cus/remote-install/detail', {
        appointmentNo: encodeURIComponent(reference), shopifyShopId: root.dataset.shopId
      });
      if (detailRequests.get(root) !== request) return;
      const data = response.data;
      if (response.code !== 200 || !data || typeof data.appointmentNo !== 'string' || !data.appointmentDate || !data.timeSlot) throw response;
      const known = records.find(record => record.reference === data.appointmentNo);
      managedRecord = {
        ...known, reference: data.appointmentNo,
        channel: ({ 1: 'official', 2: known?.channel === 'amazon' ? 'amazon' : 'retail' })[data.purchaseChannel] || known?.channel,
        order: data.orderName ?? known?.order, meter: data.meterModel ?? known?.meter,
        status: ({ 0: 'Scheduled', 1: 'Completed', 2: 'Cancelled', 3: 'Cancelled' })[data.appointmentStatus] || known?.status,
        date: data.appointmentDate, dateText: data.appointmentDateText, time: data.timeSlot,
        durationHours: data.durationHours, duration: data.duration, phone: data.phone, timeZone: data.timeZone
      };
      if (known) {
        Object.assign(known, managedRecord);
        managedRecord = known;
      }
      else records.push(managedRecord);
      renderManagement();
    } catch (error) {
      if (detailRequests.get(root) !== request) return;
      managedRecord = undefined;
      find('[data-management-details]').hidden = true;
      find('[data-management-actions]').hidden = true;
      find('[data-management-error]').textContent = bookingErrorMessage(error, 'Unable to load your booking. Please try again.');
      find('[data-management-retry]').hidden = false;
    } finally {
      if (detailRequests.get(root) === request) {
        find('[data-management-loading]').hidden = true;
        find('[data-management-content]').setAttribute('aria-busy', 'false');
      }
    }
  }

  function renderManagement() {
    if (!managedRecord) return;
    const completed = managedRecord.status === 'Completed';
    find('[data-completed-result]').hidden = !completed;
    find('[data-management-content]').hidden = completed;
    if (completed) {
      find('[data-completed-reference]').textContent = managedRecord.reference;
      displaySummary(find('[data-completed-summary]'), [
        ['Previous appointment date', managedRecord.dateText || showDate(managedRecord.date).replace(/^[^,]+, /, '')],
        ['Time slot', managedRecord.time], ['Time zone', managedRecord.timeZone || 'Not provided']
      ]);
    }
    find('[data-management-details]').hidden = false;
    const select = find('[data-booking-record]');
    const options = records.map(record => new Option(record.reference + (record.status ? ' · ' + record.status : ''), record.reference));
    select.replaceChildren(...options);
    select.value = managedRecord.reference;
    find('[data-record-picker]').hidden = true;
    const badge = find('[data-status-badge]');
    badge.textContent = managedRecord.status || 'Status unavailable';
    badge.dataset.status = managedRecord.status || '';
    badge.hidden = false;
    const cancelled = managedRecord.status === 'Cancelled';
    const blocked = cancelled || completed || managedRecord.changesUnavailable === true;
    find('[data-open-cancel]').closest('.rb-actions').hidden = blocked;
    find('[data-status-message]').textContent = cancelled
      ? 'This appointment has been cancelled.'
      : managedRecord.changesUnavailable ? 'This booking can no longer be cancelled or rescheduled.' : managedRecord.status === 'Scheduled' ? 'Your appointment is confirmed. Jackery will contact you during your booked time slot.' : 'Your appointment details are shown below.';
    find('[data-open-cancel]').hidden = blocked;
    find('[data-open-reschedule]').hidden = blocked;
    displaySummary(find('[data-management]'), [
      ['Booking reference', managedRecord.reference], ['Purchase channel', channelNames[managedRecord.channel] || 'Not provided'],
      ...(['official', 'amazon'].includes(managedRecord.channel) ? [['Order number', managedRecord.order || 'Not provided']] : []),
      ['Electricity meter model', managedRecord.meter || 'Not provided'], ['Phone number', managedRecord.phone || 'Not provided'],
      ['Appointment date', managedRecord.dateText || showDate(managedRecord.date).replace(/^[^,]+, /, '')], ['Time slot', managedRecord.time],
      ['Time zone', managedRecord.timeZone || 'Not provided'], ['Service type', 'Remote installation support']
    ]);
  }

  if (details) {
    const fieldMessages = { order: 'Please enter your order number.', email: 'Please enter a valid email address.', proof: 'Please upload at least one product or invoice photo.', meterPhotos: 'Please select valid electricity meter photos.', phone: 'Please enter up to 16 digits for your phone number.' };
    const validateDetails = () => {
      let valid = true;
      for (const name of Object.keys(fieldMessages)) {
        const input = details.elements[name];
        const error = find('[data-error-for="' + name + '"]');
        const invalid = !input.disabled && !input.checkValidity();
        error.textContent = invalid ? (input.type === 'file' && input.validity.customError ? input.validationMessage : fieldMessages[name]) : '';
        input.setAttribute('aria-invalid', String(invalid));
        if (name === 'proof') find('[data-proof-fields] [data-add-file]').setAttribute('aria-invalid', String(invalid));
        if (invalid) valid = false;
      }
      return valid;
    };
    const updateDetailsError = event => {
      if (event.target.name === 'phone' && event.target.validity.patternMismatch) {
        find('[data-error-for="phone"]').textContent = fieldMessages.phone;
        event.target.setAttribute('aria-invalid', 'true');
        return;
      }
      if (fieldMessages[event.target.name]) {
        find('[data-error-for="' + event.target.name + '"]').textContent = event.target.type === 'file' ? event.target.validationMessage : '';
        event.target.removeAttribute('aria-invalid');
        if (event.target.name === 'proof') find('[data-proof-fields] [data-add-file]').removeAttribute('aria-invalid');
      }
    };
    details.addEventListener('input', updateDetailsError);
    details.addEventListener('change', updateDetailsError);
    details.addEventListener('submit', event => {
      event.preventDefault();
      if (!validateDetails()) return;
      bookingPicker.render();
      showStep(1);
    });

    find('[data-step="1"]').addEventListener('submit', event => {
      event.preventDefault();
      const time = bookingPicker.selection();
      if (!time) return;
      const consent = find('[data-picker="booking"] [name="consent"]');
      if (!consent.checked) {
        find('[data-picker="booking"] [data-consent-error]').textContent = 'Please confirm the service scope and attendance of your electrician.';
        consent.focus();
        return;
      }
      renderReview(time);
      showStep(2);
    });
    const photoDialog = find('[data-photo-dialog]');
    let photoTrigger;
    function openPhoto(button) {
      if (photoDialog.open || !button.dataset.previewPhoto) return;
      photoTrigger = button;
      find('[data-photo-full]').src = button.dataset.previewPhoto;
      find('[data-photo-full]').alt = button.querySelector('img').alt;
      photoDialog.showModal();
    }
    root.addEventListener('click', event => {
      const button = event.target.closest('[data-preview-photo]');
      if (button) openPhoto(button);
    });
    root.addEventListener('keydown', event => {
      const button = event.target.closest('[data-preview-photo]');
      if (!button || event.repeat || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      openPhoto(button);
    });
    find('[data-close-photo]').addEventListener('click', () => photoDialog.close());
    find('[data-close-photo]').addEventListener('keydown', event => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      photoDialog.close();
    });
    photoDialog.addEventListener('close', () => {
      find('[data-photo-full]').removeAttribute('src');
      photoTrigger?.focus();
    });
    find('[data-step="2"]').addEventListener('keydown', event => {
      const button = event.target.closest('jds-button[data-go], jds-button[data-confirm-booking]');
      if (!button || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      button.click();
    });
    root.querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => { if (!submitting) showStep(Number(button.dataset.go)); }));

    find('[data-confirm-booking]').addEventListener('click', async () => {
      if (step !== 2 || submitting) return;
      if (!details.checkValidity()) {
        showStep(0);
        validateDetails();
        return;
      }
      const time = bookingPicker.selection();
      if (!time) {
        bookingPicker.reset();
        showStep(1);
        find('[data-step="1"] [data-picker-error]').textContent = 'That time is no longer available. Please select another.';
        return;
      }
      const timeForm = find('[data-step="1"]');
      if (!timeForm.elements.consent.checked) {
        showStep(1);
        find('[data-picker="booking"] [data-consent-error]').textContent = 'Please confirm the service scope and attendance of your electrician.';
        return;
      }
      const draft = draftFromDetails(time);
      const proofFiles = channel === 'retail' ? [...details.elements.proof.files] : [];
      const meterFiles = [...details.elements.meterPhotos.files];
      const confirm = find('[data-confirm-booking]');
      const back = find('[data-step="2"] [data-go]');
      submitting = true;
      confirm.disabled = true;
      confirm.loading = true;
      back.disabled = true;
      find('[data-step="2"]').setAttribute('aria-busy', 'true');
      find('[data-apply-status]').hidden = false;
      find('[data-apply-error]').textContent = '';
      try {
        if (!/^[A-Z]{2}$/.test(draft.phoneCr)) throw new Error('Please select the country for your phone number.');
        if (proofFiles.length > 3 || meterFiles.length > 3) throw new Error('Select up to 3 photos per field.');
        const photos = await uploadBookingPhotos([...proofFiles, ...meterFiles]);
        const response = await window.Jackery.Utils.post('/osconsumerapi/cus/remote-install/apply', {
          shopifyShopId: root.dataset.shopId,
          purchaseChannel: { official: 1, amazon: 2, retail: 2 }[draft.channel],
          ...(draft.order ? { orderName: draft.order } : {}),
          ...(draft.email ? { email: draft.email } : {}),
          phone: draft.nationalPhone, phoneCr: draft.phoneCr,
          meterModel: draft.meter,
          purchaseProofPhotos: photos.slice(0, proofFiles.length), meterPhotos: photos.slice(proofFiles.length),
          appointmentDate: time.date, slotType: time.type, serviceConfirmed: true
        });
        if (response.code !== 200 || typeof response.data !== 'string' || !response.data.trim()) throw response;
        const reference = response.data;
        const manageLink = find('[data-open-manage]');
        if (manageLink) {
          const url = new URL(manageLink.getAttribute('href'), window.location.href);
          url.searchParams.set('appointmentNo', reference);
          manageLink.setAttribute('href', url.href);
        }
        find('[data-confirmation-reference]').textContent = reference;
        displaySummary(find('[data-confirmation]'), [
          ['Booking reference', reference], ['Appointment date', showDate(draft.date).replace(/^[^,]+, /, '')],
          ['Time slot', draft.time], ['Duration', '2 hours'], ['Phone number', draft.phone]
        ]);
        showStep(3);
      } catch (error) {
        find('[data-apply-error]').textContent = bookingErrorMessage(error, 'Unable to confirm your booking. Please try again.');
      } finally {
        submitting = false;
        confirm.disabled = false;
        confirm.loading = false;
        back.disabled = false;
        find('[data-step="2"]').setAttribute('aria-busy', 'false');
        find('[data-apply-status]').hidden = true;
      }
    });
  }

  if (reschedulePicker) {
    find('[data-management-retry]').addEventListener('click', () => loadManagement());
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !cancelDialog.hidden && !cancelling) {
        event.preventDefault();
        closeCancellation();
        return;
      }
      const button = event.target.closest('jds-button[data-open-cancel], jds-button[data-open-reschedule], jds-button[data-save-reschedule], jds-button[data-confirm-cancel], jds-button[data-close-dialog], jds-button[data-keep-booking], jds-button[data-back-management], jds-button[data-management-retry]');
      if (!button || button.disabled || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      button.click();
    });
    find('[data-booking-record]').addEventListener('change', () => {
      loadManagement();
    });
    root.querySelectorAll('[data-close-dialog]').forEach(button => button.addEventListener('click', () => { if (!rescheduling) button.closest('dialog').close(); }));
    rescheduleDialog.addEventListener('cancel', event => { if (rescheduling) event.preventDefault(); });
    find('[data-open-reschedule]').addEventListener('click', () => {
      if (cancelling || rescheduling || !managedRecord || managedRecord.changesUnavailable || ['Cancelled', 'Completed'].includes(managedRecord.status)) return;
      dialogRecord = managedRecord;
      find('[data-reschedule-error]').textContent = '';
      find('[data-save-reschedule]').disabled = false;
      find('[data-current-appointment]').textContent = 'Current appointment · ' + showTime(dialogRecord);
      reschedulePicker.reset();
      rescheduleDialog.showModal();
    });
    find('[data-save-reschedule]').addEventListener('click', async () => {
      if (cancelling || rescheduling || !rescheduleDialog.open || !dialogRecord || ['Cancelled', 'Completed'].includes(dialogRecord.status) || dialogRecord.changesUnavailable) return;
      const time = reschedulePicker.selection();
      if (!time) return;
      if (!find('[data-picker="reschedule"] [name="consent"]').checked) {
        find('[data-picker="reschedule"] [data-consent-error]').textContent = 'Please confirm the service scope and attendance of your electrician.';
        return;
      }
      const record = dialogRecord;
      const confirm = find('[data-save-reschedule]');
      const keep = rescheduleDialog.querySelector('[data-close-dialog]');
      rescheduling = true;
      confirm.disabled = true;
      confirm.loading = true;
      keep.disabled = true;
      rescheduleMount.inert = true;
      rescheduleDialog.setAttribute('aria-busy', 'true');
      find('[data-reschedule-status]').hidden = false;
      find('[data-reschedule-error]').textContent = '';
      try {
        const response = await window.Jackery.Utils.post('/osconsumerapi/cus/remote-install/reschedule', {
          shopifyShopId: root.dataset.shopId, appointmentNo: record.reference,
          appointmentDate: time.date, slotType: time.type
        });
        if (response.code !== 200) throw response;
        if (response.data !== true) throw new Error('Unable to reschedule your booking. Please try again.');
        Object.assign(record, time, { dateText: showDate(time.date).replace(/^[^,]+, /, '') });
        rescheduleDialog.close();
        renderManagement();
        find('[data-rescheduled-reference]').textContent = record.reference;
        displaySummary(find('[data-rescheduled-summary]'), [
          ['Appointment date', record.dateText], ['Time slot', record.time],
          ['Time zone', record.timeZone || 'Not provided']
        ]);
        const result = find('[data-rescheduled-result]');
        result.showModal();
        result.querySelector('h1').focus({ preventScroll: true });
      } catch (error) {
        find('[data-reschedule-error]').textContent = bookingErrorMessage(error, 'Unable to reschedule your booking. Please try again.');
        if (error?.code === 49008) {
          record.changesUnavailable = true;
          renderManagement();
        }
      } finally {
        rescheduling = false;
        confirm.disabled = ['Cancelled', 'Completed'].includes(record.status) || record.changesUnavailable === true;
        confirm.loading = false;
        keep.disabled = false;
        rescheduleMount.inert = false;
        rescheduleDialog.setAttribute('aria-busy', 'false');
        find('[data-reschedule-status]').hidden = true;
      }
    });
    find('[data-back-management]').addEventListener('click', () => {
      find('[data-rescheduled-result]').close();
      loadManagement(dialogRecord.reference);
    });
    find('[data-open-cancel]').addEventListener('click', () => {
      if (cancelling || rescheduling || !managedRecord || managedRecord.changesUnavailable || ['Cancelled', 'Completed'].includes(managedRecord.status)) return;
      dialogRecord = managedRecord;
      find('[data-cancel-error]').textContent = '';
      displaySummary(find('[data-cancel-summary]'), [
        ['Booking reference', dialogRecord.reference],
        ['Appointment date', dialogRecord.dateText || showDate(dialogRecord.date).replace(/^[^,]+, /, '')], ['Time slot', dialogRecord.time],
        ['Time zone', dialogRecord.timeZone || 'Not provided']
      ]);
      find('[data-management-content]').hidden = true;
      cancelDialog.hidden = false;
      cancelDialog.scrollIntoView({ block: 'start' });
      cancelDialog.querySelector('h1').focus({ preventScroll: true });
    });
    find('[data-keep-booking]').addEventListener('click', () => { if (!cancelling) closeCancellation(); });
    find('[data-confirm-cancel]').addEventListener('click', async () => {
      if (cancelling || rescheduling || cancelDialog.hidden || !dialogRecord || ['Cancelled', 'Completed'].includes(dialogRecord.status) || dialogRecord.changesUnavailable) return;
      const record = dialogRecord;
      const confirm = find('[data-confirm-cancel]');
      const keep = find('[data-keep-booking]');
      cancelling = true;
      confirm.disabled = true;
      confirm.loading = true;
      keep.disabled = true;
      cancelDialog.setAttribute('aria-busy', 'true');
      find('[data-cancel-status]').hidden = false;
      find('[data-cancel-error]').textContent = '';
      try {
        const response = await window.Jackery.Utils.post('/osconsumerapi/cus/remote-install/cancel', {
          shopifyShopId: root.dataset.shopId, appointmentNo: record.reference
        });
        if (response.code !== 200) throw response;
        if (response.data !== true) throw new Error('Unable to cancel your booking. Please try again.');
        record.status = 'Cancelled';
        closeCancellation(false);
        renderManagement();
        find('[data-cancelled-reference]').textContent = record.reference;
        displaySummary(find('[data-cancelled-summary]'), [
          ['Previous appointment date', record.dateText || showDate(record.date).replace(/^[^,]+, /, '')],
          ['Time slot', record.time], ['Time zone', record.timeZone || 'Not provided']
        ]);
        find('[data-management-content]').hidden = true;
        const result = find('[data-cancelled-result]');
        result.hidden = false;
        result.scrollIntoView({ block: 'start' });
        result.querySelector('h1').focus({ preventScroll: true });
      } catch (error) {
        find('[data-cancel-error]').textContent = bookingErrorMessage(error, 'Unable to cancel your booking. Please try again.');
        if (error?.code === 49008) {
          record.changesUnavailable = true;
          renderManagement();
        }
      } finally {
        cancelling = false;
        confirm.disabled = ['Cancelled', 'Completed'].includes(record.status) || record.changesUnavailable === true;
        confirm.loading = false;
        keep.disabled = false;
        cancelDialog.setAttribute('aria-busy', 'false');
        find('[data-cancel-status]').hidden = true;
      }
    });
  }

  instances.add(root);
  if (reschedulePicker) {
    const params = new URLSearchParams(window.location.search);
    loadManagement(params.get('appointmentNo') || '');
  }
}

export async function initWithin(container) {
  const roots = [...container.querySelectorAll(selector)];
  if (!roots.length) return;
  if (!window.flatpickr) await import(roots[0].dataset.calendarScript);
  await Promise.all(roots.map(async root => {
    const photos = root.dataset.photoUploadScript ? await import(root.dataset.photoUploadScript) : null;
    if (root.isConnected) initBooking(root, photos?.initMeterPhotos);
  }));
}

document.addEventListener('shopify:section:unload', event => {
  event.target.querySelectorAll(selector).forEach(root => {
    calendars.get(root)?.forEach(picker => picker.destroy());
    calendars.delete(root);
    photoUploadCleanups.get(root)?.();
    photoUploadCleanups.delete(root);
    (reviewPhotoUrls.get(root) || []).forEach(url => URL.revokeObjectURL(url));
    reviewPhotoUrls.delete(root);
    detailRequests.delete(root);
    instances.delete(root);
  });
});

document.addEventListener('click', event => {
  const link = event.target.closest('a[href], jds-button[href]');
  if (!link || link.disabled || link.getAttribute('aria-disabled') === 'true' ||
      !link.closest('header, header-v5, jky-header, [role="banner"]')) return;
  const target = new URL(link.getAttribute('href'), window.location.href);
  for (const root of document.querySelectorAll(selector)) {
    const details = root.querySelector('[data-step="0"]');
    const manage = root.querySelector('[data-open-manage]');
    if (!details || details.hidden || !manage) continue;
    const managementUrl = new URL(manage.getAttribute('href'), window.location.href);
    if (target.origin === managementUrl.origin && target.pathname === managementUrl.pathname) {
      trackBookingAction('booking_header', 'manage_booking');
      return;
    }
  }
});
