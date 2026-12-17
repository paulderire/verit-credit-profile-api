const $ = (id) => document.getElementById(id);
const visible = (id, show) => $(id).classList.toggle('hidden', !show);
const money = new Intl.NumberFormat('en-RW', { style: 'currency', currency: 'RWF', maximumFractionDigits: 2 });
const sourceNames = {
  manual: 'Manual entries',
  bank: 'Bank account',
  mobile_money: 'Mobile money',
  regular_payments: 'Regular payments',
};
let session = null;
let activeId = '';
let selection = 0;
let previewRevision = 0;
let fullProfile = null;
let previewActive = false;
let noticeTimer;

function notify(message, error = false) {
  clearTimeout(noticeTimer);
  $('notice').textContent = message;
  $('notice').classList.toggle('error', error);
  visible('notice', true);
  noticeTimer = setTimeout(() => visible('notice', false), 6500);
}

async function request(path, method = 'GET', body) {
  const signedIn = session;
  const headers = body === undefined ? {} : { 'Content-Type': 'application/json' };
  if (signedIn) headers.Authorization = `Bearer ${signedIn.token}`;
  const response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = response.status === 204 ? null : await response.json();
  if (response.status === 401 && signedIn && signedIn === session) {
    setSession(null);
    throw new Error('Your session expired. Sign in again.');
  }
  if (!response.ok) throw new Error(data?.error || `Request failed (${response.status}).`);
  return data;
}

function handleForm(id, handler) {
  $(id).addEventListener('submit', async (event) => {
    event.preventDefault();
    visible('notice', false);
    const submit = event.currentTarget.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await handler(new FormData(event.currentTarget));
    } catch (error) {
      notify(error.message, true);
    } finally {
      submit.disabled = false;
    }
  });
}

function action(label, handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button-light';
  button.textContent = label;
  button.addEventListener('click', async () => {
    button.disabled = true;
    try { await handler(); } catch (error) { notify(error.message, true); }
    finally { button.disabled = false; }
  });
  return button;
}

function transactionFields() {
  visible('paid-on-time-wrap', $('transaction-type').value === 'bill');
}

function resetTransaction() {
  $('transaction-form').reset();
  delete $('transaction-form').dataset.editingId;
  $('occurred-on').value = new Date().toISOString().slice(0, 10);
  visible('cancel-edit', false);
  transactionFields();
}

function setSession(value) {
  session = value;
  $('session-label').textContent = value ? `${value.user.fullName} · ${value.user.role}` : '';
  visible('sign-out', Boolean(value));
  visible('account-panel', !value);
  visible('borrower-tools', value?.user.role === 'borrower');
  visible('lender-panel', value?.user.role === 'lender');
  selectProfile('');
  $('active-borrower').replaceChildren();
  $('account-form').reset();
  $('borrower-form').reset();
  $('lender-form').reset();
  $('lender-shares').replaceChildren();
  visible('notice', false);
}

function selectProfile(id) {
  selection += 1;
  activeId = id;
  previewRevision += 1;
  fullProfile = null;
  previewActive = false;
  for (const panel of ['import-panel', 'consent-panel', 'transaction-panel']) visible(panel, Boolean(id));
  visible('profile-content', false);
  $('share-list').replaceChildren();
  $('transaction-list').replaceChildren();
  $('consent-form').reset();
  $('import-form').reset();
  resetTransaction();
}

function borrowerPath(id = activeId) {
  return `/api/borrowers/${encodeURIComponent(id)}`;
}

async function loadBorrowers(preferred) {
  const signedIn = session;
  const { items } = await request('/api/borrowers');
  if (signedIn !== session) return;
  const picker = $('active-borrower');
  picker.replaceChildren(new Option('Select a profile', ''));
  for (const profile of items) {
    picker.add(new Option(`${profile.fullName} · ${profile.profileType} · #${profile.id}`, profile.id));
  }
  picker.value = preferred || items[0]?.id || '';
  selectProfile(picker.value);
  if (activeId) await refreshBorrower();
}

function renderProfile(profile, preview = false) {
  visible('preview-banner', preview);
  const { factors, coverage } = profile;
  $('profile-name-display').textContent = profile.fullName;
  $('profile-summary').textContent = `Profile #${profile.borrowerId} · ${profile.profileType} · ${profile.period.start} to ${profile.period.end}`;
  const allowed = profile.includedSources.map((source) => sourceNames[source]).join(', ');
  const counts = coverage.sources.map(({ source, count }) => `${sourceNames[source]} (${count})`).join(', ');
  $('profile-coverage').textContent = `${coverage.transactionCount} recorded transactions across ${coverage.monthsWithActivity} months. Included sources: ${allowed}.${counts ? ` Records: ${counts}.` : ''}`;
  $('income-value').textContent = `${factors.incomeConsistency.monthsWithIncome} of ${profile.periodMonths} months`;
  $('income-detail').textContent = factors.incomeConsistency.explanation;
  const bills = factors.billPaymentRegularity;
  $('bill-value').textContent = bills.onTimeRate === null ? 'No bill records' : `${Math.round(bills.onTimeRate * 100)}% on time`;
  $('bill-detail').textContent = bills.explanation;
  $('cashflow-value').textContent = coverage.transactionCount ? money.format(factors.cashFlow.netCashFlow) : 'No activity';
  $('cashflow-detail').textContent = factors.cashFlow.explanation;
  $('stability-detail').textContent = factors.cashFlowStability.explanation;
  $('monthly-activity').replaceChildren();
  for (const month of factors.cashFlowStability.months) {
    const row = $('monthly-activity').insertRow();
    row.insertCell().textContent = month.month + (month.partial ? ' (to date)' : '');
    row.insertCell().textContent = month.records;
    row.insertCell().textContent = month.netCashFlow === null ? 'No records' : money.format(month.netCashFlow);
  }
  visible('profile-content', true);
}

function renderShares(items) {
  const list = $('share-list');
  list.replaceChildren();
  if (!items.length) list.textContent = 'No active lender shares.';
  for (const share of items) {
    const row = document.createElement('article');
    row.className = 'transaction-item';
    const label = document.createElement('strong');
    label.textContent = `${share.lenderEmail} · ${share.sources.map((source) => sourceNames[source]).join(', ')}`;
    row.append(label, action('Withdraw', async () => {
      await request(`${borrowerPath()}/consent`, 'PATCH', { lenderEmail: share.lenderEmail, sharingConsent: false });
      await refreshBorrower();
      notify('Consent withdrawn.');
    }));
    list.append(row);
  }
}

function renderTransactions(items) {
  const list = $('transaction-list');
  list.replaceChildren();
  if (!items.length) list.textContent = 'No activity recorded.';
  for (const item of items) {
    const row = document.createElement('article');
    row.className = 'transaction-item';
    const label = document.createElement('strong');
    label.textContent = `${item.type} · ${item.category}`;
    const detail = document.createElement('span');
    detail.textContent = `${money.format(item.amount)} · ${item.occurredOn.slice(0, 10)} · ${sourceNames[item.source]}`;
    const actions = document.createElement('div');
    actions.className = 'transaction-actions';
    actions.append(action('Edit', () => {
      $('transaction-form').dataset.editingId = item.id;
      $('transaction-type').value = item.type;
      $('amount').value = item.amount;
      $('category').value = item.category;
      $('occurred-on').value = item.occurredOn.slice(0, 10);
      $('bill-paid-on-time').checked = item.billPaidOnTime;
      transactionFields();
      visible('cancel-edit', true);
      $('transaction-type').focus();
    }), action('Delete', async () => {
      if (!window.confirm('Delete this transaction?')) return;
      await request(`${borrowerPath()}/transactions/${item.id}`, 'DELETE');
      if ($('transaction-form').dataset.editingId === item.id) resetTransaction();
      await refreshBorrower();
    }));
    row.append(label, detail, actions);
    list.append(row);
  }
}

async function refreshBorrower() {
  if (!activeId) return;
  const revision = ++selection;
  previewRevision += 1;
  previewActive = false;
  const path = borrowerPath();
  const [profile, shares, transactions] = await Promise.all([
    request(`${path}/profile`),
    request(`${path}/shares`),
    request(`${path}/transactions`),
  ]);
  if (revision !== selection) return;
  fullProfile = profile;
  if (!previewActive) renderProfile(profile);
  renderShares(shares.items);
  renderTransactions(transactions.items);
}

handleForm('register-form', async (data) => {
  await request('/api/auth/register', 'POST', Object.fromEntries(data));
  $('register-form').reset();
  $('account-email').value = data.get('email');
  $('account-password').focus();
  notify('Account created. Sign in to continue.');
});

handleForm('account-form', async (data) => {
  const result = await request('/api/auth/login', 'POST', Object.fromEntries(data));
  setSession(result);
  if (result.user.role === 'borrower') await loadBorrowers();
  if (result.user.role === 'lender') await refreshLender();
});

$('sign-out').addEventListener('click', () => setSession(null));
$('active-borrower').addEventListener('change', async (event) => {
  selectProfile(event.target.value);
  try { await refreshBorrower(); } catch (error) { notify(error.message, true); }
});
$('transaction-type').addEventListener('change', transactionFields);
$('cancel-edit').addEventListener('click', resetTransaction);

handleForm('borrower-form', async (data) => {
  const profile = await request('/api/borrowers', 'POST', Object.fromEntries(data));
  $('borrower-form').reset();
  if (session?.user.role === 'borrower') await loadBorrowers(profile.id);
});

handleForm('transaction-form', async (data) => {
  const { type, category, occurredOn, amount } = Object.fromEntries(data);
  const body = { type, category, occurredOn, amount: Number(amount) };
  if (type === 'bill') body.billPaidOnTime = $('bill-paid-on-time').checked;
  const editId = $('transaction-form').dataset.editingId;
  const path = `${borrowerPath()}/transactions`;
  await request(editId ? `${path}/${editId}` : path, editId ? 'PATCH' : 'POST', body);
  resetTransaction();
  await refreshBorrower();
  notify('Transaction saved.');
});

handleForm('import-form', async (data) => {
  const file = data.get('statement');
  if (!file.size || file.size > 240 * 1024) throw new Error('Choose a CSV file under 240 KB.');
  const path = borrowerPath();
  const result = await request(`${path}/imports`, 'POST', { source: data.get('source'), csv: await file.text() });
  await refreshBorrower();
  notify(`${result.imported} imported. ${result.skipped} duplicate references skipped.`);
});

$('download-sample').addEventListener('click', () => {
  const now = new Date();
  const rows = ['reference,type,amount,category,occurredOn,billPaidOnTime'];
  for (let offset = 2; offset >= 0; offset -= 1) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1)).toISOString().slice(0, 10);
    rows.push(`sample-income-${day},income,410000,sales,${day},`);
    rows.push(`sample-bill-${day},bill,65000,utilities,${day},${offset !== 1}`);
  }
  const url = URL.createObjectURL(new Blob([rows.join('\n') + '\n'], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'verit-sample.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

handleForm('consent-form', async (data) => {
  const lenderEmail = data.get('lenderEmail');
  await request(`${borrowerPath()}/consent`, 'PATCH', { lenderEmail, sharingConsent: true, sources: data.getAll('sources') });
  await refreshBorrower();
  notify(`Consent saved for profile #${activeId}.`);
});

function showFullProfile() {
  previewActive = false;
  previewRevision += 1;
  if (fullProfile) renderProfile(fullProfile);
  else visible('profile-content', false);
}

$('consent-form').addEventListener('change', (event) => {
  if (event.target.name === 'sources') showFullProfile();
});
$('close-preview').addEventListener('click', () => {
  showFullProfile();
  $('preview-consent').focus();
});
$('preview-consent').addEventListener('click', async () => {
  visible('notice', false);
  const sources = new FormData($('consent-form')).getAll('sources');
  if (!sources.length) {
    notify('Choose at least one source to preview.', true);
    return;
  }
  const revision = ++previewRevision;
  previewActive = true;
  const query = new URLSearchParams(sources.map((source) => ['source', source]));
  try {
    const profile = await request(`${borrowerPath()}/profile?${query}`);
    if (revision !== previewRevision) return;
    renderProfile(profile, true);
    $('profile-name-display').focus();
  } catch (error) {
    if (revision === previewRevision) showFullProfile();
    notify(error.message, true);
  }
});

async function openLenderProfile(id) {
  visible('notice', false);
  const revision = ++selection;
  visible('profile-content', false);
  const profile = await request(`/api/lender/borrowers/${encodeURIComponent(id)}/profile`);
  if (revision === selection) {
    renderProfile(profile);
    $('profile-name-display').focus();
  }
}

async function refreshLender() {
  const revision = ++selection;
  visible('profile-content', false);
  const list = $('lender-shares');
  list.replaceChildren();
  const { items } = await request('/api/lender/borrowers');
  if (revision !== selection) return;
  if (!items.length) list.textContent = 'No profiles have been shared with you.';
  for (const item of items) {
    const row = document.createElement('article');
    row.className = 'transaction-item';
    const label = document.createElement('strong');
    label.textContent = item.fullName;
    const detail = document.createElement('span');
    detail.textContent = `#${item.borrowerId} · ${item.profileType} · ${item.includedSources.map((source) => sourceNames[source]).join(', ')}`;
    const controls = document.createElement('div');
    controls.className = 'transaction-actions';
    controls.append(action('Review profile', () => openLenderProfile(item.borrowerId)));
    row.append(label, detail, controls);
    list.append(row);
  }
}

$('refresh-lender').addEventListener('click', async () => {
  try { await refreshLender(); } catch (error) { notify(error.message, true); }
});
handleForm('lender-form', (data) => openLenderProfile(data.get('borrowerId')));
