/* SampleSathi UI. Depends on logic.js (window.SampleSathi). */
(function () {
  'use strict';

  var L = window.SampleSathi;
  var KEY = 'samplesathi-v1';
  var LAB_NAME = 'SampleSathi Demo Lab';

  var state = {
    samples: [],
    filter: 'All',
    query: '',
    openId: null
  };

  var $ = function (id) { return document.getElementById(id); };

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtTime(ts) {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true
    }).format(new Date(ts));
  }

  function maskPhone(p) {
    return p && p.length === 10 ? p.slice(0, 5) + ' ' + p.slice(5) : (p || '');
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) { /* storage blocked or corrupt */ }
    return null;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state.samples)); } catch (e) { /* ignore */ }
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }

  function openOverlay(id) {
    $(id).hidden = false;
    var focusEl = $(id).querySelector('input, select, button');
    if (focusEl) focusEl.focus();
  }

  function closeOverlay(id) {
    $(id).hidden = true;
  }

  function renderFilters() {
    var counts = { All: state.samples.length };
    L.STAGES.forEach(function (s) { counts[s] = 0; });
    state.samples.forEach(function (s) { counts[s.status] = (counts[s.status] || 0) + 1; });
    var items = ['All'].concat(L.STAGES);
    $('filters').innerHTML = items.map(function (name) {
      return '<button type="button" class="chip" role="tab" data-filter="' + esc(name) + '" aria-selected="' +
        (state.filter === name) + '">' + esc(name) + '<span class="count">' + counts[name] + '</span></button>';
    }).join('');
  }

  function renderKpis() {
    var s = L.stats(state.samples, Date.now());
    $('kpiPipeline').textContent = s.pipeline;
    $('kpiReady').textContent = s.ready;
    $('kpiDelivered').textContent = s.deliveredToday;
    $('kpiOverdue').textContent = s.overdue;
    $('kpiOverdueCard').classList.toggle('alert', s.overdue > 0);
  }

  function visibleSamples() {
    var now = Date.now();
    var q = state.query.trim().toLowerCase();
    return state.samples.filter(function (s) {
      if (state.filter !== 'All' && s.status !== state.filter) return false;
      if (!q) return true;
      return (s.patient + ' ' + s.phone + ' ' + s.id + ' ' + s.test).toLowerCase().indexOf(q) !== -1;
    }).sort(function (a, b) {
      // Delivered last, then overdue first, then nearest due time.
      var ad = a.status === 'Delivered' ? 1 : 0;
      var bd = b.status === 'Delivered' ? 1 : 0;
      if (ad !== bd) return ad - bd;
      if (!ad) {
        var ao = L.isOverdue(a, now) ? 0 : 1;
        var bo = L.isOverdue(b, now) ? 0 : 1;
        if (ao !== bo) return ao - bo;
        if (a.dueAt !== b.dueAt) return a.dueAt - b.dueAt;
      }
      return b.createdAt - a.createdAt;
    });
  }

  function cardHtml(s, now) {
    var due = L.dueLabel(s, now);
    var next = L.nextStage(s.status);
    var tags = '';
    if (s.priority === 'Urgent') tags += '<span class="tag urgent">Urgent</span>';
    tags += '<span class="tag">' + esc(s.test) + ' · ₹' + s.price + '</span>';
    if (s.notes) tags += '<span class="tag note">' + esc(s.notes) + '</span>';
    return '<article class="card" data-id="' + esc(s.id) + '" tabindex="0" role="button" aria-label="Open sample ' + esc(s.id) + '">' +
      '<div class="card-main">' +
        '<div class="card-top"><span class="sample-id">' + esc(s.id) + '</span>' +
          '<span class="card-name">' + esc(s.patient) + '</span>' +
          '<span class="status" data-s="' + esc(s.status) + '">' + esc(s.status) + '</span></div>' +
        '<p class="card-meta">' + esc(maskPhone(s.phone)) + ' · registered ' + esc(fmtTime(s.createdAt)) + '</p>' +
        '<div class="card-tags">' + tags + '</div>' +
      '</div>' +
      '<div class="card-side">' +
        '<span class="due ' + due.tone + '">' + esc(due.text) + '</span>' +
        (next ? '<button type="button" class="btn ghost advance" data-advance="' + esc(s.id) + '">Mark ' + esc(next) + '</button>' : '') +
      '</div>' +
    '</article>';
  }

  function renderList() {
    var now = Date.now();
    var rows = visibleSamples();
    $('list').innerHTML = rows.map(function (s) { return cardHtml(s, now); }).join('');
    $('empty').hidden = rows.length > 0;
  }

  function render() {
    renderKpis();
    renderFilters();
    renderList();
    if (state.openId) renderDetail(state.openId);
  }

  function renderDetail(id) {
    var s = state.samples.filter(function (x) { return x.id === id; })[0];
    if (!s) { closeOverlay('detailOverlay'); state.openId = null; return; }
    var now = Date.now();
    var due = L.dueLabel(s, now);
    $('dTitle').textContent = s.id + ' · ' + s.patient;
    $('dSub').innerHTML = '<span class="status" data-s="' + esc(s.status) + '">' + esc(s.status) + '</span> ' +
      '<span class="due ' + due.tone + '">' + esc(due.text) + '</span>';

    var showMsg = s.status === 'Report Ready' || s.status === 'Verified' || s.status === 'Delivered';
    var msg = L.reportMessage(s, LAB_NAME);
    var next = L.nextStage(s.status);

    var timeline = s.history.map(function (h) {
      var reached = L.STAGES.indexOf(h.status) <= L.STAGES.indexOf(s.status);
      return '<li class="' + (reached ? 'done' : '') + '">' + esc(h.status) +
        ' <span class="when">· ' + esc(fmtTime(h.at)) + '</span></li>';
    }).join('');

    var html = '' +
      '<dl class="detail-grid">' +
        '<div><dt>Mobile</dt><dd>' + esc(maskPhone(s.phone)) + '</dd></div>' +
        '<div><dt>Test</dt><dd>' + esc(s.test) + ' · ₹' + s.price + '</dd></div>' +
        '<div><dt>Priority</dt><dd>' + esc(s.priority) + ' · TAT ' + L.tatHours(s.test, s.priority) + 'h</dd></div>' +
        '<div><dt>Promised by</dt><dd>' + esc(fmtTime(s.dueAt)) + '</dd></div>' +
        (s.notes ? '<div><dt>Note</dt><dd>' + esc(s.notes) + '</dd></div>' : '') +
      '</dl>' +
      (showMsg ? '<div class="msg-box"><span class="msg-label">Patient message</span>' + esc(msg) + '</div>' : '') +
      '<ol class="timeline">' + timeline + '</ol>' +
      '<div class="detail-actions">' +
        '<button type="button" class="btn danger small" data-delete="' + esc(s.id) + '">Delete</button>' +
        (showMsg ? '<button type="button" class="btn ghost" data-copy="' + esc(s.id) + '">Copy message</button>' : '') +
        (next ? '<button type="button" class="btn primary" data-advance="' + esc(s.id) + '">Mark ' + esc(next) + '</button>' : '') +
      '</div>';

    $('detailBody').innerHTML = html;
  }

  function advanceSample(id) {
    var idx = state.samples.findIndex(function (x) { return x.id === id; });
    if (idx === -1) return;
    var before = state.samples[idx];
    var next = L.nextStage(before.status);
    if (!next && before.status !== 'Delivered') return;
    if (before.status === 'Delivered') return;
    var updated = L.advance(before, Date.now());
    state.samples[idx] = updated;
    save();
    render();
    if (next === 'Delivered') toast(updated.id + ' marked delivered');
    else toast(updated.id + ' moved to ' + next);
  }

  function copyMessage(id) {
    var s = state.samples.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var text = L.reportMessage(s, LAB_NAME);
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? 'Message copied. Paste it in WhatsApp.' : 'Copy failed. Select the message text instead.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('Message copied. Paste it in WhatsApp.');
      }, fallback);
    } else {
      fallback();
    }
  }

  function deleteSample(id) {
    var s = state.samples.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    if (!window.confirm('Delete sample ' + s.id + ' for ' + s.patient + '?')) return;
    state.samples = state.samples.filter(function (x) { return x.id !== id; });
    save();
    state.openId = null;
    closeOverlay('detailOverlay');
    render();
    toast('Sample deleted');
  }

  /* ---------- New sample form ---------- */

  function fillTests() {
    var sel = $('fTest');
    sel.innerHTML = Object.keys(L.TESTS).map(function (name) {
      return '<option value="' + esc(name) + '">' + esc(name) + ' · ₹' + L.TESTS[name].price + '</option>';
    }).join('');
    updateTestHint();
  }

  function updateTestHint() {
    var test = $('fTest').value;
    var priorityEl = document.querySelector('input[name="priority"]:checked');
    var priority = priorityEl ? priorityEl.value : 'Routine';
    var hours = L.tatHours(test, priority);
    var due = Date.now() + hours * 3600000;
    $('testHint').textContent = 'Promised by ' + fmtTime(due) + ' (' + hours + 'h TAT)';
  }

  function clearErrors() {
    document.querySelectorAll('#newForm .err').forEach(function (el) { el.textContent = ''; });
  }

  function openNew() {
    $('newForm').reset();
    clearErrors();
    updateTestHint();
    openOverlay('newOverlay');
  }

  function submitNew(ev) {
    ev.preventDefault();
    var form = $('newForm');
    var els = form.elements;
    var priorityEl = form.querySelector('input[name="priority"]:checked');
    var input = {
      patient: els.namedItem('patient').value,
      phone: els.namedItem('phone').value,
      test: els.namedItem('test').value,
      priority: priorityEl ? priorityEl.value : 'Routine',
      notes: els.namedItem('notes').value
    };
    var errors = L.validate(input, state.samples);
    clearErrors();
    var keys = Object.keys(errors);
    if (keys.length) {
      keys.forEach(function (k) {
        var el = form.querySelector('.err[data-err="' + k + '"]');
        if (el) el.textContent = errors[k];
      });
      return;
    }
    var sample = L.createSample(input, state.samples, Date.now());
    state.samples.push(sample);
    save();
    closeOverlay('newOverlay');
    state.filter = 'All';
    state.query = '';
    $('search').value = '';
    render();
    toast(sample.id + ' registered · due ' + fmtTime(sample.dueAt));
  }

  /* ---------- Events ---------- */

  function init() {
    var stored = load();
    state.samples = stored || L.seedSamples(Date.now());
    if (!stored) save();

    fillTests();
    render();

    $('newBtn').addEventListener('click', openNew);
    $('newForm').addEventListener('submit', submitNew);
    document.querySelectorAll('input[name="priority"]').forEach(function (el) {
      el.addEventListener('change', updateTestHint);
    });
    $('fTest').addEventListener('change', updateTestHint);

    $('resetBtn').addEventListener('click', function () {
      if (!window.confirm('Replace all samples with fresh demo data?')) return;
      state.samples = L.seedSamples(Date.now());
      state.filter = 'All';
      state.query = '';
      state.openId = null;
      $('search').value = '';
      save();
      render();
      toast('Demo data reset');
    });

    $('filters').addEventListener('click', function (ev) {
      var chip = ev.target.closest('[data-filter]');
      if (!chip) return;
      state.filter = chip.getAttribute('data-filter');
      render();
    });

    $('search').addEventListener('input', function (ev) {
      state.query = ev.target.value;
      renderList();
    });

    $('list').addEventListener('click', function (ev) {
      var adv = ev.target.closest('[data-advance]');
      if (adv) {
        ev.stopPropagation();
        advanceSample(adv.getAttribute('data-advance'));
        return;
      }
      var card = ev.target.closest('.card');
      if (!card) return;
      state.openId = card.getAttribute('data-id');
      renderDetail(state.openId);
      openOverlay('detailOverlay');
    });

    $('list').addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var card = ev.target.closest('.card');
      if (!card) return;
      ev.preventDefault();
      state.openId = card.getAttribute('data-id');
      renderDetail(state.openId);
      openOverlay('detailOverlay');
    });

    $('detailBody').addEventListener('click', function (ev) {
      var adv = ev.target.closest('[data-advance]');
      if (adv) { advanceSample(adv.getAttribute('data-advance')); return; }
      var cp = ev.target.closest('[data-copy]');
      if (cp) { copyMessage(cp.getAttribute('data-copy')); return; }
      var del = ev.target.closest('[data-delete]');
      if (del) { deleteSample(del.getAttribute('data-delete')); }
    });

    document.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-close');
        closeOverlay(id);
        if (id === 'detailOverlay') state.openId = null;
      });
    });

    document.querySelectorAll('.overlay').forEach(function (ov) {
      ov.addEventListener('click', function (ev) {
        if (ev.target !== ov) return;
        closeOverlay(ov.id);
        if (ov.id === 'detailOverlay') state.openId = null;
      });
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      if (!$('detailOverlay').hidden) { closeOverlay('detailOverlay'); state.openId = null; }
      else if (!$('newOverlay').hidden) closeOverlay('newOverlay');
    });

    // Keep TAT labels fresh while the page stays open.
    setInterval(function () {
      renderKpis();
      if (!state.openId) renderList();
    }, 30000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
