/* Members Only page: sign in, first-time account setup, forgot password, and the private lists.
   Talks to the HOCC members API. The sign-in is remembered on this device (localStorage). */
(function () {
  'use strict';
  var API = 'https://hocc-members-api.vercel.app/api/';
  var KEY = 'club_member_session';
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; }
  function store(v) { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) {} }
  function stored() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function emailOk(em) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em); }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function call(path, body, token) {
    var opts = { method: body ? 'POST' : 'GET', headers: {} };
    if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    if (token) opts.headers.Authorization = 'Bearer ' + token;
    return fetch(API + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || 'Something went wrong. Please try again.'); e.status = r.status; throw e; }
        return j;
      });
    }, function () { throw new Error('Could not connect. Please check your internet and try again.'); });
  }
  function init() {
    var err = $('#mem-err'), ok = $('#mem-ok');
    if (!err) return;
    function showErr(m) { err.textContent = m || ''; err.hidden = !m; ok.hidden = true; if (m) err.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    function showOk(m) { ok.textContent = m || ''; ok.hidden = !m; err.hidden = true; }
    function busy(form, on, label) {
      var b = form.querySelector('button[type=submit]'); if (!b) return;
      if (on) { b.dataset.label = b.textContent; b.textContent = label || 'Please wait…'; b.disabled = true; }
      else { b.textContent = b.dataset.label || b.textContent; b.disabled = false; }
    }
    var panes = { signin: $('#pane-signin'), forgot: $('#pane-forgot'), signup: $('#pane-signup') };
    function pane(name) {
      Object.keys(panes).forEach(function (k) { panes[k].hidden = k !== name; });
      $('#tab-signin').setAttribute('aria-selected', name !== 'signup' ? 'true' : 'false');
      $('#tab-signup').setAttribute('aria-selected', name === 'signup' ? 'true' : 'false');
      showErr(''); showOk('');
    }
    function step(n) {
      [1, 2, 3].forEach(function (i) { $('#f-step' + i).hidden = i !== n; });
      document.querySelectorAll('.steps li').forEach(function (li) { var s = Number(li.getAttribute('data-step')); li.className = s === n ? 'now' : s < n ? 'done' : ''; });
      var f = $('#f-step' + n).querySelector('input'); if (f) f.focus();
    }
    // show / hide password buttons
    document.querySelectorAll('.pw-toggle').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = document.getElementById(b.getAttribute('data-for')), on = i.type === 'password';
        i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
    $('#tab-signin').addEventListener('click', function () { pane('signin'); });
    $('#tab-signup').addEventListener('click', function () { pane('signup'); step(1); });
    $('#go-signup').addEventListener('click', function () { pane('signup'); step(1); window.scrollTo(0, 0); });
    $('#go-forgot').addEventListener('click', function () { pane('forgot'); $('#f-forgot1').hidden = false; $('#f-forgot2').hidden = true; $('#fp-email').value = $('#si-email').value; });
    document.querySelectorAll('[data-back]').forEach(function (b) { b.addEventListener('click', function () { pane('signin'); }); });
    document.querySelectorAll('[data-step-back]').forEach(function (b) { b.addEventListener('click', function () { showErr(''); step(Number(b.getAttribute('data-step-back'))); }); });

    var signup = { code: '', email: '' };
    function signedIn(res) {
      if (!res || !res.token) { showErr('Sign-in did not finish. Please try again.'); return; }
      store({ token: res.token, name: res.member && res.member.name }); loadContent();
    }

    $('#f-signin').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, em = $('#si-email').value.trim(), pw = $('#si-pw').value;
      if (!em || !pw) return showErr('Please type your email and your password.');
      if (!emailOk(em)) return showErr('Please check your email address. It should look like name@example.com');
      busy(f, true, 'Signing in…');
      call('login', { email: em, password: pw }).then(function (r) { $('#si-pw').value = ''; signedIn(r); }).catch(function (x) { showErr(x.message); }).then(function () { busy(f, false); });
    });
    $('#f-forgot1').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, em = $('#fp-email').value.trim();
      if (!em) return showErr('Please type your email.');
      if (!emailOk(em)) return showErr('Please check your email address. It should look like name@example.com');
      busy(f, true, 'Sending…');
      call('forgot-password', { email: em }).then(function () {
        f.hidden = true; $('#f-forgot2').hidden = false; showOk('If that email has a member account, a 6-number code is on its way. Please check your email (and the Junk folder).'); $('#fp-code').focus();
      }).catch(function (x) { showErr(x.message); }).then(function () { busy(f, false); });
    });
    $('#f-forgot2').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, code = digits($('#fp-code').value), pw = $('#fp-pw').value;
      if (code.length !== 6) return showErr('Please type all 6 numbers from the email.');
      if (pw.length < 8) return showErr('Please choose a password with at least 8 letters or numbers.');
      busy(f, true, 'Saving…');
      call('reset-password', { email: $('#fp-email').value.trim(), code: code, password: pw })
        .then(function (r) { signedIn(r); }).catch(function (x) { showErr(x.message); }).then(function () { busy(f, false); });
    });
    $('#f-step1').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, c = $('#su-code').value.trim();
      if (!c) return showErr('Please type the club password.');
      busy(f, true, 'Checking…');
      call('verify-signup-code', { signupCode: c }).then(function () { signup.code = c; showErr(''); step(2); }).catch(function (x) { showErr(x.message); }).then(function () { busy(f, false); });
    });
    $('#f-step2').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, name = $('#su-name').value.trim(), em = $('#su-email').value.trim(), pw = $('#su-pw').value;
      if (!name) return showErr('Please type your name.');
      if (!emailOk(em)) return showErr('Please check your email address. It should look like name@example.com');
      if (pw.length < 8) return showErr('Please choose a password with at least 8 letters or numbers.');
      busy(f, true, 'Creating your account…');
      call('signup', { signupCode: signup.code, name: name, email: em, password: pw }).then(function (r) {
        signup.email = r.email || em; $('#su-sent-to').textContent = signup.email; showErr(''); step(3);
      }).catch(function (x) { if (x.status === 409) { pane('signin'); $('#si-email').value = em; } showErr(x.message); }).then(function () { busy(f, false); });
    });
    $('#f-step3').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, c = $('#su-vcode').value.replace(/\D/g, '');
      if (c.length !== 6) return showErr('Please type all 6 numbers from the email.');
      busy(f, true, 'Checking…');
      call('verify-email', { email: signup.email, code: c }).then(function (r) { signedIn(r); }).catch(function (x) { showErr(x.message); }).then(function () { busy(f, false); });
    });
    $('#su-resend').addEventListener('click', function () {
      var b = $('#su-resend'); if (b.disabled) return;
      if (!signup.email) return showErr('Please create your account first, then ask for a new code.');
      b.disabled = true;
      call('resend-code', { email: signup.email }).then(function () { showOk('A new code is on its way. Please check your email.'); }).catch(function (x) { showErr(x.message); }).then(function () { b.disabled = false; });
    });
    $('#mem-out').addEventListener('click', function () { store(null); $('#mem-content').hidden = true; $('#mem-auth').hidden = false; pane('signin'); window.scrollTo(0, 0); });

    function fmtDate(s) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return '';
      return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(m[2]) - 1] + ' ' + Number(m[3]) + ', ' + m[1];
    }
    function list(items, empty) {
      if (!items || !items.length) return '<p class="no-events">' + esc(empty) + '</p>';
      return '<ul class="mem-list">' + items.map(function (x) {
        var u = safeUrl(x.url), n = String(x.fileName || u).split('?')[0].toLowerCase();
        var label = /\.pdf$/.test(n) ? 'Open the PDF' : /\.docx?$/.test(n) ? 'Download the Word file' : 'Open it';
        return '<li class="mem-item">' + (x.date ? '<p class="mem-date">' + esc(fmtDate(x.date)) + '</p>' : '') + '<h3>' + esc(x.title || 'Club document') + '</h3>' +
          (x.summary ? '<p>' + esc(x.summary) + '</p>' : '') + (u ? '<a class="btn dark" href="' + esc(u) + '" target="_blank" rel="noopener">' + label + '</a>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    function flagOn(v) { return v !== false; }
    function showOff() {
      var off = $('#mem-off'), auth = $('#mem-auth'), content = $('#mem-content');
      if (auth) auth.hidden = true;
      if (content) content.hidden = true;
      if (off) off.hidden = false;
    }
    function showSection(id, on) { var el = $(id); if (el) el.hidden = !on; }
    function loadContent() {
      var s = stored(); if (!s || !s.token) { $('#mem-auth').hidden = false; return; }
      call('members-content', null, s.token).then(function (c) {
        if (!flagOn(c.membersEnabled)) { showOff(); return; }
        $('#mem-auth').hidden = true; $('#mem-content').hidden = false;
        var off = $('#mem-off'); if (off) off.hidden = true;
        $('#mem-welcome').textContent = 'Welcome, ' + ((c.member && c.member.name) || 'club member') + '!';
        showSection('#mem-merch-sec', flagOn(c.showMerch));
        showSection('#mem-minutes-sec', flagOn(c.showMinutes));
        showSection('#mem-news-sec', flagOn(c.showNewsletters));
        if (flagOn(c.showMerch)) {
          var url = safeUrl(c.merchShopUrl);
          $('#mem-merch').innerHTML = url
            ? '<div class="card mem-merch"><p>' + esc(c.merchShopNote || 'Shirts and gear just for club members.') + '</p><a class="btn gold big" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(c.merchShopLabel || 'Visit the Members-Only Merch Shop') + '</a></div>'
            : '<p class="no-events">Coming soon! Check back for the members-only merch shop.</p>';
        }
        if (flagOn(c.showMinutes)) $('#mem-minutes').innerHTML = list(c.minutes, 'No meeting minutes have been posted yet. Please check back soon.');
        if (flagOn(c.showNewsletters)) $('#mem-news').innerHTML = list(c.newsletters, 'No newsletters have been posted yet. Please check back soon.');
        window.scrollTo(0, 0);
      }).catch(function (x) {
        if (x.status === 401) { store(null); $('#mem-auth').hidden = false; $('#mem-content').hidden = true; pane('signin'); showErr('Please sign in again.'); }
        else { $('#mem-auth').hidden = false; showErr(x.message); }
      });
    }
    function startMembers() {
      call('members-status').then(function (st) {
        if (!flagOn(st.membersEnabled)) { showOff(); return; }
        if (location.hash === '#signup') { pane('signup'); step(1); } else pane('signin');
        if (stored()) { $('#mem-auth').hidden = true; loadContent(); }
      }).catch(function () {
        if (location.hash === '#signup') { pane('signup'); step(1); } else pane('signin');
        if (stored()) { $('#mem-auth').hidden = true; loadContent(); }
      });
    }
    startMembers();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
