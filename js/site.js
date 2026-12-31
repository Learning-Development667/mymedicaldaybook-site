(function () {
  'use strict';
  window.siteReady = true;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var io = 'IntersectionObserver' in window;

  var code = (new URLSearchParams(location.search).get('invite') || '');
  if (/^[A-Za-z0-9_-]{8,64}$/.test(code)) {
    var bar = document.createElement('p'); bar.className = 'invitebar';
    bar.appendChild(document.createTextNode("This is an invite to someone's Daybook. "));
    var to = document.createElement('a'); to.href = 'https://app.mymedicaldaybook.co.uk/?invite=' + encodeURIComponent(code); to.textContent = 'Open it in Daybook';
    bar.appendChild(to); document.body.insertBefore(bar, document.body.firstChild);
  }

  var hero = $('.hero .film, .h5 .film');
  var clip = hero && hero.querySelector('video');
  if (clip && !reduced && !($('.h5') && window.matchMedia('(max-width: 820px)').matches)) {
    clip.addEventListener('playing', function () { hero.classList.add('playing'); }, { once: true });
    var go = function () { var p = clip.play(); if (p && p.catch) { p.catch(function () {  }); } };
    var slow = navigator.connection && (navigator.connection.saveData || /(^|-)2g|3g/.test(navigator.connection.effectiveType || ''));
    var start = function () { if (slow) return; clip.load(); go(); };
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start, { once: true });
  }

  var walkWrap = $('.pic.film-walk');
  var walk = walkWrap && walkWrap.querySelector('video');
  if (walk && !reduced) {
    var small = Math.min(window.innerWidth, 900) * (window.devicePixelRatio || 1) <= 1500 && window.innerWidth < 900;
    var src = walk.getAttribute(small ? 'data-src-720' : 'data-src-1280') || walk.getAttribute('data-src-1280');
    var s2 = document.createElement('source'); s2.src = src; s2.type = 'video/mp4'; walk.appendChild(s2);
    walk.loop = false;
    var walkSlow = navigator.connection && (navigator.connection.saveData || /(^|-)2g|3g/.test(navigator.connection.effectiveType || ''));
    walk.addEventListener('ended', function () { walk.setAttribute('data-done', '1'); });
    walk.addEventListener('playing', function () { walkWrap.classList.add('playing'); }, { once: true });
    var tryWalk = function () { if (walkSlow || walk.getAttribute('data-done')) return; var p = walk.play(); if (p && p.catch) { p.catch(function () {}); } };
    if (io) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { if (!walk.getAttribute('data-loaded')) { walk.setAttribute('data-loaded', '1'); walk.load(); } tryWalk(); } else { walk.pause(); } });
      }, { threshold: 0.25 }).observe(walkWrap);
    } else { walk.load(); tryWalk(); }
    document.addEventListener('visibilitychange', function () { if (document.hidden) { walk.pause(); } else if (walk.getAttribute('data-loaded')) { tryWalk(); } });
  }

  var reveals = $$('.reveal, .pages');
  if (reveals.length && io) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } });
    }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    reveals.forEach(function (el) { ro.observe(el); });
  } else { reveals.forEach(function (el) { el.classList.add('in'); }); }

  var paras = $$('.pic.parallax');
  if (paras.length && !reduced) {
    var seen = new Set();
    var tick = function () {
      var vh = window.innerHeight;
      paras.forEach(function (el) {
        if (!seen.has(el)) return;
        var r = el.getBoundingClientRect();
        var mid = (r.top + r.height / 2 - vh / 2) / vh;
        var img = el.querySelector('img');
        if (img) img.style.setProperty('--py', (mid * -7).toFixed(2) + '%');
      });
    };
    var queued = false;
    var onScroll = function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; tick(); }); };
    if (io) {
      var po = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); }); tick(); }, { threshold: 0 });
      paras.forEach(function (el) { po.observe(el); });
    } else { paras.forEach(function (el) { seen.add(el); }); }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    tick();
  }


  var swp = $('#sw-picks');
  if (swp) {
    var SW = [
      [['checkin-1', 'Twice a day, a morning check-in and an evening one. Tap the row when it says Due now.'], ['checkin-2', 'One question a screen. Slide to the score, then when you went to bed and woke up: Daybook works out the hours.'], ['checkin-6', 'Pain right now, from 0 to 10: as you slide it says mild, moderate or severe.'], ['checkin-8', 'The review: every answer, tap one to change it, then Save.']],
      [['reading-1', 'On Today, tap Vitals. The other tiles log pain, a drink, food, a note, sleep and more the same way.'], ['reading-2', 'Type the readings you have. Any box can be left empty, and the time is filled in for you.'], ['reading-4', 'Saved. It is on the timeline for the day, and the Reports charts have it too.']],
      [['question-1', 'Something to ask at the next appointment? Tap Question for the team on Today.'], ['question-2', "Type it, or Tap to speak, and say which team it is for. It goes to the top of that team's report."], ['question-4', 'Every question still waiting, from any date, until the team has dealt with it.'], ['question-5', 'Every open question heads Notes for the team. Record or write the answer, then mark it answered.']],
      [['reports-4', 'Choose the period, then Send to the team, Preview or Save as PDF.'], ['reports-6', 'Pick who it goes to, from your saved contacts.'], ['reports-8', 'Preview opens the report full screen, and A4 pages shows it as it prints.']]
    ];
    var swt = 0, swi = 0, swImg = $('#sw-img'), swCap = $('#sw-cap'), swCount = $('#sw-count'), swBtns = $$('button', swp);
    var swShow = function () {
      var st = SW[swt][swi];
      swImg.src = 'guide/' + st[0] + '.webp'; swImg.alt = 'Daybook screen. ' + st[1];
      swCap.textContent = st[1]; swCount.textContent = 'Step ' + (swi + 1) + ' of ' + SW[swt].length;
      swBtns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === swt ? 'true' : 'false'); });
    };
    swBtns.forEach(function (b, k) { b.addEventListener('click', function () { swt = k; swi = 0; swShow(); }); });
    $('#sw-prev').addEventListener('click', function () { swi = (swi + SW[swt].length - 1) % SW[swt].length; swShow(); });
    $('#sw-next').addEventListener('click', function () { swi = (swi + 1) % SW[swt].length; swShow(); });
  }

  var rchips = $('#r-chips');
  if (rchips) {
    var sets = $$('.pages[data-report]');
    var rcap = $('#r-cap');
    var pick = function (key) {
      $$('button', rchips).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-report') === key ? 'true' : 'false'); });
      sets.forEach(function (s) {
        var on = s.getAttribute('data-report') === key;
        s.hidden = !on;
        if (on) {
          $$('img[data-src]', s).forEach(function (im) { im.src = im.getAttribute('data-src'); im.removeAttribute('data-src'); });
          s.classList.remove('in'); void s.offsetWidth; requestAnimationFrame(function () { s.classList.add('in'); });
          if (rcap) rcap.textContent = s.getAttribute('data-cap') || '';
        }
      });
    };
    $$('button', rchips).forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-report')); }); });
    pick(rchips.getAttribute('data-first') || 'notes');
  }


  var famLinks = $$('.famnav a');
  if (famLinks.length && io) {
    var famBar = $('.famnav .wrap');
    var markFam = function (id) {
      famLinks.forEach(function (a) {
        var on = a.getAttribute('href') === '#' + id;
        a.setAttribute('aria-current', on ? 'true' : 'false');
        if (on && famBar && famBar.scrollWidth > famBar.clientWidth) famBar.scrollTo({ left: Math.max(0, a.offsetLeft - famBar.offsetLeft - 16), behavior: reduced ? 'auto' : 'smooth' });
      });
    };
    var fo = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) markFam(e.target.id); }); }, { rootMargin: '-45% 0px -50% 0px' });
    $$('.fam-sec').forEach(function (sec) { fo.observe(sec); });
  }

  var TO = 'support@mymedicaldaybook.co.uk';
  var clearMiss = function (el) { el.classList.remove('is-missing'); el.removeAttribute('aria-invalid'); var m = el.parentNode.querySelector('.miss'); if (m) m.parentNode.removeChild(m); };
  $$('.applyform').forEach(function (f) {
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var first = null;
      $$('[required]', f).forEach(function (el) {
        clearMiss(el);
        var v = String(el.value || '').trim();
        var bad = !v || (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
        if (bad) {
          el.classList.add('is-missing');
          el.setAttribute('aria-invalid', 'true');
          var m = document.createElement('span'); m.className = 'miss'; m.textContent = v ? 'Check the email address' : 'Missing information';
          el.parentNode.appendChild(m);
          if (!first) first = el;
        }
      });
      if (first) { first.focus(); return; }
      var val = function (n) { var el = f.elements[n]; return el ? String(el.value || '').trim() : ''; };
      var kind = f.getAttribute('data-kind') === 'advisor' ? 'Board of Advisors' : 'Ambassador';
      var lines = ['Name: ' + val('name'), 'Email: ' + val('email'), (kind === 'Ambassador' ? 'I am: ' : 'Field: ') + val('field')];
      if (val('link')) lines.push('LinkedIn or website: ' + val('link'));
      lines.push('', val('msg'));
      var subject = kind + ' application: ' + val('name');
      window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\n'));
      var done = f.querySelector('.applydone');
      if (!done) { done = document.createElement('div'); done.className = 'applydone'; done.setAttribute('role', 'status'); f.appendChild(done); }
      while (done.firstChild) done.removeChild(done.firstChild);
      var p1 = document.createElement('p'); p1.textContent = 'Your email app should open with this filled in. If nothing opened, copy it into an email to ' + TO + ' with the subject "' + subject + '".';
      var pre = document.createElement('textarea'); pre.readOnly = true; pre.rows = 6; pre.value = lines.join('\n'); pre.setAttribute('aria-label', 'Your answers, to copy');
      var copy = document.createElement('button'); copy.type = 'button'; copy.className = 'btn-ghost'; copy.textContent = 'Copy my answers';
      copy.addEventListener('click', function () {
        pre.select();
        if (navigator.clipboard) { navigator.clipboard.writeText(pre.value).then(function () { copy.textContent = 'Copied'; }, function () {}); }
        else { try { if (document.execCommand('copy')) copy.textContent = 'Copied'; } catch (e) {} }
      });
      done.append(p1, pre, copy);
    });
    $$('input, select, textarea', f).forEach(function (el) { el.addEventListener('input', function () { clearMiss(el); }); el.addEventListener('change', function () { clearMiss(el); }); });
  });

  var ua = navigator.userAgent || '';
  var isApple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (isApple) {
    $$('.stores').forEach(function (row) { var tf = row.querySelector('a[href*="testflight"]'); if (tf) row.insertBefore(tf, row.firstChild); });
    var ways = $('.ways');
    var iw = ways && $$('.way', ways).filter(function (w) { return w.querySelector('a[href*="testflight"]'); })[0];
    if (iw) ways.insertBefore(iw, ways.firstChild);
  }

  var isPhone = /Android|iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (!isPhone) {
    $$('.stores').forEach(function (row) { var w = row.querySelector('.store.web'); if (w) row.insertBefore(w, row.firstChild); });
    var ways2 = $('.ways');
    var bw = ways2 && $$('.way', ways2).filter(function (w) { return w.querySelector('a[href="https://app.mymedicaldaybook.co.uk/"]'); })[0];
    if (bw) ways2.insertBefore(bw, ways2.firstChild);
  }

  var tablist = $('.whotabs');
  if (tablist) {
    var tabs = $$('[role="tab"]', tablist);
    var pickTab = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
        t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    };
    tablist.hidden = false; document.documentElement.classList.add('tabs');
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pickTab(t); });
      t.addEventListener('keydown', function (ev) {
        var n = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? tabs.length - 1 : null;
        if (n === null) return; ev.preventDefault(); pickTab(tabs[(n + tabs.length) % tabs.length], true);
      });
    });
    var byPanel = function (id) { return tabs.filter(function (t) { return t.getAttribute('aria-controls') === id; })[0]; };
    var fromHash = function () { var t = byPanel((location.hash || '').slice(1)); if (t) { pickTab(t); return true; } return false; };
    if (!fromHash()) pickTab(tabs[0]);
    window.addEventListener('hashchange', fromHash);
    $$('a[href^="#for-"], a[href="#clinicians"]').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        var t = byPanel(a.getAttribute('href').slice(1)); if (!t) return;
        ev.preventDefault(); pickTab(t);
        var who = document.getElementById('who');
        if (who) who.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        t.focus({ preventScroll: true });
        history.replaceState(null, '', a.getAttribute('href'));
      });
    });
  }

  $$('.top .menu, .top .aboutnav').forEach(function (m) {
    $$('a', m).forEach(function (a) { a.addEventListener('click', function () { m.open = false; }); });
    m.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && m.open) { m.open = false; m.querySelector('summary').focus(); } });
    document.addEventListener('click', function (ev) { if (m.open && !m.contains(ev.target)) m.open = false; });
    m.addEventListener('focusout', function (ev) { if (m.open && ev.relatedTarget && !m.contains(ev.relatedTarget)) m.open = false; });
  });

  $$('[data-year]').forEach(function (y) { y.textContent = String(new Date().getFullYear()); });

  $$('.packs, .gchips, .whotabs').forEach(function (row) {
    row.addEventListener('focusin', function (ev) {
      if (row.scrollWidth <= row.clientWidth) return;
      var it = ev.target.closest('.pack, .chip, button') || ev.target;
      it.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    });
  });
})();
