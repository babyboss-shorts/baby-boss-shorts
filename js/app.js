// Baby Boss Shorts v2 — 페이지 내용을 videos.json, characters.json, site.json 에서 채운다.
// 영상은 status 가 "published" 이고 youtubeId 가 있을 때 "공개"로 본다.
(function () {
  'use strict';
  document.documentElement.classList.add('js');

  var page = document.body.getAttribute('data-page');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var NAV = [['home', 'index.html', '홈'], ['videos', 'videos.html', '영상'], ['characters', 'characters.html', '캐릭터'], ['making', 'making.html', '제작 과정'], ['about', 'about.html', '소개']];
  var navKey = page === 'video' ? 'videos' : page;

  // 404 페이지는 <base> 를 쓰므로 "#main" 링크가 홈으로 가 버린다. 건너뛰기 링크는 본문으로 초점만 옮긴다.
  if (page === 'notfound') {
    var skip = document.querySelector('.skip'), mainEl = document.getElementById('main');
    if (skip && mainEl) skip.addEventListener('click', function (e) { e.preventDefault(); mainEl.setAttribute('tabindex', '-1'); mainEl.focus(); });
  }

  // ---------- 도우미 ----------
  function h(tag, attrs) {
    var el = document.createElement(tag);
    for (var k in attrs || {}) {
      if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) continue;
      if (k === 'class') el.className = attrs[k];
      else if (k === 'text') el.textContent = attrs[k];
      else if (k === 'style') el.style.cssText = attrs[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  function $(id) { return document.getElementById(id); }
  function isPublished(v) { return v.status === 'published' && !!v.youtubeId; }
  function hasInfo(v) { return !!v.description; }
  // YouTube id 에는 영문, 숫자, - 와 _ 만 쓸 수 있다. 그 밖의 글자는 버린다.
  function safeId(id) { return String(id || '').replace(/[^A-Za-z0-9_-]/g, ''); }
  function httpsUrl(u) { return /^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : ''; }
  function color(c) { return /^#[0-9a-fA-F]{3,8}$/.test(c || '') ? c : '#f4e7cd'; }
  function bg(src) { return src ? 'background-image:url("' + encodeURI(src) + '")' : null; }
  function videoUrl(v) { return 'video.html?id=' + encodeURIComponent(v.id); }
  function seconds(d) { var m = /^(\d+):(\d{2})$/.exec(d || ''); return m ? +m[1] * 60 + +m[2] : 0; }
  function getJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
  }
  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) { return null; }
  }
  function aiBadge() { return h('a', { class: 'ai-badge', href: 'about.html#policy', text: 'AI 패러디' }); }
  function aiNote() { return h('span', { class: 'ai' }, aiBadge(), '실제 인물의 발언·행동이 아닙니다'); }

  // 알림 자리(aria-live)는 처음부터 문서에 두어야 화면 읽기 프로그램이 바뀐 글을 읽어 준다.
  var toastEl = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' }), toastTimer;
  document.body.appendChild(toastEl);
  function toast(msg) {
    toastEl.textContent = '';
    setTimeout(function () { toastEl.textContent = msg; }, 50);
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, function () { toast('복사하지 못했어요. 직접 선택해 복사해 주세요.'); });
    } else { toast('복사하지 못했어요. 직접 선택해 복사해 주세요.'); }
  }

  // 화면에 들어올 때 나타나는 효과와 숫자 올라가기
  function reveal() {
    var els = [].slice.call(document.querySelectorAll('[data-reveal]:not(.in)'));
    if (reduce || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        [].forEach.call(en.target.querySelectorAll('[data-count]'), countUp);
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }
  function countUp(el) {
    var to = +el.getAttribute('data-count'), t0 = null;
    if (reduce || !to) return;
    function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / 900);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    el.textContent = '0';
    requestAnimationFrame(step);
  }
  function rv(el, i) { el.setAttribute('data-reveal', ''); if (i) el.style.setProperty('--i', i); return el; }

  // ---------- 공통 영역 (G1~G4) ----------
  function chrome(site, videos) {
    var header = document.querySelector('.site-header');
    var bar = header.querySelector('.bar');
    var yt = httpsUrl(site.youtubeChannel);
    [].forEach.call(bar.querySelectorAll('.site-nav a'), function (a) {
      if (a.getAttribute('data-nav') === navKey) { a.classList.add('on'); a.setAttribute('aria-current', 'page'); }
    });
    if (yt) bar.appendChild(h('a', { class: 'yt-btn', href: yt, target: '_blank', rel: 'noopener', text: 'YouTube' }));

    // G3 서랍
    var menuBtn = h('button', { class: 'menu-btn', type: 'button', 'aria-label': '메뉴 열기', 'aria-expanded': 'false', 'aria-controls': 'drawer' }, h('span'));
    var closeBtn = h('button', { class: 'x', type: 'button', 'aria-label': '메뉴 닫기', text: '×' });
    var back = h('div', { class: 'drawer-back' });
    var drawer = h('aside', { class: 'drawer', id: 'drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': '메뉴' },
      closeBtn,
      h('nav', { 'aria-label': '모바일 메뉴' }, NAV.map(function (n) {
        return h('a', { href: n[1], class: n[0] === navKey ? 'on' : null, text: n[2] });
      })),
      yt ? h('a', { class: 'btn', href: yt, target: '_blank', rel: 'noopener', text: 'YouTube에서 보기' }) : null,
      h('p', { class: 'drawer-ai' }, '모든 영상은 AI로 만든 패러디입니다.'));
    function setMenu(open) {
      document.body.classList.toggle('open-menu', open);
      document.body.classList.toggle('lock', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      (open ? closeBtn : menuBtn).focus();
    }
    menuBtn.addEventListener('click', function () { setMenu(true); });
    closeBtn.addEventListener('click', function () { setMenu(false); });
    back.addEventListener('click', function () { setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (!document.body.classList.contains('open-menu')) return;
      if (e.key === 'Escape') { setMenu(false); return; }
      // 서랍이 열려 있는 동안 Tab 이동을 서랍 안에 가둔다.
      if (e.key === 'Tab') {
        var f = drawer.querySelectorAll('a[href],button');
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || !drawer.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
      }
    });
    bar.appendChild(menuBtn);
    document.body.appendChild(back);
    document.body.appendChild(drawer);

    function onScroll() { header.classList.toggle('scrolled', window.scrollY > 8); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // G1 알림 띠: 직접 적은 문구가 있으면 그것을, 없으면 최근 공개한 영상을 며칠 동안 알린다.
    var a = site.announce || {}, text = a.text, link = a.link;
    if (!text) {
      var days = a.days || 7;
      var fresh = videos.filter(function (v) {
        var d = (Date.now() - Date.parse(v.publishedAt)) / 864e5;
        return isPublished(v) && d >= 0 && d <= days;
      }).sort(function (x, y) { return x.publishedAt < y.publishedAt ? 1 : -1; })[0];
      if (fresh) { text = fresh.episode + ' 공개! ' + fresh.title; link = videoUrl(fresh); }
    }
    var slot = $('announce');
    if (text && slot && store('bbs-announce') !== text) {
      var bandEl = h('div', { class: 'announce' },
        link ? h('a', { href: link, text: text }) : h('span', { text: text }),
        h('button', { type: 'button', 'aria-label': '알림 닫기', text: '×', onclick: function () { store('bbs-announce', text); bandEl.remove(); bar.querySelector('.logo').focus(); } }));
      slot.appendChild(bandEl);
    }

    // G4 하단
    var foot = $('foot');
    if (foot) {
      var links = [];
      if (yt) links.push(['YouTube 채널', yt]);
      if (httpsUrl(site.repoUrl)) links.push(['GitHub 저장소', site.repoUrl]);
      add(foot, [
        h('div', { class: 'fc' }, h('span', { class: 'logo', text: site.name }), h('p', { text: site.tagline })),
        h('div', { class: 'fc' }, h('h3', { text: '둘러보기' }), h('ul', {}, NAV.map(function (n) { return h('li', {}, h('a', { href: n[1], text: n[2] })); }))),
        links.length ? h('div', { class: 'fc one' }, h('h3', { text: '바깥 링크' }), h('ul', {}, links.map(function (l) {
          return h('li', {}, h('a', { href: l[1], target: '_blank', rel: 'noopener', text: l[0] }));
        }))) : null
      ]);
    }
  }

  // ---------- 영상 카드 ----------
  function card(v) {
    var live = isPublished(v), info = hasInfo(v);
    var meta = [v.episode, v.publishedAt].filter(Boolean).join(' · ');
    var el = info ? h('a', { class: 'card' + (live ? '' : ' coming'), href: videoUrl(v) }) : h('div', { class: 'card coming' });
    add(el, [
      h('div', { class: 'thumb', style: bg(v.thumbnail) },
        info ? h('span', { class: 'ai-badge', text: 'AI 패러디' }) : null,
        live ? null : h('span', { class: 'cs', text: 'COMING SOON' }),
        v.duration ? h('span', { class: 'dur', text: v.duration }) : null),
      h('div', { class: 't', text: v.title }),
      h('div', { class: 'm', text: meta }),
      (v.tags || []).length ? h('div', { class: 'tg' }, v.tags.slice(0, 2).map(function (t) { return h('span', { text: t }); })) : null
    ]);
    return el;
  }
  function castChip(c) {
    return h('a', { class: 'cast-chip', href: 'characters.html#' + encodeURIComponent(c.id) },
      c.face ? h('img', { src: c.face, alt: '', width: 56, height: 56, loading: 'lazy' }) : null,
      h('span', {}, h('b', { text: c.name }), h('small', { text: c.short || c.role })));
  }
  function secHead(title, small, linkText, href) {
    return h('div', { class: 'sec-head' },
      h('h2', {}, title, small ? h('small', { text: small }) : null),
      linkText ? h('a', { href: href, text: linkText }) : null);
  }

  // ---------- 홈 ----------
  function renderHome(videos, chars, site) {
    var published = videos.filter(isPublished);
    var feature = published[0] || videos.filter(hasInfo)[0];
    var hero = $('hero');
    if (feature) {
      var live = isPublished(feature);
      hero.appendChild(rv(h('div', { class: 'txt' },
        h('span', { class: 'kicker', text: (live ? '최신 영상' : '공개 예정') + ' · ' + feature.episode }),
        h('h1', { text: feature.title }),
        h('p', { class: 'desc', text: feature.description }),
        h('div', { class: 'btn-row' },
          h('a', { class: 'btn', href: videoUrl(feature), text: live ? '지금 보기' : '미리 보기' }),
          h('a', { class: 'btn ghost', href: 'videos.html', text: '모든 영상' })),
        aiNote())));
      hero.appendChild(rv(h('a', { class: 'player tilt', href: videoUrl(feature), style: bg(feature.thumbnail), 'aria-label': feature.title + ' 보기' },
        feature.duration ? h('span', { class: 'dur', text: feature.duration }) : null,
        h('span', { class: 'play' }),
        feature.quote ? h('div', { class: 'cap', text: feature.quote }) : null), 1));
    } else {
      hero.appendChild(h('p', { class: 'empty', text: '첫 영상을 준비하고 있습니다.' }));
    }

    // H3 말버릇 띠
    var phrases = site.catchphrases || [];
    if (phrases.length) {
      var track = h('div', { class: 'track' });
      for (var r = 0; r < 4; r++) phrases.forEach(function (p) { track.appendChild(h('span', { text: p })); });
      $('marquee').appendChild(track);
    } else { $('marquee').remove(); }

    // H4 최신 영상
    var ordered = published.concat(videos.filter(function (v) { return !isPublished(v); })).slice(0, 6);
    add($('latest'), [
      secHead('최신 영상', published.length ? published.length + '편 공개' : '첫 영상 준비 중', '모든 영상 보기 →', 'videos.html'),
      h('div', { class: 'rail' }, ordered.map(card))
    ]);

    // H5 이번 주 대사 + H6 캐릭터
    var q = site.quote, qv = q && videos.filter(function (v) { return v.id === q.videoId && hasInfo(v); })[0];
    add($('duo'), [
      q ? rv(h(qv ? 'a' : 'div', { class: 'quote-card', href: qv ? videoUrl(qv) : null },
        h('span', { class: 'lab', text: '이번 주 대사' }),
        h('div', { class: 'en', text: q.en }),
        h('div', { class: 'ko', text: q.ko }),
        h('div', { class: 'src', text: q.source }))) : null,
      rv(h('div', {},
        secHead('등장인물', null, '캐릭터 더 보기 →', 'characters.html'),
        h('div', { class: 'cast-list' }, chars.slice(0, 4).map(castChip))), 1)
    ]);

    // H7 제작 과정 미리보기
    add($('making'), [
      secHead('이렇게 만듭니다', null, '제작 과정 자세히 →', 'making.html'),
      h('div', { class: 'steps3' }, (site.steps3 || []).map(function (s, i) {
        return rv(h('div', { class: 'step' }, h('h3', { text: s.title }), h('p', { text: s.desc })), i);
      }))
    ]);

    // H8 숫자 띠
    var total = published.reduce(function (n, v) { return n + seconds(v.duration); }, 0);
    var first = videos.filter(hasInfo)[0];
    var nums = published.length
      ? [['공개한 영상', published.length, '편'], ['총 재생 시간', total, '초']]
      : [['준비 중인 영상', videos.length, '편'], ['첫 영상 길이', first ? seconds(first.duration) : 0, '초']];
    nums.push(['등장 캐릭터', chars.length, '명'], ['쓰는 AI 도구', (site.tools || []).length, '개']);
    $('stats').appendChild(rv(h('div', { class: 'stats' }, nums.map(function (n) {
      return h('div', { class: 'stat' }, h('b', {}, h('span', { 'data-count': n[1], text: String(n[1]) }), h('small', { text: n[2] })), h('span', { text: n[0] }));
    }))));

    // H9 구독 권유
    var yt = httpsUrl(site.youtubeChannel);
    $('sub').appendChild(rv(h('div', { class: 'sub-band' },
      h('p', { text: site.subscribe }),
      yt ? h('a', { class: 'btn', href: yt, target: '_blank', rel: 'noopener', text: 'YouTube에서 구독' })
        : h('span', { class: 'btn off', text: 'YouTube 채널 준비 중' }))));
  }

  // ---------- 영상 모아보기 ----------
  function renderVideos(videos, chars) {
    var params = new URLSearchParams(location.search);
    var st = { series: params.get('series') || '', cast: params.get('cast') || '', tag: params.get('tag') || '', sort: params.get('sort') || 'new', shown: 12 };
    var published = videos.filter(isPublished);
    $('count').textContent = published.length + '편 공개 · ' + (videos.length - published.length) + '편 준비 중';
    var seriesList = videos.map(function (v) { return v.series; }).filter(function (s, i, a) { return s && a.indexOf(s) === i; });

    function sorted(list) {
      var idx = function (v) { return videos.indexOf(v); };
      var pub = list.filter(isPublished), rest = list.filter(function (v) { return !isPublished(v); });
      if (st.sort === 'short') {
        return list.slice().sort(function (a, b) { return (seconds(a.duration) || 1e9) - (seconds(b.duration) || 1e9) || idx(a) - idx(b); });
      }
      pub.sort(function (a, b) {
        var d = (a.publishedAt || '') < (b.publishedAt || '') ? 1 : (a.publishedAt || '') > (b.publishedAt || '') ? -1 : idx(b) - idx(a);
        return st.sort === 'old' ? -d : d;
      });
      return pub.concat(rest);
    }
    function sync() {
      var p = new URLSearchParams();
      ['series', 'cast', 'tag'].forEach(function (k) { if (st[k]) p.set(k, st[k]); });
      if (st.sort !== 'new') p.set('sort', st.sort);
      var qs = p.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
    }
    function chip(label, on, fn) { return h('button', { class: 'chip' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on), text: label, onclick: fn }); }
    function set(k, v) { return function () { st[k] = st[k] === v ? '' : v; st.shown = 12; sync(); draw(); }; }
    function clear() { st.series = st.cast = st.tag = ''; st.shown = 12; sync(); draw(); }

    function draw() {
      var chips = $('chips');
      chips.textContent = '';
      add(chips, [
        chip('전체', !st.series && !st.cast && !st.tag, clear),
        seriesList.map(function (s) { return chip(s, st.series === s, set('series', s)); }),
        chars.length ? h('i') : null,
        chars.map(function (c) { return chip(c.name, st.cast === c.id, set('cast', c.id)); }),
        st.tag ? chip('#' + st.tag + ' ×', true, set('tag', st.tag)) : null
      ]);
      var filtering = st.series || st.cast || st.tag;
      var list = sorted(videos.filter(function (v) {
        if (!filtering) return true;
        return (!st.series || v.series === st.series) && (!st.cast || (v.cast || []).indexOf(st.cast) > -1) && (!st.tag || (v.tags || []).indexOf(st.tag) > -1);
      }));
      var grid = $('grid'), empty = $('empty'), more = $('more');
      grid.textContent = empty.textContent = more.textContent = '';
      list.slice(0, st.shown).forEach(function (v, i) { grid.appendChild(rv(card(v), i % 5)); });
      if (!list.length) {
        add(empty, h('div', { class: 'empty' }, h('p', { text: '그런 영상은 없어요. Very sad.' }),
          h('button', { class: 'btn', type: 'button', text: '전체 보기', onclick: clear })));
      }
      if (list.length > st.shown) {
        more.appendChild(h('button', { class: 'btn ghost', type: 'button', text: '더 보기 (' + (list.length - st.shown) + '편 남음)',
          onclick: function () { st.shown += 12; draw(); } }));
      }
      reveal();
    }
    var sort = $('sort');
    sort.value = st.sort;
    if (sort.value !== st.sort) { st.sort = 'new'; sort.value = 'new'; }
    sort.addEventListener('change', function () { st.sort = sort.value; sync(); draw(); });
    draw();
  }

  // ---------- 영상 페이지 ----------
  function renderVideo(videos, chars, site) {
    var watch = $('watch'), below = $('below');
    var id = new URLSearchParams(location.search).get('id');
    var known = videos.filter(hasInfo);
    var v = known.filter(function (x) { return x.id === id; })[0];
    if (!v) {
      watch.style.display = 'block';
      watch.appendChild(h('div', { class: 'empty' }, h('p', { text: '영상을 찾을 수 없습니다.' }),
        h('a', { class: 'btn', href: 'videos.html', text: '모든 영상 보기' })));
      return;
    }
    document.title = v.title + ' · ' + site.name;
    var live = isPublished(v), yt = safeId(v.youtubeId);
    var i = known.indexOf(v), prev = known[i - 1], next = known[i + 1];
    var byId = {};
    chars.forEach(function (c) { byId[c.id] = c; });

    add($('crumbs'), [h('a', { href: 'index.html', text: '홈' }), h('span', { text: '›' }), h('a', { href: 'videos.html', text: '영상' }), h('span', { text: '›' }), v.episode]);

    var player = h('div', { class: 'player', style: live ? null : bg(v.thumbnail) });
    if (live) {
      player.appendChild(h('iframe', {
        src: 'https://www.youtube-nocookie.com/embed/' + yt + '?rel=0&playsinline=1', title: v.title,
        allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
        allowfullscreen: true, loading: 'lazy', referrerpolicy: 'strict-origin-when-cross-origin'
      }));
    } else {
      player.appendChild(h('div', { class: 'soon' }, h('span', { text: '영상 준비 중' })));
    }

    function share() {
      var url = location.href;
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { navigator.share({ title: v.title, url: url }).catch(function () {}); }
      else copyText(url, '링크를 복사했어요');
    }
    var longEl = v.synopsis ? h('p', { class: 'long', id: 'syn-long', hidden: true, text: v.synopsis }) : null;
    var moreBtn = longEl ? h('button', { class: 'linkish', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'syn-long', text: '줄거리 더 보기' }) : null;
    if (moreBtn) moreBtn.addEventListener('click', function () {
      longEl.hidden = !longEl.hidden;
      moreBtn.setAttribute('aria-expanded', String(!longEl.hidden));
      moreBtn.textContent = longEl.hidden ? '줄거리 더 보기' : '줄거리 접기';
    });

    var info = h('div', { class: 'info' },
      h('span', { class: 'kicker', text: (live ? '' : '공개 예정 · ') + v.episode }),
      h('h1', { text: v.title }),
      v.titleEn ? h('p', { class: 'en', lang: 'en', text: v.titleEn }) : null,
      h('p', { class: 'meta', text: [v.duration ? '길이 ' + v.duration : '', v.publishedAt ? '게시일 ' + v.publishedAt : ''].filter(Boolean).join(' · ') }),
      (v.tags || []).length ? h('div', { class: 'tags' }, v.tags.map(function (t) {
        return h('a', { class: 'chip', href: 'videos.html?' + (t === v.series ? 'series=' : 'tag=') + encodeURIComponent(t), text: '#' + t });
      })) : null,
      h('div', { class: 'notice' },
        h('b', {}, h('span', { class: 'ai-badge', text: 'AI 패러디' }), '실제가 아닙니다'),
        '이 영상은 AI로 제작된 패러디이며, 실제 인물의 발언·행동이 아닙니다. ',
        h('a', { href: 'about.html#policy', text: '자세히' })),
      h('div', { class: 'actions' },
        live ? h('a', { class: 'btn', href: 'https://www.youtube.com/shorts/' + yt, target: '_blank', rel: 'noopener', text: 'YouTube에서 보기' }) : null,
        h('button', { class: 'btn ghost', type: 'button', text: '링크 복사', onclick: share }),
        prev ? h('a', { class: 'btn ghost', href: videoUrl(prev), text: '‹ 이전 편' }) : null,
        next ? h('a', { class: 'btn ghost', href: videoUrl(next), text: '다음 편 ›' }) : null,
        h('a', { class: 'btn ghost', href: 'videos.html', text: '목록으로' })),
      h('div', { class: 'syn' }, h('p', { text: v.description }), longEl, moreBtn));
    add(watch, [player, info]);

    // V8 출연
    var cast = (v.cast || []).map(function (c) { return byId[c]; }).filter(Boolean);
    if (cast.length) below.appendChild(rv(h('section', { class: 'block' }, h('h2', { text: '출연' }), h('div', { class: 'cast-row' }, cast.map(castChip)))));

    // V7 대사 전문
    var lines = v.transcript || [];
    if (lines.length) {
      below.appendChild(rv(h('section', { class: 'block' }, h('h2', { text: '대사 전문' }),
        h('details', { class: 'script' },
          h('summary', { text: '영어 대사와 한국어 뜻 ' + lines.length + '줄 보기' }),
          h('div', { class: 'lines' }, lines.map(function (l) {
            var c = byId[l.who];
            return h('div', { class: 'line' },
              h('span', { class: 'tm', text: l.t }),
              h('div', {},
                h('span', { class: 'who ' + (l.who === 'baby' ? 'baby' : 'linda'), text: c ? c.name : l.who }),
                h('div', { class: 'en', lang: 'en', text: l.en }),
                h('div', { class: 'ko', text: l.ko })));
          }))))));
    }

    // V9 제작 노트
    var n = v.notes;
    if (n) {
      var imgs = (n.images || []).filter(Boolean);
      below.appendChild(rv(h('section', { class: 'block' }, h('h2', { text: '제작 노트' }),
        h('div', { class: 'box' },
          h('div', { class: 'tool-chips' }, (n.tools || []).map(function (t) { return h('span', { class: 'chip', text: t }); })),
          (n.stats || []).length ? h('div', { class: 'note-stats' }, n.stats.map(function (s) { return h('span', { text: s }); })) : null,
          imgs.length ? h('div', { class: 'shots' }, imgs.map(function (src, k) {
            return h('button', { type: 'button', 'aria-label': '장면 이미지 ' + (k + 1) + ' 크게 보기', onclick: function () { lightbox(src); } },
              h('img', { src: src, alt: '', loading: 'lazy' }));
          })) : null,
          n.story ? h('p', { class: 'story', text: n.story }) : null,
          h('p', { class: 'story' }, h('a', { class: 'linkish', href: 'making.html', text: '제작 과정 자세히 →' }))))));
    }

    // V10 다음에 볼 영상
    var others = (next ? [next] : []).concat(known.filter(function (x) { return x !== v && x !== next; })).slice(0, 4);
    if (others.length) {
      below.appendChild(rv(h('section', { class: 'sec' }, secHead('다음에 볼 영상', null, '모든 영상 보기 →', 'videos.html'), h('div', { class: 'rail' }, others.map(card)))));
    }
  }
  function lightbox(src) {
    var opener = document.activeElement;
    var box = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': '장면 이미지 (Esc 로 닫기)', tabindex: '-1' }, h('img', { src: src, alt: '장면 이미지' }));
    function close() { box.remove(); document.removeEventListener('keydown', key); if (opener && opener.focus) opener.focus(); }
    function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'Tab') e.preventDefault(); }
    box.addEventListener('click', close);
    document.addEventListener('keydown', key);
    document.body.appendChild(box);
    box.focus();
  }

  // ---------- 캐릭터 ----------
  function renderCharacters(videos, chars, site) {
    var byId = {};
    chars.forEach(function (c) { byId[c.id] = c; });
    add($('chars'), chars.map(function (c, i) {
      var eps = videos.filter(function (v) { return hasInfo(v) && (v.cast || []).indexOf(c.id) > -1; });
      return rv(h('article', { class: 'char', id: c.id },
        h('div', { class: 'portrait', style: c.image ? bg(c.image) : 'background-color:' + color(c.color) + '33' },
          !c.image && c.face ? h('img', { src: c.face, alt: c.name + ' 얼굴 그림', loading: 'lazy' }) : null),
        h('div', { class: 'body' },
          h('h2', { text: c.name }),
          h('p', { class: 'role', text: c.role }),
          h('p', { text: c.bio }),
          h('h3', { text: '말버릇' }),
          h('div', { class: 'phrases' }, (c.catchphrases || []).map(function (p) { return h('span', { class: 'chip', lang: 'en', text: p }); })),
          h('h3', { text: '특징' }),
          h('ul', { class: 'traits' }, (c.traits || []).map(function (t) { return h('li', { text: t }); })),
          eps.length ? h('h3', { text: '등장 영상' }) : null,
          eps.length ? h('div', { class: 'phrases' }, eps.map(function (v) { return h('a', { class: 'chip', style: 'background:var(--card)', href: videoUrl(v), text: v.episode + ' ' + v.title }); })) : null)), i);
    }));
    var rel = site.relation;
    if (rel) {
      $('relation').appendChild(rv(h('div', { class: 'relation' },
        h('p', { class: 'rel-line', text: rel.line }),
        h('div', { class: 'talk' }, (rel.talk || []).map(function (t, i) {
          var c = byId[t.who] || {};
          return h('div', { class: 'bubble' + (i % 2 ? ' r' : '') },
            c.face ? h('img', { src: c.face, alt: c.name || '', loading: 'lazy' }) : null,
            h('div', {}, h('b', { lang: 'en', text: t.en }), h('small', { text: t.ko })));
        })))));
    }
    // 주소의 #baby 처럼 특정 캐릭터로 바로 온 경우, 카드가 그려진 뒤에 그곳으로 간다.
    if (location.hash) { var t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) t.scrollIntoView(); }
  }

  // ---------- 제작 과정 ----------
  function renderMaking(videos, chars, site) {
    var steps = site.pipeline || [];
    var detail = h('div', { class: 'box flow-detail', id: 'flow-detail', 'aria-live': 'polite' });
    var buttons = [];
    function pick(i) {
      var s = steps[i];
      buttons.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
      detail.textContent = '';
      add(detail, [h('span', { class: 'tool', text: s.tool }), h('h3', { text: (i + 1) + '. ' + s.title }), h('p', { text: s.desc }), h('p', { class: 'out', text: '결과물: ' + s.output })]);
    }
    add($('flow'), [
      h('ol', { class: 'flow' }, steps.map(function (s, i) {
        var b = h('button', { type: 'button', 'aria-controls': 'flow-detail', 'aria-pressed': 'false', onclick: function () { pick(i); } }, h('i', { text: String(i + 1) }), h('span', { text: s.title }));
        buttons.push(b);
        return h('li', {}, b);
      })),
      detail
    ]);
    if (steps.length) pick(0);

    var s = site.sample;
    if (s) {
      var ph = function (src, label) { return h('div', { class: 'ph', style: bg(src) }, src ? null : label); };
      add($('chain'), [
        h('p', { class: 'meta', text: s.shot }),
        h('div', { class: 'chain' },
          rv(h('div', { class: 'tile' }, h('em', { text: '① 대본 한 줄' }), s.script), 0),
          rv(h('div', { class: 'tile' }, h('em', { text: '② 이미지 프롬프트 (일부)' }), h('code', { lang: 'en', text: s.prompt }),
            h('button', { class: 'btn ghost sm', type: 'button', text: '프롬프트 복사', onclick: function () { copyText(s.prompt, '프롬프트를 복사했어요'); } })), 1),
          rv(h('div', { class: 'tile' }, h('em', { text: '③ 시작 이미지' }), ph(s.startImage, '이미지 준비 중')), 2),
          rv(h('div', { class: 'tile' }, h('em', { text: '④ 완성 장면' }), ph(s.finalImage, '영상 준비 중')), 3))
      ]);
    }
    add($('tools'), (site.tools || []).map(function (t) { return h('div', { class: 'tool-card' }, h('b', { text: t.name }), h('span', { text: t.role })); }));
    add($('principles'), (site.principles || []).map(function (p) { return h('li', { text: p }); }));
  }

  // ---------- 소개 ----------
  function renderAbout(videos, chars, site) {
    var all = [];
    add($('faq'), (site.faq || []).map(function (f) {
      var d = h('details', { class: 'faq', name: 'faq' }, h('summary', { text: f.q }), h('p', { text: f.a }));
      d.addEventListener('toggle', function () { if (d.open) all.forEach(function (o) { if (o !== d) o.open = false; }); });
      all.push(d);
      return d;
    }));
    var yt = httpsUrl(site.youtubeChannel);
    add($('maker'), [
      h('b', { text: site.maker }),
      h('span', { text: yt ? '문의는 YouTube 채널 댓글로 남겨 주세요.' : 'YouTube 채널은 첫 영상과 함께 엽니다.' }),
      yt ? h('a', { href: yt, target: '_blank', rel: 'noopener', text: 'YouTube 채널 →' }) : null
    ]);
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }

  // ---------- 시작 ----------
  var renderers = { home: renderHome, videos: renderVideos, video: renderVideo, characters: renderCharacters, making: renderMaking, about: renderAbout };
  Promise.all([getJson('videos.json'), getJson('characters.json'), getJson('site.json')])
    .then(function (d) {
      chrome(d[2], d[0]);
      if (renderers[page]) renderers[page](d[0], d[1], d[2]);
      reveal();
    })
    .catch(function (err) {
      if (window.console) console.error(err);
      [].forEach.call(document.querySelectorAll('[data-reveal]'), function (e) { e.classList.add('in'); });
      document.querySelector('main').appendChild(h('p', { class: 'empty', text: '내용을 불러오지 못했습니다. 파일을 직접 열었다면 미리보기 서버로 열어 주세요.' }));
    });
})();
