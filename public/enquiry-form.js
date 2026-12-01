(() => {
  // React renders the contact form after this script can run, so delegate the
  // submit handler from document instead of looking for the form immediately.
  document.addEventListener('submit', async (event) => {
    const form = event.target.closest?.('.contact-form');
    if (!form) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('.form-status');
    const originalLabel = button.textContent;
    const values = new FormData(form);
    button.disabled = true;
    button.textContent = 'Sending…';
    status.textContent = 'Sending your enquiry securely…';

    try {
      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.get('name'),
          email: values.get('email'),
          type: values.get('type'),
          message: values.get('message'),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'We could not send your enquiry. Please try again.');
      form.reset();
      status.textContent = result.emailSent
        ? 'Thank you. Your enquiry has been sent successfully.'
        : (result.message || 'Your enquiry was saved. Our email notification is delayed.');
    } catch (error) {
      status.textContent = error.message || 'We could not send your enquiry. Please try again.';
    } finally {
      button.disabled = false;
      button.innerHTML = `${originalLabel} <span aria-hidden="true">→</span>`;
    }
  }, true);
})();
