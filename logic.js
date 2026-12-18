/* SampleSathi core logic. Pure functions, no DOM. Works in browser and Node. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SampleSathi = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var STAGES = ['Collected', 'In Lab', 'Report Ready', 'Verified', 'Delivered'];

  var TESTS = {
    'CBC': { price: 350, tatHours: 6 },
    'HbA1c': { price: 550, tatHours: 8 },
    'Lipid Profile': { price: 700, tatHours: 12 },
    'Thyroid (TSH)': { price: 450, tatHours: 24 },
    'Vitamin D': { price: 1200, tatHours: 24 },
    'Urine Routine': { price: 250, tatHours: 4 }
  };

  var PRIORITIES = ['Routine', 'Urgent'];
  var HOUR = 3600000;
  var MIN = 60000;

  function pad(n, w) {
    var s = String(n);
    while (s.length < w) s = '0' + s;
    return s;
  }

  function digitsOnly(value) {
    return String(value || '').replace(/\D/g, '');
  }

  function nextId(samples) {
    var max = 0;
    (samples || []).forEach(function (s) {
      var m = /^SS-(\d+)$/.exec(s.id || '');
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return 'SS-' + pad(max + 1, 4);
  }

  function tatHours(testName, priority) {
    var test = TESTS[testName];
    if (!test) return 24;
    if (priority === 'Urgent') return Math.max(1, Math.round(test.tatHours / 2));
    return test.tatHours;
  }

  function validate(input, samples) {
    var errors = {};
    var name = String((input && input.patient) || '').trim();
    var phone = digitsOnly(input && input.phone);
    var notes = String((input && input.notes) || '').trim();

    if (name.length < 2) errors.patient = 'Enter the patient name (at least 2 letters).';
    if (phone.length !== 10) errors.phone = 'Enter a 10-digit mobile number.';
    else if ((samples || []).some(function (s) { return s.phone === phone; })) {
      // Same phone can have a second test. Show the match in the UI, do not block.
    }
    if (!TESTS[input && input.test]) errors.test = 'Pick a test from the list.';
    if (input && input.priority && PRIORITIES.indexOf(input.priority) === -1) errors.priority = 'Pick Routine or Urgent.';
    if (notes.length > 140) errors.notes = 'Notes must be 140 characters or less.';
    return errors;
  }

  function createSample(input, samples, now) {
    var test = TESTS[input.test];
    var priority = input.priority === 'Urgent' ? 'Urgent' : 'Routine';
    var hours = tatHours(input.test, priority);
    var ts = now;
    var sample = {
      id: nextId(samples),
      patient: String(input.patient).trim(),
      phone: digitsOnly(input.phone),
      test: input.test,
      price: test.price,
      priority: priority,
      notes: String(input.notes || '').trim(),
      status: 'Collected',
      createdAt: ts,
      dueAt: ts + hours * HOUR,
      history: [{ status: 'Collected', at: ts }]
    };
    return sample;
  }

  function nextStage(status) {
    var i = STAGES.indexOf(status);
    return i >= 0 && i < STAGES.length - 1 ? STAGES[i + 1] : null;
  }

  function advance(sample, now) {
    var ns = nextStage(sample.status);
    if (!ns) return sample;
    return Object.assign({}, sample, {
      status: ns,
      history: sample.history.concat([{ status: ns, at: now }])
    });
  }

  function isOverdue(sample, now) {
    return sample.status !== 'Delivered' && now > sample.dueAt;
  }

  function duration(ms) {
    var m = Math.max(1, Math.round(ms / MIN));
    if (m < 60) return m + ' min';
    var h = Math.floor(m / 60);
    var rm = m % 60;
    if (h < 24) return rm ? h + 'h ' + rm + 'm' : h + 'h';
    var d = Math.floor(h / 24);
    var rh = h % 24;
    return rh ? d + 'd ' + rh + 'h' : d + 'd';
  }

  function dueLabel(sample, now) {
    if (sample.status === 'Delivered') return { text: 'Delivered', tone: 'done' };
    var diff = sample.dueAt - now;
    if (diff < 0) return { text: 'Overdue by ' + duration(-diff), tone: 'over' };
    return { text: 'Due in ' + duration(diff), tone: diff < HOUR ? 'soon' : 'ok' };
  }

  function stats(samples, now) {
    var start = new Date(now);
    start.setHours(0, 0, 0, 0);
    var dayStart = start.getTime();
    return {
      pipeline: samples.filter(function (s) { return s.status !== 'Delivered'; }).length,
      ready: samples.filter(function (s) {
        return s.status === 'Report Ready' || s.status === 'Verified';
      }).length,
      deliveredToday: samples.filter(function (s) {
        return s.status === 'Delivered' && s.history.some(function (h) {
          return h.status === 'Delivered' && h.at >= dayStart;
        });
      }).length,
      overdue: samples.filter(function (s) { return isOverdue(s, now); }).length
    };
  }

  function reportMessage(sample, labName) {
    var lab = labName || 'SampleSathi Demo Lab';
    var first = String(sample.patient || '').trim().split(/\s+/)[0] || 'there';
    return 'Hello ' + first + ', your ' + sample.test + ' report from ' + lab +
      ' is ready. Sample ID: ' + sample.id +
      '. Please collect it from the lab desk or reply here for a digital copy.';
  }

  function makeSeed(id, patient, phone, test, priority, status, createdAgoHours, now, notes) {
    var t = TESTS[test];
    var hours = tatHours(test, priority);
    var createdAt = now - createdAgoHours * HOUR;
    var history = [{ status: 'Collected', at: createdAt }];
    var end = STAGES.indexOf(status);
    for (var i = 1; i <= end; i++) {
      history.push({ status: STAGES[i], at: Math.min(now - 10 * MIN * (end - i + 1), createdAt + i * 20 * MIN) });
    }
    // Delivered samples should land inside today for the "delivered today" tile.
    if (status === 'Delivered') history[history.length - 1].at = now - 35 * MIN;
    return {
      id: id,
      patient: patient,
      phone: phone,
      test: test,
      price: t.price,
      priority: priority,
      notes: notes || '',
      status: status,
      createdAt: createdAt,
      dueAt: createdAt + hours * HOUR,
      history: history
    };
  }

  function seedSamples(now) {
    return [
      makeSeed('SS-0001', 'Sunita Deshmukh', '9822011456', 'CBC', 'Routine', 'Report Ready', 3, now, 'Fasting sample'),
      makeSeed('SS-0002', 'Rohit Jadhav', '9876543210', 'Urine Routine', 'Urgent', 'In Lab', 6, now, 'Kidney panel advised'),
      makeSeed('SS-0003', 'Meera Kulkarni', '9765432109', 'HbA1c', 'Routine', 'Delivered', 9, now, ''),
      makeSeed('SS-0004', 'Imran Shaikh', '9922334455', 'CBC', 'Urgent', 'In Lab', 5, now, 'Fever since 2 days'),
      makeSeed('SS-0005', 'Anita Pawar', '9011223344', 'Thyroid (TSH)', 'Routine', 'Collected', 1, now, ''),
      makeSeed('SS-0006', 'Vikas More', '8899776655', 'Lipid Profile', 'Routine', 'Verified', 8, now, 'Repeat test')
    ];
  }

  return {
    STAGES: STAGES,
    TESTS: TESTS,
    PRIORITIES: PRIORITIES,
    digitsOnly: digitsOnly,
    nextId: nextId,
    tatHours: tatHours,
    validate: validate,
    createSample: createSample,
    nextStage: nextStage,
    advance: advance,
    isOverdue: isOverdue,
    dueLabel: dueLabel,
    duration: duration,
    stats: stats,
    reportMessage: reportMessage,
    seedSamples: seedSamples
  };
});
