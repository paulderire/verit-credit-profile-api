const apiKeyInput = document.querySelector('#api-key');
const borrowerForm = document.querySelector('#borrower-form');
const lookupForm = document.querySelector('#lookup-form');
const transactionForm = document.querySelector('#transaction-form');
const typeInput = document.querySelector('#transaction-type');
const billPaidWrap = document.querySelector('#paid-on-time-wrap');
const billPaidInput = document.querySelector('#bill-paid-on-time');
const borrowerCard = document.querySelector('#borrower-card');
const profilePlaceholder = document.querySelector('#profile-placeholder');
const profileContent = document.querySelector('#profile-content');
const notice = document.querySelector('#notice');
const consentButton = document.querySelector('#consent-button');
const refreshButton = document.querySelector('#refresh-profile');
const accountForm = document.querySelector('#account-form');
const accountResult = document.querySelector('#account-result');
const transactionList = document.querySelector('#transaction-list');

let currentBorrower = null;
let noticeTimer;

apiKeyInput.value = sessionStorage.getItem('veritApiKey') || '';
document.querySelector('#occurred-on').value = new Date().toISOString().slice(0, 10);

apiKeyInput.addEventListener('input', () => {
  sessionStorage.setItem('veritApiKey', apiKeyInput.value);
});

function showNotice(message, isError = false) {
  window.clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.classList.toggle('error', isError);
  notice.classList.remove('hidden');
  noticeTimer = window.setTimeout(() => notice.classList.add('hidden'), 4200);
}

async function request(path, options = {}) {
  const headers = {
    'x-api-key': apiKeyInput.value.trim(),
    ...(options.body ? { 'content-type': 'application/json' } : {}),
    ...options.headers,
  };
  const response = await fetch(path, { ...options, headers });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
  return result;
}

function setBorrower(borrower) {
  currentBorrower = borrower;
  borrowerCard.replaceChildren();

  const name = document.createElement('strong');
  name.textContent = borrower.fullName;
  const id = document.createElement('span');
  id.textContent = borrower.id;
  borrowerCard.append(name, id);
  borrowerCard.classList.remove('hidden');
  document.querySelector('#borrower-id').value = borrower.id;
  loadProfile();
  loadTransactions();
}

async function loadTransactions() {
  if (!currentBorrower) return;
  try {
    const result = await request(`/api/borrowers/${encodeURIComponent(currentBorrower.id)}/transactions`);
    renderTransactions(result.items);
  } catch (error) { showNotice(error.message, true); }
}

function renderTransactions(items) {
  transactionList.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('span'); empty.className = 'factor-detail'; empty.textContent = 'No activity recorded yet.'; transactionList.append(empty); return;
  }
  for (const item of items) {
    const row = document.createElement('article'); row.className = 'transaction-item';
    const title = document.createElement('strong'); title.textContent = `${item.type} · ${item.category}`;
    const detail = document.createElement('span'); detail.textContent = `${item.occurredOn} · ${new Intl.NumberFormat('en-RW', { style: 'currency', currency: 'RWF', maximumFractionDigits: 0 }).format(Number(item.amount))}`;
    const actions = document.createElement('div'); actions.className = 'transaction-actions';
    const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Edit in form';
    edit.addEventListener('click', () => {
      transactionForm.elements.type.value = item.type;
      transactionForm.elements.amount.value = Number(item.amount);
      transactionForm.elements.category.value = item.category;
      transactionForm.elements.occurredOn.value = item.occurredOn;
      typeInput.dispatchEvent(new Event('change'));
      billPaidInput.checked = item.billPaidOnTime === true;
      transactionForm.dataset.editingId = item.id;
      transactionForm.querySelector('button[type="submit"]').innerHTML = 'Update transaction <span aria-hidden="true">→</span>';
      transactionForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showNotice('Transaction loaded into the form. Save to apply your edits.');
    });
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Delete';
    remove.addEventListener('click', async () => {
      try {
        await request(`/api/borrowers/${encodeURIComponent(currentBorrower.id)}/transactions/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        await Promise.all([loadTransactions(), loadProfile()]); showNotice('Transaction deleted.');
      } catch (error) { showNotice(error.message, true); }
    });
    actions.append(edit, remove); row.append(title, detail, actions); transactionList.append(row);
  }
}

document.querySelector('#register-account').addEventListener('click', async () => {
  const fields = new FormData(accountForm);
  try {
    const account = await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ fullName: fields.get('fullName'), email: fields.get('email'), password: fields.get('password'), role: fields.get('role') }) });
    accountResult.textContent = `Registered ${account.fullName} as ${account.role} (${account.email}).`;
    accountResult.classList.remove('hidden'); showNotice('Account registered. You can verify login now.');
  } catch (error) { showNotice(error.message, true); }
});

accountForm.addEventListener('submit', async (event) => {
  event.preventDefault(); const fields = new FormData(accountForm);
  try {
    const result = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: fields.get('email'), password: fields.get('password') }) });
    accountResult.textContent = `Verified ${result.user.fullName} · role: ${result.user.role}. ${result.message}`;
    accountResult.classList.remove('hidden'); showNotice('Credentials verified.');
  } catch (error) { showNotice(error.message, true); }
});

async function loadProfile() {
  if (!currentBorrower) return;
  try {
    const profile = await request(
      `/api/borrowers/${encodeURIComponent(currentBorrower.id)}/profile`,
    );
    renderProfile(profile);
  } catch (error) {
    showNotice(error.message, true);
  }
}

function resetTransactionForm() {
  transactionForm.reset();
  delete transactionForm.dataset.editingId;
  document.querySelector('#occurred-on').value = new Date().toISOString().slice(0, 10);
  billPaidWrap.classList.toggle('hidden', typeInput.value !== 'bill');
  billPaidInput.required = typeInput.value === 'bill';
  transactionForm.querySelector('button[type="submit"]').innerHTML = 'Save transaction <span aria-hidden="true">→</span>';
}

function renderProfile(profile) {
  const factors = profile.factors;
  const borrower = currentBorrower;
  document.querySelector('#profile-summary').textContent =
    `${borrower.fullName} · ${profile.periodMonths}-month view · ${borrower.id}`;

  const income = factors.incomeConsistency;
  document.querySelector('#income-value').textContent = income.status === 'insufficient_data'
    ? 'Not enough data'
    : `${income.monthsWithIncome} / ${income.monthsObserved} months`;
  document.querySelector('#income-detail').textContent = income.explanation;

  const bills = factors.billPaymentRegularity;
  document.querySelector('#bill-value').textContent = bills.onTimeRate === null
    ? 'Not available'
    : `${Math.round(bills.onTimeRate * 100)}% on time`;
  document.querySelector('#bill-detail').textContent = bills.explanation;

  const cashflow = factors.cashFlow;
  document.querySelector('#cashflow-value').textContent = new Intl.NumberFormat('en-RW', {
    style: 'currency',
    currency: 'RWF',
    maximumFractionDigits: 0,
  }).format(cashflow.netCashFlow);
  document.querySelector('#cashflow-detail').textContent = cashflow.explanation;

  document.querySelector('#consent-detail').textContent = borrower.sharingConsent
    ? 'Lender sharing is enabled'
    : 'Not granted — lenders cannot view this profile';
  consentButton.textContent = borrower.sharingConsent ? 'Withdraw consent' : 'Grant consent';
  profilePlaceholder.classList.add('hidden');
  profileContent.classList.remove('hidden');
}

borrowerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const fields = new FormData(borrowerForm);
  try {
    const borrower = await request('/api/borrowers', {
      method: 'POST',
      body: JSON.stringify({
        fullName: fields.get('fullName'),
        email: fields.get('email') || null,
      }),
    });
    borrowerForm.reset();
    setBorrower(borrower);
    showNotice('Borrower profile created.');
  } catch (error) {
    showNotice(error.message, true);
  }
});

lookupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const borrowerId = new FormData(lookupForm).get('borrowerId').trim();
  try {
    const borrower = await request(`/api/borrowers/${encodeURIComponent(borrowerId)}`);
    setBorrower(borrower);
    showNotice('Borrower profile opened.');
  } catch (error) {
    showNotice(error.message, true);
  }
});

typeInput.addEventListener('change', () => {
  const isBill = typeInput.value === 'bill';
  billPaidWrap.classList.toggle('hidden', !isBill);
  billPaidInput.required = isBill;
});

transactionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentBorrower) {
    showNotice('Create or open a borrower before adding transactions.', true);
    return;
  }

  const fields = new FormData(transactionForm);
  const type = fields.get('type');
  const transaction = {
    type,
    amount: Number(fields.get('amount')),
    category: fields.get('category'),
    occurredOn: fields.get('occurredOn'),
  };
  if (type === 'bill') transaction.billPaidOnTime = billPaidInput.checked;

  try {
    const editingId = transactionForm.dataset.editingId;
    const transactionUrl = `/api/borrowers/${encodeURIComponent(currentBorrower.id)}/transactions`;
    await request(
      editingId ? `${transactionUrl}/${encodeURIComponent(editingId)}` : transactionUrl,
      { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(transaction) },
    );
    delete transactionForm.dataset.editingId;
    transactionForm.querySelector('button[type="submit"]').innerHTML = 'Save transaction <span aria-hidden="true">→</span>';
    resetTransactionForm();
    await loadProfile();
    await loadTransactions();
    showNotice('Transaction saved and profile refreshed.');
  } catch (error) {
    showNotice(error.message, true);
  }
});

consentButton.addEventListener('click', async () => {
  if (!currentBorrower) return;
  try {
    const result = await request(
      `/api/borrowers/${encodeURIComponent(currentBorrower.id)}/consent`,
      {
        method: 'PATCH',
        body: JSON.stringify({ sharingConsent: !currentBorrower.sharingConsent }),
      },
    );
    currentBorrower.sharingConsent = result.sharingConsent;
    document.querySelector('#consent-detail').textContent = result.sharingConsent
      ? 'Lender sharing is enabled'
      : 'Not granted — lenders cannot view this profile';
    consentButton.textContent = result.sharingConsent ? 'Withdraw consent' : 'Grant consent';
    showNotice(result.sharingConsent ? 'Lender sharing consent granted.' : 'Lender sharing consent withdrawn.');
  } catch (error) {
    showNotice(error.message, true);
  }
});

refreshButton.addEventListener('click', loadProfile);
document.querySelector('#refresh-transactions').addEventListener('click', loadTransactions);
