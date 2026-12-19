const $ = id => document.getElementById(id);
const form = $('form');
const field = name => form.elements.namedItem(name);
let verified = '', busy = false, pending = JSON.parse(sessionStorage.getItem('withdrawal') || 'null');
async function api(path, body) {
  const response = await fetch('/api/' + path, body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {});
  const value = await response.json();
  if (!response.ok) throw Error(value.error?.message || 'Request failed');
  return value.data;
}
function error(e) { $('error').textContent = e.message; }
function showResult() { $('result').hidden = false; $('reference').textContent = `Reference: ${pending.reference}`; }
function resetVerification() { verified = ''; $('name').textContent = ''; $('confirmation').hidden = true; }
form.addEventListener('input', resetVerification);
field('currency').addEventListener('change', () => {
  const bank = field('currency').value === 'NGN';
  $('bank').hidden = $('bank').disabled = !bank;
  $('wallet').hidden = $('wallet').disabled = bank;
  resetVerification();
});
$('open').onclick = async () => {
  form.hidden = false;
  field('currency').focus();
  try {
    const data = await api('banks');
    field('bank_id').replaceChildren(new Option('Select a bank', ''), ...data.banks.map(b => new Option(b.name, b.id)));
  } catch(e) { error(e); }
};
$('verify').onclick = async () => {
  const bank_id = field('bank_id').value, account_number = field('account_number').value;
  $('verify').disabled = true;
  try {
    const data = await api('verify', {bank_id, account_number});
    if (bank_id === field('bank_id').value && account_number === field('account_number').value && field('currency').value === 'NGN') {
      verified = data.account_name; $('name').textContent = verified;
    }
  } catch(e) { error(e); } finally { $('verify').disabled = false; }
};
form.onsubmit = e => {
  e.preventDefault(); $('error').textContent = '';
  if (pending) return error(Error('Check the existing withdrawal status before starting another.'));
  if (field('currency').value === 'NGN' && !verified) return error(Error('Verify the bank account first.'));
  $('summary').textContent = `${field('amount').value} ${field('currency').value} → ${verified || field('address').value} (${verified ? field('account_number').value : field('network').value})`;
  $('confirmation').hidden = false; $('submit').focus();
};
$('edit').onclick = () => { $('confirmation').hidden = true; field('amount').focus(); };
$('submit').onclick = async () => {
  if (busy || pending) return;
  busy = true; $('submit').disabled = true;
  pending = {reference:'demo_' + crypto.randomUUID().replaceAll('-',''), key:crypto.randomUUID()};
  sessionStorage.setItem('withdrawal', JSON.stringify(pending)); showResult();
  form.hidden = $('confirmation').hidden = true;
  try {
    const body = Object.fromEntries(new FormData(form));
    const data = await api('payout', {...body, ...pending, account_name:verified});
    $('output').textContent = JSON.stringify(data, null, 2);
  } catch(e) { $('output').textContent = e.message; } finally { busy = false; }
};
$('status').onclick = async () => {
  if (!pending || busy) return;
  busy = true; $('status').disabled = true;
  try { $('output').textContent = JSON.stringify(await api('status?reference=' + encodeURIComponent(pending.reference)), null, 2); }
  catch(e) { error(e); } finally { busy = false; $('status').disabled = false; }
};
$('new').onclick = () => {
  if (busy || !confirm('Only start another withdrawal after resolving the previous reference. Continue?')) return;
  sessionStorage.removeItem('withdrawal'); location.reload();
};
if (pending) { showResult(); $('output').textContent = 'Previous submission retained. Check status before sending another withdrawal.'; }
