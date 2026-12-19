const form = document.getElementById('form');
const elements = Object.fromEntries(
  ['open', 'bank', 'wallet', 'verify', 'account-name', 'submit', 'message', 'result', 'reference', 'status', 'new', 'output']
    .map(id => [id, document.getElementById(id)]),
);
const field = name => form.elements.namedItem(name);
const storageKey = 'withdrawal';
let verifiedName = '';
let busy = false;
let pending = readPending();

function readPending() {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey));
    return value?.reference && value?.key ? value : null;
  } catch {
    return null;
  }
}

async function request(path, body) {
  const response = await fetch(`/api/${path}`, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  } : {});
  const value = await response.json();
  if (!response.ok) throw new Error(value.error?.message || `Request failed (${response.status})`);
  return value.data;
}

function showError(error) {
  elements.message.textContent = error.message;
}

function clearVerification() {
  verifiedName = '';
  elements['account-name'].textContent = '';
}

function showPending() {
  elements.result.hidden = false;
  elements.reference.textContent = `Reference: ${pending.reference}`;
  elements.submit.disabled = true;
}

for (const name of ['currency', 'bank_id', 'account_number']) {
  field(name).addEventListener('input', clearVerification);
}

field('currency').addEventListener('change', () => {
  const isBank = field('currency').value === 'NGN';
  elements.bank.hidden = elements.bank.disabled = !isBank;
  elements.wallet.hidden = elements.wallet.disabled = isBank;
});

elements.open.addEventListener('click', async () => {
  form.hidden = false;
  field('currency').focus();
  elements.message.textContent = '';
  try {
    const { banks } = await request('banks');
    field('bank_id').replaceChildren(
      new Option('Select a bank', ''),
      ...banks.map(bank => new Option(bank.name, bank.id)),
    );
    clearVerification();
  } catch (error) {
    showError(error);
  }
});

elements.verify.addEventListener('click', async () => {
  const bank_id = field('bank_id').value;
  const account_number = field('account_number').value;
  clearVerification();
  elements.verify.disabled = true;
  elements.message.textContent = '';
  try {
    const account = await request('verify', { bank_id, account_number });
    if (bank_id === field('bank_id').value && account_number === field('account_number').value && field('currency').value === 'NGN') {
      verifiedName = account.account_name;
      elements['account-name'].textContent = verifiedName;
    }
  } catch (error) {
    showError(error);
  } finally {
    elements.verify.disabled = false;
  }
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || pending) return;
  elements.message.textContent = '';
  if (field('currency').value === 'NGN' && !verifiedName) {
    showError(new Error('Verify the account first.'));
    return;
  }
  const body = Object.fromEntries(new FormData(form));
  if (!confirm(`Send ${body.amount} ${body.currency} to ${verifiedName || body.address}?`)) return;

  // Persist before sending: a failed response does not mean the payout failed.
  const submission = {
    reference: `demo_${crypto.randomUUID().replaceAll('-', '')}`,
    key: crypto.randomUUID(),
  };
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(submission));
  } catch {
    showError(new Error('Session storage is unavailable. Enable it before submitting.'));
    return;
  }
  pending = submission;
  busy = true;
  showPending();
  try {
    const payout = await request('payout', { ...body, ...pending, account_name: verifiedName });
    elements.output.textContent = JSON.stringify(payout, null, 2);
  } catch (error) {
    elements.output.textContent = error.message;
  } finally {
    busy = false;
  }
});

elements.status.addEventListener('click', async () => {
  if (!pending || busy) return;
  busy = true;
  elements.status.disabled = true;
  elements.message.textContent = '';
  try {
    const payout = await request(`status?reference=${encodeURIComponent(pending.reference)}`);
    elements.output.textContent = JSON.stringify(payout, null, 2);
  } catch (error) {
    showError(error);
  } finally {
    busy = false;
    elements.status.disabled = false;
  }
});

elements.new.addEventListener('click', () => {
  if (busy || !confirm('Have you resolved the previous payout? Starting another can send money again.')) return;
  sessionStorage.removeItem(storageKey);
  location.reload();
});

if (pending) {
  showPending();
  elements.output.textContent = 'Previous submission retained. Check its status before starting another payout.';
}
