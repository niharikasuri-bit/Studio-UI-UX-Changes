/* ==========================================================
   Manage Payment — Studio Prototype (same dashboard as Notifications / Checklists)
   Route: #/module/<id>/payments. One list per module.
   Fields follow the process-flow payment popup: fee type (Fixed / Calculated / Amount entered by the user),
   currency + amount or range, host endpoint + method, payment modes (Online + integration / Offline), next step.
   ========================================================== */
(() => {
  // opened view only from a template: show the template's own sample content, never the person's saved data
  const tplView = () => { try { return document.body.classList.contains('view-mode') && /^tpl:/.test(sessionStorage.getItem('studio-view-mode') || ''); } catch (e) { return false; } };
  const S = window.Studio, { esc } = S;
  const $ = id => document.getElementById(id);
  const KEY = 'studio-prototype.payments.v1';
  const STATES = ['Pending for Verification', 'Pending for Field Inspect', 'Payment Stage 1 - Paid', 'Approved',
                  'Manual Expired', 'Terminated', 'Auto Expired', 'Due for Renewal'];
  const FEES = { FIXED: 'Fixed amount', CALC: 'Calculated amount', USER: 'Range amount' };   // process-flow PAY_FEES
  const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'KES', 'NGN'];
  const SYMBOL = { INR: '₹', USD: '$', EUR: '€', GBP: '£', KES: 'KSh ', NGN: '₦' };
  const GATEWAYS = ['PayGov', 'Razorpay', 'Paytm'];
  const AFTER = { PROCESS: ['Continue to the next state', 'The process flow continues to the next state.'],
                  TERMINATE: ['End the process flow', 'The process flow ends. There are no more steps.'] };
  let store = {};
  try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };
  let uid = 0; const nid = () => 'p' + Date.now().toString(36) + (uid++);
  const seed = () => [
    { id: nid(), name: 'Payment 1', feeName: 'Standard Renewal Fee', state: 'Due for Renewal', fee: 'FIXED', currency: 'INR', amount: '500', min: '', max: '', endpoint: '', method: 'POST',
      online: true, gateway: 'Razorpay', offline: true, after: 'PROCESS' },
    { id: nid(), name: 'Payment 2', feeName: 'Field Inspection Fee', state: 'Pending for Field Inspect', fee: 'CALC', currency: 'INR', amount: '', min: '', max: '',
      endpoint: 'https://api.example.gov/fees/inspection', method: 'POST', online: true, gateway: 'PayGov', offline: false, after: 'PROCESS' },
  ];
  const I = {
    back: '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
    guides: '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="6" y="3" width="15" height="15" rx="2"/><path d="M3 7v12a2 2 0 0 0 2 2h12"/><path d="m11 8 5 3-5 3z"/></svg>',
    plusW: '<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    search: '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    pencil: '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>',
    pencilL: '<svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>',
    copy: '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>',
    trash: '<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };
  const capWords = t => String(t || '').trim().replace(/(^|\s)(\S)/g, (m, sp, ch) => sp + ch.toUpperCase());   // fee names: each word starts with a capital
  const feeNameOf = p => capWords(p.feeName);   // exactly the name they gave (no made-up name for older payments)
  const withFee = p => feeNameOf(p) ? `${p.name} - ${feeNameOf(p)}` : p.name;
  const opts = (list, cur, all) => (all ? `<option value="">${all}</option>` : '') + list.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const money = (c, a) => `${SYMBOL[c] || c + ' '}${Number(a).toLocaleString('en-IN')}`;
  const FEE_KIND = { FIXED: 'Fixed fee', CALC: 'Formula', USER: 'Entered by applicant' };
  const feeText = p => p.fee === 'FIXED' ? money(p.currency, p.amount || 0)
    : p.fee === 'USER' ? `${money(p.currency, p.min || 0)} – ${money(p.currency, p.max || 0)}` : 'Set by fee API';
  const modesText = p => [p.online && `Online (${p.gateway || 'no integration'})`, p.offline && 'Offline'].filter(Boolean).join(', ') || '—';
  // One short line for the card — never the full setup
  function summary(p) {
    const fee = p.fee === 'FIXED' ? `${money(p.currency, p.amount || 0)} fixed fee`
      : p.fee === 'CALC' ? 'Fee calculated by an external service'
      : `Applicant enters ${money(p.currency, p.min || 0)} to ${money(p.currency, p.max || 0)}`;
    const modes = [p.online && `online${p.gateway ? ` (${p.gateway})` : ''}`, p.offline && 'offline'].filter(Boolean).join(' or ');
    return `${fee} · Pay ${modes || '—'} · ${p.after === 'TERMINATE' ? 'Ends the process flow after payment' : 'Continues to the next state after payment'}`;
  }

  const view = $('view-payments');
  view.innerHTML = `
    <div class="subbar">
      <button type="button" class="btn btn-secondary">${I.guides} Tutorials and Guides</button>
    </div>
    <main class="content nt-main">
      <div class="roles-head">
        <h1 class="page-title" id="py-title" tabindex="-1">Payment</h1>
        <button type="button" class="btn btn-primary roles-new" id="py-new" aria-haspopup="dialog">${I.plusW} Create Payment</button>
      </div>
      <section class="section nt-filters" aria-label="Filter payments">
        <div class="nt-filter">
          <label class="nt-label" for="py-search">Search payments by payment or fee name</label>
          <div class="nt-search"><input class="input" id="py-search" type="search" autocomplete="off" aria-describedby="py-count"><span class="rs-ico" aria-hidden="true">${I.search}</span></div>
        </div>
        <div class="nt-filter">
          <label class="nt-label" for="py-state">Process flow state</label>
          <select class="input pf-select nt-select" id="py-state">${opts(STATES.map(s => [s, s]), '', 'All states')}</select>
        </div>
        <div class="nt-filter">
          <label class="nt-label" for="py-fee">Fee type</label>
          <select class="input pf-select nt-select" id="py-fee">${opts(Object.entries(FEES), '', 'All fee types')}</select>
        </div>
        <button type="button" class="btn btn-secondary nt-clear nt-clear-btn" id="py-clear" data-clear-filters disabled>Clear Search</button>
      </section>
      <div class="nt-results" id="py-results" hidden><p class="nt-count" id="py-count" role="status"></p></div>
      <ul class="nt-list" id="py-list" aria-label="Payments"></ul>
      ${S.emptyState({ id: 'py-empty', ctaId: 'py-empty-new', ctaLabel: 'Create Payment' })}
    </main>

    <dialog class="modal ntw pyw" id="py-dialog" aria-labelledby="pyw-title-after">
      <form id="py-form" novalidate>
        <div class="ntw-body" id="pyw-body">
          <button type="button" class="icon-btn ntw-close" data-close aria-label="Close">${I.close}</button>
          <div class="ntw-bars-wrap" id="pyw-bars-wrap"><span class="sr-only" id="pyw-step-text"></span><span class="ntw-bars" id="pyw-bars" aria-hidden="true"></span></div>
          <section data-step="how" hidden>
            <div class="ntw-head ntw-head--step"><h2 class="ntw-title" id="pyw-title-how">How would you like to set the fee for this payment?</h2>
            <p class="ntw-desc">Pick a starting point for setting the fee for this payment.</p></div>
            <fieldset class="ntw-tiles"><legend class="sr-only">How to set the fee</legend>
              <label class="ntw-tile"><input type="radio" name="pyw-how" value="existing">
                <span class="ntw-tile-ico" aria-hidden="true"><svg viewBox="0 -960 960 960" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M560-440q-50 0-85-35t-35-85q0-50 35-85t85-35q50 0 85 35t35 85q0 50-35 85t-85 35ZM280-320q-33 0-56.5-23.5T200-400v-320q0-33 23.5-56.5T280-800h560q33 0 56.5 23.5T920-720v320q0 33-23.5 56.5T840-320H280Zm80-80h400q0-33 23.5-56.5T840-480v-160q-33 0-56.5-23.5T760-720H360q0 33-23.5 56.5T280-640v160q33 0 56.5 23.5T360-400Zm440 240H120q-33 0-56.5-23.5T40-240v-440h80v440h680v80ZM280-400v-320 320Z"/></svg></span>
                <span class="ntw-tile-title">Use a fee from an existing payment</span><span class="ntw-tile-text">Reuse the fee amount of a payment you already created.</span></label>
              <label class="ntw-tile"><input type="radio" name="pyw-how" value="scratch">
                <span class="ntw-tile-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24"><rect x="3" y="3" width="18" height="18" rx="3" fill="currentColor"/><path d="M12 8v8M8 12h8" fill="none" class="ntw-ico-cut" stroke-width="2" stroke-linecap="round"/></svg></span>
                <span class="ntw-tile-title">Create from scratch</span><span class="ntw-tile-text">Set up a new fee amount and payment mode for this payment.</span></label>
            </fieldset>
            <p class="error" id="pyw-err-how" hidden>Select how you would like to set the fee.</p>
          </section>
          <section data-step="pick" hidden>
            <div class="ntw-head ntw-head--step"><h2 class="ntw-title" id="pyw-title-pick">Select Fee</h2>
            <p class="ntw-desc">Select the fee you want to use for this payment.</p></div>
            <div class="nt-search ntw-search"><label class="sr-only" for="pyw-q">Search fees</label><input class="input" id="pyw-q" type="search" autocomplete="off" aria-controls="pyw-pick"><span class="rs-ico" aria-hidden="true">${I.search}</span></div>
            <p class="sr-only" id="pyw-pick-count" role="status"></p>
            <div class="ntw-pick" id="pyw-pick" role="radiogroup" aria-labelledby="pyw-title-pick" aria-describedby="pyw-err-pick"></div>
            <p class="ntw-none" id="pyw-pick-none" hidden>No fees match your search.</p>
            <p class="error" id="pyw-err-pick" hidden>Select a fee.</p>
          </section>
          <section data-step="after" hidden>
            <!-- Studio only: the state is chosen here too (the process flow already knows it, so its step 1 keeps the original title) -->
            <div class="ntw-head ntw-head--step"><h2 class="ntw-title" id="pyw-title-after">Connect Payment to Process Flow</h2>
            <p class="ntw-desc">Choose the state that collects this payment and what happens once it is paid.</p></div>
            <!-- same left/right grey boxes as Set Up Payment -->
            <div class="ntw-fields pyw-fields">
              <div class="ntw-box"><div class="ntw-row">
                <div class="ntw-label pyw-lab"><label for="pyw-state">Process flow state&nbsp;<span class="req" aria-hidden="true">*</span></label></div>
                <div class="ntw-control"><select class="input" id="pyw-state" data-k="state" aria-describedby="pyw-err-state"></select>
                  <p class="error" id="pyw-err-state" hidden>Select a process flow state.</p></div>
              </div></div>
              <div class="ntw-box"><div class="ntw-row">
                <div class="ntw-label pyw-lab"><span id="pyw-after-l">Next step after payment&nbsp;<span class="req" aria-hidden="true">*</span></span></div>
                <div class="ntw-control">
                  <div class="pay-modes" role="radiogroup" aria-labelledby="pyw-after-l" aria-describedby="pyw-err-after">${Object.entries(AFTER).map(([v, [t, d]]) => `
                    <label class="ntw-radio"><input type="radio" name="pyw-after" value="${v}" data-k="after"><span class="ntw-rdot" aria-hidden="true"></span><span><span class="ntw-rlabel">${t}</span><span class="ntw-rtext">${d}</span></span></label>`).join('')}
                  </div>
                  <p class="error" id="pyw-err-after" hidden>Select what happens after payment.</p>
                </div>
              </div></div>
            </div>
          </section>
          <section data-step="fee" hidden>
            <div class="ntw-head ntw-head--step"><h2 class="ntw-title" id="pyw-title-fee">Set Up Payment</h2>
            <p class="ntw-desc">Choose how the fee amount is worked out and how people can pay the fee at this state.</p></div>
            <div class="ntw-fields pyw-fields"><div id="pyw-fields-fee"></div><div id="pyw-fields-pay"></div></div>
          </section>
        </div>
        <div class="ntw-foot">
          <button type="button" class="btn btn-secondary" id="pyw-back">Cancel</button>
          <button type="submit" class="btn btn-primary" id="py-submit">Next</button>
        </div>
      </form>
    </dialog>

    <dialog class="modal pfc" id="py-confirm" aria-labelledby="pyc-title" aria-describedby="pyc-desc">
      <div class="pfc-icon" aria-hidden="true"><svg viewBox="0 0 48 44" width="48" height="48"><path d="M24 2L46 42H2z" fill="#B91900"/><rect x="21.5" y="15" width="5" height="15" rx="1.5" fill="#fff"/><circle cx="24" cy="35.5" r="2.8" fill="#fff"/></svg></div>
      <h2 class="pfc-title" id="pyc-title"></h2>
      <p class="pfc-desc" id="pyc-desc"></p>
      <div class="pfc-actions">
        <button type="button" class="btn btn-secondary" data-close id="pyc-cancel">Cancel</button>
        <button type="button" class="btn btn-primary" id="pyc-ok">Delete</button>
      </div>
    </dialog>`;

  let mod = null, list = [];
  const f = { q: '', state: '', fee: '' };
  function render() {
    const qq = f.q.trim().toLowerCase();
    const shown = list.filter(p => (!qq || p.name.toLowerCase().includes(qq) || feeNameOf(p).toLowerCase().includes(qq)) && (!f.state || p.state === f.state) && (!f.fee || p.fee === f.fee));
    $('py-list').innerHTML = shown.map(p => `
      <li class="nt-card">
        <div class="nt-body">
          <h2 class="nt-name" id="py-n-${p.id}">${esc(withFee(p))}</h2>
          <ul class="nt-tags" aria-label="Details">
            <li class="nt-tag nt-tag-state">${esc(p.state)}</li>
            <li class="nt-tag nt-tag-type">${FEES[p.fee]}</li>
          </ul>
          <dl class="py-facts">
            <div class="py-fact-amount"><dt>Fee amount</dt><dd>${esc(feeText(p))}</dd></div>
            <div><dt>Payment mode</dt><dd>${[p.online && 'Online', p.offline && 'Offline'].filter(Boolean).join(', ') || '—'}</dd></div>
            <div><dt>Payment integration</dt><dd>${p.online && p.gateway ? esc(p.gateway) : '<span aria-hidden="true">-</span><span class="sr-only">None</span>'}</dd></div>
          </dl>
        </div>
        <div class="nt-foot">
          <button type="button" class="nt-del" data-del="${p.id}" aria-describedby="py-n-${p.id}" aria-haspopup="dialog">${I.trash} Delete</button>
          <span class="nt-right">
            <button type="button" class="btn btn-secondary nt-act" data-edit="${p.id}" aria-describedby="py-n-${p.id}" aria-haspopup="dialog">${I.pencil} Edit</button>
          </span>
        </div>
      </li>`).join('');
    $('py-empty').hidden = shown.length > 0;
    document.querySelector('.nt-filters[aria-label="Filter payments"]').hidden = !list.length;   // nothing created yet → no search/filters
    $('py-new').hidden = !list.length;   // nothing created yet → only the empty-state CTA
    if (!shown.length) list.length
      ? S.setEmpty($('py-empty'), false, 'No results found', 'Nothing matches your search or filters. Check the spelling, or change the filters.')
      : S.setEmpty($('py-empty'), true, 'Payment yet to be created', 'Create payments to collect fees from applicants as they move through the process flow.');
    $('py-count').textContent = (qq || f.state || f.fee) ? `${shown.length} payment${shown.length === 1 ? '' : 's'} found.` : '';
    $('py-results').hidden = !(qq || f.state || f.fee);
    $('py-clear').disabled = !(qq || f.state || f.fee);
  }
  $('py-search').addEventListener('input', e => { f.q = e.target.value; render(); });
  $('py-state').addEventListener('change', e => { f.state = e.target.value; render(); });
  $('py-fee').addEventListener('change', e => { f.fee = e.target.value; render(); });
  const persist = () => { store[mod.id] = list; save(); };

  /* ---------- Confirm ---------- */
  const conf = $('py-confirm'); let confOk = null, confBack = null;
  function confirmPF({ title, desc, cta, onOk, back }) {
    $('pyc-title').textContent = title; $('pyc-desc').innerHTML = desc; $('pyc-ok').textContent = cta;
    confOk = onOk; confBack = back || null; conf.showModal(); $('pyc-cancel').focus();
  }
  $('pyc-ok').addEventListener('click', () => { const f2 = confOk; confOk = null; conf.close(); f2 && f2(); });
  conf.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => conf.close()));
  conf.addEventListener('click', e => { if (e.target === conf) conf.close(); });
  conf.addEventListener('close', () => { if (confOk === null) return; confOk = null; confBack && document.contains(confBack) && confBack.focus(); });
  const LINKED = 'This payment is linked to a process flow state. Any change you make here will also be changed in the process flow.';

  /* ---------- Editor = process-flow payment popup ----------
       Steps: next step after payment → [how to create →] Set Up Fee → Set Up Payment Mode. Edit opens on Set Up Fee.
       Studio adds Payment name + Process flow state at the top of step 2 (in the process flow the state is known). */
  const dlg = $('py-dialog'); let D = null, opener = null, errs = {};
  const nextName = () => { let k = list.length + 1; while (list.some(x => x.name === `Payment ${k}`)) k++; return `Payment ${k}`; };
  const tipHTML = (id, label, text) => `<span class="tip"><button type="button" class="tip-btn" aria-label="About ${label}" aria-describedby="${id}"><svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg></button><span class="tip-bubble" role="tooltip" id="${id}">${text}</span></span>`;
  const errP = k => `<p class="error" id="pyw-err-${k}"${errs[k] ? '' : ' hidden'}>${errs[k] || ''}</p>`;
  const inv = k => errs[k] ? ` aria-invalid="true" aria-describedby="pyw-err-${k}"` : ` aria-describedby="pyw-err-${k}"`;
  const row = (labelHTML, inner) => `<div class="ntw-row"><div class="ntw-label pyw-lab">${labelHTML}</div><div class="ntw-control">${inner}</div></div>`;
  const lab = (forId, t) => `<label for="${forId}">${t} <span class="req" aria-hidden="true">*</span></label>`;
  const rupee = (id, k, ph) => `<div class="pay-amount"><span class="pay-amount__prefix" aria-hidden="true">₹</span><input class="input" id="${id}" type="text" inputmode="decimal" placeholder="${ph}" data-k="${k}" value="${esc(D.draft[k] || '')}" autocomplete="off"${inv(k)}></div>${errP(k)}`;
  function fields() {
    const d = D.draft;
    let h = '';   // the process flow state is asked on step 1
    // fee taken from an existing payment: pick the payment here (step 3), then its fee shows read-only;
    // payment mode + next step stay editable
    if (d.presetFrom) {
      // read-only (grey); no note — the fee simply can't be edited
      const ro = (id, t, v) => row(`<label for="${id}">${t}</label>`, `<input class="input pyw-locked" id="${id}" type="text" value="${esc(v)}" readonly>`);
      h += `<div class="ntw-box">
        ${d.presetFrom ? `${row(lab('pyw-feename', 'Fee name'), `<input class="input" id="pyw-feename" type="text" placeholder="Enter fee name" data-k="feeName" value="${esc(d.feeName || '')}" autocomplete="off"${inv('feeName')}>${errP('feeName')}`)}${ro('pyw-fee', 'Fee', FEES[d.fee])}
        ${d.fee === 'FIXED' ? ro('pyw-amount', 'Fee amount', money('INR', d.amount || 0)) : ''}
        ${d.fee === 'USER' ? ro('pyw-min', 'Minimum amount', money('INR', d.min || 0)) + ro('pyw-max', 'Maximum amount', money('INR', d.max || 0)) : ''}
        ${d.fee === 'CALC' ? ro('pyw-endpoint', 'Host endpoint', d.endpoint) + ro('pyw-method', 'Method type', d.method) : ''}` : ''}
      </div>`;
    } else
    h += `<div class="ntw-box">
        ${row(lab('pyw-feename', 'Fee name'), `<input class="input" id="pyw-feename" type="text" placeholder="Enter fee name" data-k="feeName" value="${esc(d.feeName || '')}" autocomplete="off"${inv('feeName')}>${errP('feeName')}`)}
        ${row(`${lab('pyw-fee', 'Fee')}${tipHTML('pyw-tip-fee', 'fee', 'The fee is the amount people pay at this state.')}`, `<select class="input" id="pyw-fee" data-k="fee"${inv('fee')}>${opts(Object.entries(FEES), d.fee, 'Select fee type')}</select>${errP('fee')}`)}
        ${d.fee === 'FIXED' ? row(lab('pyw-amount', 'Fee amount'), rupee('pyw-amount', 'amount', 'Enter fee amount')) : ''}
        ${d.fee === 'USER' ? row(lab('pyw-min', 'Minimum amount'), rupee('pyw-min', 'min', 'Enter minimum amount')) + row(lab('pyw-max', 'Maximum amount'), rupee('pyw-max', 'max', 'Enter maximum amount')) : ''}
        ${d.fee === 'CALC' ? row(lab('pyw-endpoint', 'Host endpoint'), `<input class="input" id="pyw-endpoint" type="text" placeholder="Enter host endpoint" data-k="endpoint" value="${esc(d.endpoint)}" autocomplete="off"${inv('endpoint')}>${errP('endpoint')}`)
          + row(lab('pyw-method', 'Method type'), `<select class="input" id="pyw-method" data-k="method"${inv('method')}>${opts([['GET', 'GET'], ['POST', 'POST']], d.method, 'Select method type')}</select>${errP('method')}`)
          + `<div class="ntw-info" role="note" aria-labelledby="pyw-calc-info"><p class="ntw-info-title" id="pyw-calc-info"><svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v6M12 7.5v.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg> Info</p>
              <p class="ntw-info-text">This fee type requires a custom calculator API that follows the DIGIT fee contract.</p>
              <button type="button" class="btn pyw-guide" id="pyw-guide">View Integration Guide</button></div>` : ''}
      </div>`;
    $('pyw-fields-fee').innerHTML = h;
    h = `<div class="ntw-box">
        ${row(`<span id="pyw-mode-l">Payment mode <span class="req" aria-hidden="true">*</span></span>${tipHTML('pyw-tip-mode', 'payment mode', 'The payment mode is how people pay the fee at this state.')}`,
          `<div class="pay-modes" role="group" aria-labelledby="pyw-mode-l" aria-describedby="pyw-err-mode">
            <label class="ntw-radio pyw-check"><input type="checkbox" data-k="online"${d.online ? ' checked' : ''}><span class="ft-box" aria-hidden="true"></span><span><span class="ntw-rlabel">Online payment</span><span class="ntw-rtext">Collect payment through an integrated payment gateway.</span></span></label>
            <label class="ntw-radio pyw-check"><input type="checkbox" data-k="offline"${d.offline ? ' checked' : ''}><span class="ft-box" aria-hidden="true"></span><span><span class="ntw-rlabel">Offline payment</span><span class="ntw-rtext">Record payment collected outside the gateway, such as cash or bank transfer.</span></span></label>
          </div>${errP('mode')}`)}
        ${d.online ? row(lab('pyw-gw', 'Payment integration'), `<select class="input" id="pyw-gw" data-k="gateway"${inv('gateway')}>${opts(GATEWAYS.map(g => [g, g]), d.gateway, 'Select payment integration')}</select>${errP('gateway')}`) : ''}
      </div>`;
    $('pyw-fields-pay').innerHTML = h;
    dlg.querySelectorAll('.pyw-fields .tip').forEach(t => { const b2 = t.querySelector('.tip-btn');
      b2.addEventListener('click', () => { t.classList.remove('dismissed'); t.classList.toggle('open'); });
      t.addEventListener('mouseleave', () => t.classList.remove('dismissed')); b2.addEventListener('blur', () => t.classList.remove('open', 'dismissed')); });
  }
  function drawBars() {
    $('pyw-bars').innerHTML = D.path.map((_, k) => `<span class="${k <= D.i ? 'on' : ''}"></span>`).join('');
    $('pyw-step-text').textContent = `Step ${D.i + 1} of ${D.path.length}`;
  }
  function showStep(focus = true) {
    const st = D.path[D.i];
    dlg.querySelectorAll('section[data-step]').forEach(x => { x.hidden = x.dataset.step !== st; });
    dlg.setAttribute('aria-labelledby', 'pyw-title-' + st);
    const bars = D.path.length > 1;
    $('pyw-bars-wrap').hidden = !bars;
    if (bars) drawBars();
    $('pyw-back').textContent = D.i === 0 ? 'Cancel' : 'Back';
    $('py-submit').textContent = D.i === D.path.length - 1 ? 'Save' : 'Next';
    $('py-submit').disabled = false;
    if (st === 'how') dlg.querySelectorAll('input[name="pyw-how"]').forEach(r => { r.checked = r.value === D.how; });
    if (st === 'after') {
      dlg.querySelectorAll('input[name="pyw-after"]').forEach(r => { r.checked = r.value === D.draft.after; });
      $('pyw-state').innerHTML = opts(STATES.map(x => [x, x]), D.draft.state, 'Select a state');
    }
    if (st === 'pick') { $('pyw-q').value = ''; renderPick(); }
    if (st === 'fee') fields();
    const firstOf = n => dlg.querySelector(`input[name="${n}"]:checked`) || dlg.querySelector(`input[name="${n}"]`);
    if (focus) ({ how: () => firstOf('pyw-how'), after: () => $('pyw-state'), pick: () => firstOf('pyw-pick') || $('pyw-q'),
      fee: () => (D.draft.presetFrom && D.draft.feeName ? dlg.querySelector('[data-k="online"]') : $('pyw-feename')) })[st]()?.focus();
    $('pyw-body').scrollTop = 0;
  }
  // copy = card Copy: straight to the details, prefilled, named "… (copy)"; nothing is added until Save
  function open(p, from, copy) {
    opener = from; errs = {};
    const blank = { name: nextName(), state: '', feeName: '', fee: '', amount: '', min: '', max: '', endpoint: '', method: '', online: false, gateway: '', offline: false, after: '' };
    const draft = p ? JSON.parse(JSON.stringify(p)) : blank;
    if (copy) { delete draft.id; let n = `${p.name} (copy)`, k = 2; while (list.some(x => x.name === n)) n = `${p.name} (copy ${k++})`; draft.name = n; }
    // Edit opens Set Up Payment only. New: step 1 (state + next step) → Set Up Payment.
    // Once payments exist: step 1 → how to create → [Select Payment, when using an existing one] → Set Up Payment.
    D = { edit: copy ? null : p, draft, path: p && !copy ? ['fee'] : p ? ['after', 'fee'] : list.length ? ['after', 'how', 'fee'] : ['after', 'fee'], i: 0, how: '', pick: '' };
    ['after', 'how', 'pick', 'state'].forEach(k => { $('pyw-err-' + k).hidden = true; });
    $('pyw-state').removeAttribute('aria-invalid');
    dlg.showModal(); showStep();
  }
  // Select Payment (same as Notifications' Select Notification): search + cards with state (blue) and fee type (amber) tags
  function renderPick() {
    const q = $('pyw-q').value.trim().toLowerCase(), shown = list.filter(x => !q || feeNameOf(x).toLowerCase().includes(q) || x.name.toLowerCase().includes(q));
    $('pyw-pick').innerHTML = shown.map(x => `
      <label class="ntw-pcard"><input type="radio" name="pyw-pick" value="${x.id}"${x.id === D.pick ? ' checked' : ''}>
        <span class="ntw-pbody"><span class="ntw-ptitle">${esc(withFee(x))}</span>
          <span class="ntw-ptags"><span class="nt-tag nt-tag-state">${esc(x.state)}</span><span class="nt-tag nt-tag-type">${FEES[x.fee]}</span></span>
          <span class="pyw-pfee">Fee amount: ${esc(feeText(x))}</span></span>
        <span class="ntw-pcheck" aria-hidden="true"></span></label>`).join('');
    $('pyw-pick-none').hidden = shown.length > 0;
    $('pyw-pick-count').textContent = q ? `${shown.length} fee${shown.length === 1 ? '' : 's'} found.` : '';
  }
  $('pyw-q').addEventListener('input', renderPick);
  $('pyw-back').addEventListener('click', () => { if (D.i === 0) return dlg.close(); D.i--; showStep(); });
  dlg.addEventListener('change', e => {
    const t = e.target; if (!D) return;
    if (t.name === 'pyw-how') {   // the bars follow the choice right away: existing payment adds the Select Payment step
      D.how = t.value; $('pyw-err-how').hidden = true;
      D.path = D.how === 'existing' ? ['after', 'how', 'pick', 'fee'] : ['after', 'how', 'fee'];
      drawBars(); S.announce(`Step ${D.i + 1} of ${D.path.length}.`); return;   // screen readers hear the new total
    }
    if (t.name === 'pyw-pick') { D.pick = t.value; $('pyw-err-pick').hidden = true; return; }
    const k = t.dataset.k; if (!k) return;
    D.draft[k] = t.type === 'checkbox' ? t.checked : t.value;
    if (k === 'after') $('pyw-err-after').hidden = true;
    if (k === 'state') { $('pyw-err-state').hidden = true; t.removeAttribute('aria-invalid'); return; }
    delete errs[k]; if (k === 'online' || k === 'offline') delete errs.mode;
    if (['fee', 'online', 'offline'].includes(k)) { fields(); dlg.querySelector(`section:not([hidden]) [data-k="${k}"]`)?.focus(); }
  });
  dlg.addEventListener('input', e => {
    const t = e.target, k = t.dataset.k; if (!k || !D || t.tagName !== 'INPUT' || t.type === 'checkbox' || t.type === 'radio') return;
    D.draft[k] = ['amount', 'min', 'max'].includes(k) ? t.value.replace(/[^\d.]/g, '') : t.value;
    if (t.value !== D.draft[k]) t.value = D.draft[k];
  });
  dlg.addEventListener('click', e => { if (e.target.closest('#pyw-guide')) S.announce('The integration guide is not linked yet.'); });
  const validUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.'); } catch (e) { return false; } };
  $('py-form').addEventListener('submit', e => {
    e.preventDefault();
    const d = D.draft, st = D.path[D.i];
    if (st === 'how') {
      if (!D.how) { $('pyw-err-how').hidden = false; dlg.querySelector('input[name="pyw-how"]').focus(); return; }
      if (D.how === 'scratch' && d.presetFrom) {   // switched back: the fee starts empty again
        D.pick = ''; Object.assign(d, { feeName: '', fee: '', amount: '', min: '', max: '', endpoint: '', method: '', online: false, gateway: '', offline: false, presetFrom: '' }); }
      // like Notifications' "Copy existing": using an existing payment adds a Select Payment step
      D.path = D.how === 'existing' ? ['after', 'how', 'pick', 'fee'] : ['after', 'how', 'fee'];
      D.i++; return showStep();
    }
    if (st === 'pick') {
      const src = list.find(x => x.id === D.pick);
      if (!src) { $('pyw-err-pick').hidden = false; (dlg.querySelector('input[name="pyw-pick"]') || $('pyw-q')).focus(); return; }
      // the fee is fetched and locked; payment mode + integration start from it but stay editable
      ['fee', 'amount', 'min', 'max', 'endpoint', 'method', 'online', 'gateway', 'offline'].forEach(k => { d[k] = src[k]; });
      d.feeName = feeNameOf(src);
      d.presetFrom = src.name;
      D.i++; return showStep();
    }
    if (st === 'after') {
      $('pyw-err-state').hidden = !!d.state; $('pyw-state').toggleAttribute('aria-invalid', !d.state);
      $('pyw-err-after').hidden = !!d.after;
      if (!d.state) return $('pyw-state').focus();
      if (!d.after) return dlg.querySelector('input[name="pyw-after"]').focus();
      D.i++; return showStep();
    }
    errs = {};
    // No name field (same as the process flow): new payments are called "Payment N"
    const nm = d.name || nextName();
    // Set Up Payment: fee + payment mode on one screen
    if (!(d.feeName || '').trim()) errs.feeName = 'Enter the fee name.';   // also when the fee is reused: an older payment may have no fee name
    if (!d.fee) errs.fee = 'Select the fee type.';
    if (d.fee === 'FIXED' && !(+d.amount > 0)) errs.amount = 'Enter the fee amount.';
    if (d.fee === 'USER') { if (d.min === '') errs.min = 'Enter the minimum amount.'; if (!(+d.max > 0)) errs.max = 'Enter the maximum amount.'; else if (+d.max < +d.min) errs.max = 'The maximum amount must be more than the minimum amount.'; }
    if (d.fee === 'CALC') { if (!validUrl(d.endpoint)) errs.endpoint = 'Enter the host endpoint.'; if (!d.method) errs.method = 'Select the method type.'; }
    if (!d.online && !d.offline) errs.mode = 'Select at least one payment mode.';
    if (d.online && !d.gateway) errs.gateway = 'Select the payment integration.';
    if (Object.keys(errs).length) {
      fields();
      const k = ['feeName', 'fee', 'amount', 'min', 'max', 'endpoint', 'method', 'mode', 'gateway'].find(x => errs[x]);
      dlg.querySelector(`section:not([hidden]) ${k === 'mode' ? '[data-k="online"]' : `[data-k="${k}"]`}`)?.focus();
      return;
    }
    d.name = nm;
    d.feeName = capWords(d.feeName);
    const rec = { ...d, currency: 'INR' }; delete rec.id;
    const apply = () => {
      if (D.edit) Object.assign(D.edit, rec); else list.unshift({ id: nid(), ...rec });
      persist(); render(); const was = !!D.edit; dlg.close();
      S.announce(`${rec.name} ${was ? 'updated' : 'created'}.`);
      if (!was) S.toast(`${rec.name} created successfully`);
    };
    apply();   // edit was confirmed when Edit was clicked
  });
  $('py-new').addEventListener('click', e => open(null, e.currentTarget));
  $('py-empty-new').addEventListener('click', e => open(null, e.currentTarget));
  dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dlg.close()));
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { (opener && document.contains(opener) ? opener : $('py-new')).focus(); D = null; });

  $('py-list').addEventListener('click', e => {
    const b = e.target.closest('[data-edit],[data-dup],[data-del]'); if (!b) return;
    const p = list.find(x => x.id === (b.dataset.edit || b.dataset.dup || b.dataset.del));
    if (b.dataset.edit) return confirmPF({ title: `Proceed to edit "${p.name}"?`, desc: `${LINKED} Do you want to continue?`, cta: 'Continue', back: b, onOk: () => open(p, b) });
    if (b.dataset.dup) return open(p, b, true);
    confirmPF({
      title: `Proceed to delete "${p.name}"?`,
      desc: `Are you sure you want to delete <strong>"${esc(p.name)}"</strong>? ${LINKED} This action cannot be undone.`,
      cta: 'Delete', back: b,
      onOk: () => {
        const i = list.indexOf(p), name = p.name; list.splice(i, 1); persist(); render();
        const cards = $('py-list').querySelectorAll('[data-edit]'); (cards[Math.min(i, cards.length - 1)] || $('py-new')).focus();
        S.announce(`${name} deleted.`);
      },
    });
  });

  window.StudioPayments = {
    render(m, focus) {
      mod = m;
      if (!store[m.id]) { store[m.id] = seed(); save(); }
      list = tplView() ? seed() : store[m.id];
      ($('py-back-top') || {}).href = '#/module/' + encodeURIComponent(m.id);
      render();
      if (focus) $('py-title').focus();
    },
  };
})();
