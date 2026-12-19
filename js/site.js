/* My Medical Daybook: the website. Plain JavaScript, no build step, nothing tracked. */
(function () {
  'use strict';
  window.siteReady = true; // (review, 3 December 2026) the page's own safety net shows everything if this never arrives
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var APP = 'https://app.mymedicaldaybook.co.uk/';
  var BRIDGE = 'https://care-log-bridge.markbrown667.workers.dev';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var io = 'IntersectionObserver' in window;

  /* The opening clip, the app's own opener: plays once over its first frame and rests on its last.
     With motion reduced, or where autoplay is refused, the still stays. */
  var hero = $('.hero .film, .h5 .film');
  var clip = hero && hero.querySelector('video');
  if (clip && !reduced && !($('.h5') && window.matchMedia('(max-width: 820px)').matches)) { // (v5) on a phone the new hero shows the still only
    clip.addEventListener('playing', function () { hero.classList.add('playing'); }, { once: true });
    var go = function () { var p = clip.play(); if (p && p.catch) { p.catch(function () { /* the still stays */ }); } };
    /* (review, 22 November 2026) the clip waits for the page to finish loading, and is left out on Save-Data or a slow
       connection: the poster already carries the moment */
    var slow = navigator.connection && (navigator.connection.saveData || /(^|-)2g|3g/.test(navigator.connection.effectiveType || ''));
    var start = function () { if (slow) return; clip.load(); go(); };
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start, { once: true });
  }

  /* The walk film in the story: plays once over its poster and rests on its last frame (Mark, 23 November 2026: stop the
     loop; WCAG 2.2.2), pauses out of view. A phone gets the 720 film (about 0.4 MB); never the 1920, the frame is at most
     560px wide. Left out on Save-Data or a slow connection. */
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

  /* Blocks rise in as they arrive. */
  var reveals = $$('.reveal, .pages');
  if (reveals.length && io) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } });
    }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    reveals.forEach(function (el) { ro.observe(el); });
  } else { reveals.forEach(function (el) { el.classList.add('in'); }); }

  /* The stills drift a little slower than the page (a gentle parallax), only while on screen. */
  var paras = $$('.pic.parallax');
  if (paras.length && !reduced) {
    var seen = new Set();
    var tick = function () {
      var vh = window.innerHeight;
      paras.forEach(function (el) {
        if (!seen.has(el)) return;
        var r = el.getBoundingClientRect();
        var mid = (r.top + r.height / 2 - vh / 2) / vh; /* -1 above the middle of the screen, 1 below */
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

  /* See it work: the app's own guide, inside a phone. Loads guide/guide.json, plays a topic by itself when it is on
     screen and not under reduced motion, pauses on a tap, steps with the arrows, and never fetches a topic's frames
     until it is chosen. */
  var G = { data: null, topic: null, i: 0, timer: 0, playing: false, visible: false };
  var STEP_MS = 9000; // (review: 2.8 s was 430 words a minute) nine seconds a step, and only once Play is pressed
  var gphone = $('#g-phone');
  if (gphone) {
    var gsay = $('#g-say'), gimg = $('#g-img'), gring = $('#g-ring'), gstep = $('#g-step'), gcap = $('#g-cap'), gintro = $('#g-intro'), glist = $('#g-list'), gchips = $('#g-chips'), gplay = $('#g-play');
    var show = function (i) {
      var t = G.topic; if (!t) return;
      G.i = (i + t.steps.length) % t.steps.length;
      var st = t.steps[G.i];
      gimg.src = 'guide/' + st.file;
      gimg.alt = st.caption;
      var next = t.steps[(G.i + 1) % t.steps.length];
      if (G.playing && next && next.file !== st.file) { var pre = new Image(); pre.src = 'guide/' + next.file; }
      if (st.tap) { gring.hidden = false; gring.style.left = (st.tap.x * 100) + '%'; gring.style.top = (st.tap.y * 100) + '%'; } else { gring.hidden = true; }
      gstep.textContent = 'Step ' + (G.i + 1) + ' of ' + t.steps.length;
      gcap.textContent = st.caption;
      if (gsay) gsay.textContent = gstep.textContent + '. ' + st.caption;
      $$('li', glist).forEach(function (li, k) { li.classList.toggle('is-current', k === G.i); });
    };
    var stop = function () { G.playing = false; clearInterval(G.timer); G.timer = 0; gplay.textContent = 'Play'; };
    var play = function () {
      G.playing = true; gplay.textContent = 'Pause';
      clearInterval(G.timer);
      G.timer = setInterval(function () { if (!G.visible || document.hidden) return; show(G.i + 1); }, STEP_MS);
    };
    var openTopic = function (t, auto) {
      G.topic = t; G.i = 0;
      $$('button', gchips).forEach(function (b) {
        var on = b.getAttribute('data-topic') === t.key;
        b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
        /* in the sideways row on a phone, bring the chosen topic into view without moving the page */
        if (on && gchips.scrollWidth > gchips.clientWidth) gchips.scrollTo({ left: Math.max(0, b.offsetLeft - gchips.offsetLeft - 16), behavior: reduced ? 'auto' : 'smooth' });
      });
      gintro.textContent = t.intro || '';
      glist.innerHTML = '';
      t.steps.forEach(function (st, i) { var li = document.createElement('li'), sb = document.createElement('button'); sb.type = 'button'; sb.className = 'gstepbtn'; sb.textContent = st.caption; sb.addEventListener('click', function () { stop(); show(i); }); li.appendChild(sb); glist.appendChild(li); });
      show(0);
      stop(); // (review) the guide waits for Play; it never moves on by itself
    };
    var load = function () {
      return fetch('guide/guide.json?v=56').then(function (r) { if (!r.ok) throw new Error('guide ' + r.status); return r.json(); });
    };
    var boot = function () { load().then(function (d) {
      G.data = d;
      gchips.innerHTML = '';
      var order = ['story'].concat(d.topics.map(function (t) { return t.key; }).filter(function (k) { return k !== 'story'; }));
      order.forEach(function (key) {
        var t = d.topics.filter(function (x) { return x.key === key; })[0]; if (!t) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.setAttribute('data-topic', t.key); b.setAttribute('aria-pressed', 'false'); b.textContent = t.title;
        b.addEventListener('click', function () { openTopic(t); });
        b.addEventListener('keydown', function (ev) {
          var bs = $$('button', gchips), k = bs.indexOf(b);
          var n = ev.key === 'ArrowRight' ? k + 1 : ev.key === 'ArrowLeft' ? k - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? bs.length - 1 : null;
          if (n === null) return; ev.preventDefault(); var to = bs[(n + bs.length) % bs.length]; bs.forEach(function (x) { x.tabIndex = x === to ? 0 : -1; }); to.focus();
        });
        gchips.appendChild(b);
      });
      var first = d.topics.filter(function (x) { return x.key === 'story'; })[0] || d.topics[0];
      openTopic(first, true);
    }).catch(function (e) { gcap.textContent = 'The guide needs a connection. Try again when you have signal.'; gchips.innerHTML = ''; }); };
    /* (review, 3 December 2026) the walk-through and its first pictures load only when the guide comes near */
    if (io) { var gio = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { gio.disconnect(); boot(); } }, { rootMargin: '900px 0px' }); gio.observe(gphone); } else boot();
    $('#g-prev').addEventListener('click', function () { stop(); show(G.i - 1); });
    $('#g-next').addEventListener('click', function () { stop(); show(G.i + 1); });
    gplay.addEventListener('click', function () { if (G.playing) stop(); else { show(G.i + 1); play(); } });
    gphone.addEventListener('click', function () { if (G.playing) stop(); else play(); });
    if (io) { new IntersectionObserver(function (entries) { entries.forEach(function (e) { G.visible = e.isIntersecting; }); }, { threshold: 0.3 }).observe(gphone); } else { G.visible = true; }
  }

  /* (v5, 5 December 2026) See it work: four things, a few steps each, chosen with buttons (Mark: a feel for it, not the
     whole app; no chips). The pictures are the Guide's own frames; nothing moves on by itself. */
  var swp = $('#sw-picks');
  if (swp) {
    var SW = [
      [['checkin-1', 'Twice a day, a morning check-in and an evening one. Tap the row when it says Due now.'], ['checkin-2', 'One question a screen. Slide to the score, then when you went to bed and woke up: Daybook works out the hours.'], ['checkin-5', 'Pain right now, from 0 to 10: as you slide it says mild, moderate or severe.'], ['checkin-7', 'The review: every answer, tap one to change it, then Save.']],
      [['reading-1', 'On Today, tap Vitals. The other tiles log pain, a drink, food, a note, sleep and more the same way.'], ['reading-2', 'Type the readings you have. Any box can be left empty, and the time is filled in for you.'], ['reading-4', 'Saved. It is on the timeline for the day, and the Reports charts have it too.']],
      [['question-1', 'Something to ask at the next appointment? Tap Question for the team on Today.'], ['question-2', "Type it, or Tap to speak, and say which team it is for. It goes to the top of that team's report."], ['question-4', 'Every question still waiting, from any date, until the team has dealt with it.'], ['question-5', 'Every open question heads Notes for the team. Record or write the answer, then mark it answered.']],
      [['reports-4', 'Choose the period, then Send to the team, Preview or Save as PDF.'], ['reports-5', 'Pick who it goes to, from your saved contacts.'], ['reports-7', 'Preview shows the pages exactly as they print.']]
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

  /* The reports: one set of pages at a time. */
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

  /* Join the Beta: the code box. The bridge says whether a code is good and whose it is; only then does the link
     to create an account appear, with the code filled in. Nothing is sent anywhere but the bridge, and only the code. */
  var box = $('#beta-code');
  if (box) {
    var checkBtn = $('#beta-check'), msg = $('#beta-msg'), go = $('#beta-go'), okline = $('#beta-ok'), picks = $$('#beta-go [data-for]');
    var tidy = function (v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24); };
    var say = function (text, bad) { msg.textContent = text; msg.classList.toggle('is-bad', !!bad); };
    var check = function () {
      var code = tidy(box.value);
      box.value = code;
      go.hidden = true;
      if (!code) { say('Type the code first.', true); box.focus(); return; }
      say('Checking the code.');
      checkBtn.disabled = true;
      fetch(BRIDGE + '/beta-info?code=' + encodeURIComponent(code)).then(function (r) { return r.json(); }).then(function (d) {
        checkBtn.disabled = false;
        if (d && d.valid) {
          say('');
          okline.textContent = d.label ? 'Your code from ' + d.label + ' is good.' : 'Your code is good.';
          /* what Daybook is for, chosen here: the app saves it and its set-up does not ask again */
          picks.forEach(function (a) { a.href = APP + '?beta=' + encodeURIComponent(code) + '&for=' + a.getAttribute('data-for'); });
          go.hidden = false;
          if (picks[0]) picks[0].focus({ preventScroll: true });
          go.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
        } else {
          say((d && d.message) || 'That code is not one we know. Check it with whoever gave it to you.', true);
          box.focus();
        }
      }).catch(function () {
        checkBtn.disabled = false;
        say('Could not check the code just now. Try again in a moment, or email support@mymedicaldaybook.co.uk.', true);
      });
    };
    checkBtn.addEventListener('click', check);
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); check(); } });
    box.addEventListener('input', function () { go.hidden = true; say(''); });
    /* a ?beta=CODE link to the site fills the box and checks it */
    try {
      var fromLink = tidy(new URL(location.href).searchParams.get('beta'));
      if (fromLink) { box.value = fromLink; check(); var sec = $('#beta'); if (sec) sec.scrollIntoView({ block: 'start' }); }
    } catch (e) { /* an old browser without URL: the box still works by hand */ }
  }

  /* Meet the Family: the chip bar marks the part you are reading. */
  var famLinks = $$('.famnav a');
  if (famLinks.length && io) {
    var famBar = $('.famnav .wrap');
    var markFam = function (id) {
      famLinks.forEach(function (a) {
        var on = a.getAttribute('href') === '#' + id;
        a.setAttribute('aria-current', on ? 'true' : 'false');
        /* (review) the chip being read scrolls into the bar's view on a phone, never "3 Ou..." */
        if (on && famBar && famBar.scrollWidth > famBar.clientWidth) famBar.scrollTo({ left: Math.max(0, a.offsetLeft - famBar.offsetLeft - 16), behavior: reduced ? 'auto' : 'smooth' });
      });
    };
    var fo = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) markFam(e.target.id); }); }, { rootMargin: '-45% 0px -50% 0px' });
    $$('.fam-sec').forEach(function (sec) { fo.observe(sec); });
  }

  /* Apply to be an advisor or an ambassador: the answers become an email in the person's own email app. Nothing is
     posted anywhere and nothing is kept by the site. A box left empty is marked where it is, never only at the top. */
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
          var m = document.createElement('span'); m.className = 'miss'; m.textContent = v ? 'Check this' : 'Missing information';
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
      /* (review) with no email app set up nothing visible happens, so the answers are shown to copy, with the address */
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

  /* Store buttons in the visitor's own order (review, 22 November 2026): an iPhone or iPad sees TestFlight first; nothing
     is sent anywhere, only the order changes. */
  var ua = navigator.userAgent || '';
  var isApple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (isApple) {
    $$('.stores').forEach(function (row) { var tf = row.querySelector('a[href*="testflight"]'); if (tf) row.insertBefore(tf, row.firstChild); });
    var ways = $('.ways');
    var iw = ways && $$('.way', ways).filter(function (w) { return w.querySelector('a[href*="testflight"]'); })[0];
    if (iw) ways.insertBefore(iw, ways.firstChild);
  }

  /* On a computer, the browser first (review 2): a carer or clinician at a desk cannot use a phone store button. */
  var isPhone = /Android|iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (!isPhone) {
    $$('.stores').forEach(function (row) { var w = row.querySelector('.store.web'); if (w) row.insertBefore(w, row.firstChild); });
    var ways2 = $('.ways');
    var bw = ways2 && $$('.way', ways2).filter(function (w) { return w.querySelector('a[href="https://app.mymedicaldaybook.co.uk/"]'); })[0];
    if (bw) ways2.insertBefore(bw, ways2.firstChild);
  }

  /* Who it helps (v4): patients, carers and clinicians as tabs once this script runs; without it all three show. The
     hero's "I'm..." links and any #for-patients, #for-carers or #clinicians address open the matching tab. */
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

  /* The phone menu and the About us drop-down close when a link in them is chosen, on Escape, or on a click elsewhere. */
  $$('.top .menu, .top .aboutnav').forEach(function (m) {
    $$('a', m).forEach(function (a) { a.addEventListener('click', function () { m.open = false; }); });
    m.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && m.open) { m.open = false; m.querySelector('summary').focus(); } });
    document.addEventListener('click', function (ev) { if (m.open && !m.contains(ev.target)) m.open = false; });
    m.addEventListener('focusout', function (ev) { if (m.open && ev.relatedTarget && !m.contains(ev.relatedTarget)) m.open = false; });
  });

  /* The year in the footer. */
  $$('[data-year]').forEach(function (y) { y.textContent = String(new Date().getFullYear()); });

  /* (review, 3 December 2026) in the rows that scroll sideways, whatever has keyboard focus comes into view */
  $$('.packs, .gchips, .whotabs').forEach(function (row) {
    row.addEventListener('focusin', function (ev) {
      if (row.scrollWidth <= row.clientWidth) return;
      var it = ev.target.closest('.pack, .chip, button') || ev.target;
      it.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    });
  });
})();
