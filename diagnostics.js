const status = document.getElementById('status');
const arm = document.getElementById('arm');
const report = document.getElementById('report');

function render(diagnostic) {
  const state = diagnostic?.state;
  arm.disabled = state === 'armed' || state === 'running';
  status.textContent = {
    armed: 'Ready. Download the PDF, then reopen this popup.',
    running: 'Checking the download.',
    done: 'Result ready. Select and copy the report to share it.'
  }[state] || 'Trace one download if a PDF keeps its original name.';
  report.hidden = state !== 'done';
  report.value = diagnostic?.report ? JSON.stringify(diagnostic.report) : '';
}

function showError() {
  status.textContent = 'Could not access the diagnostic. Close and reopen this popup.';
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'session' && changes.diagnostic) render(changes.diagnostic.newValue);
});
chrome.storage.session.get('diagnostic').then(({ diagnostic }) => render(diagnostic)).catch(showError);
arm.addEventListener('click', () => {
  arm.disabled = true;
  chrome.storage.session.set({ diagnostic: { state: 'armed' } }).catch(showError);
});
