// Baby Boss Shorts — fills the pages from videos.json.
// A video is "published" when status is "published" and youtubeId is set.
(function () {
  'use strict';

  function h(tag, attrs) {
    var el = document.createElement(tag);
    for (var k in attrs || {}) {
      if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) continue;
      if (k === 'class') el.className = attrs[k];
      else if (k === 'text') el.textContent = attrs[k];
      else if (k === 'style') el.style.cssText = attrs[k];
      else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }

  function isPublished(v) { return v.status === 'published' && !!v.youtubeId; }
  // Only letters, digits, - and _ are valid in a YouTube id; anything else is dropped.
  function safeId(id) { return String(id || '').replace(/[^A-Za-z0-9_-]/g, ''); }
  function bg(v) { return v.thumbnail ? 'background-image:url("' + encodeURI(v.thumbnail) + '")' : null; }
  function videoUrl(v) { return 'video.html?id=' + encodeURIComponent(v.id); }
  function hasInfo(v) { return !!v.description; }

  function aiNote() {
    return h('span', { class: 'ai' }, h('b', { text: 'AI 패러디' }), '실제 인물의 발언·행동이 아닙니다');
  }

  function card(v) {
    var meta = [v.episode, v.duration].filter(Boolean).join(' · ');
    var inner = [
      h('div', { class: 'thumb', style: bg(v) }, isPublished(v) ? null : h('span', { text: 'COMING SOON' })),
      h('div', { class: 't', text: v.title }),
      h('div', { class: 'm', text: meta })
    ];
    var el = hasInfo(v)
      ? h('a', { class: 'card' + (isPublished(v) ? '' : ' coming'), href: videoUrl(v) })
      : h('div', { class: 'card coming' });
    inner.forEach(function (n) { el.appendChild(n); });
    return el;
  }

  function posterPlayer(v, tilt) {
    return h('a', { class: 'player' + (tilt ? ' tilt' : ''), href: videoUrl(v), style: bg(v), 'aria-label': v.title + ' 보기' },
      v.duration ? h('span', { class: 'dur', text: v.duration }) : null,
      h('span', { class: 'play' }),
      v.quote ? h('div', { class: 'cap', text: v.quote }) : null);
  }

  function renderHome(videos) {
    var hero = document.getElementById('hero');
    var grid = document.getElementById('grid');
    var published = videos.filter(isPublished);
    var feature = published[0] || videos.filter(hasInfo)[0];

    if (feature) {
      var live = isPublished(feature);
      hero.appendChild(h('div', { class: 'txt' },
        h('span', { class: 'kicker', text: (live ? '최신 영상' : '공개 예정') + ' · ' + feature.episode }),
        h('h1', { text: feature.title }),
        h('p', { class: 'desc', text: feature.description }),
        h('div', { class: 'btn-row' }, h('a', { class: 'btn', href: videoUrl(feature), text: live ? '지금 보기' : '미리 보기' })),
        aiNote()));
      hero.appendChild(posterPlayer(feature, true));
    } else {
      hero.appendChild(h('p', { class: 'empty', text: '첫 영상을 준비하고 있습니다.' }));
    }

    document.getElementById('count').textContent = published.length
      ? published.length + '편 공개'
      : '첫 영상 준비 중';
    videos.forEach(function (v) { grid.appendChild(card(v)); });
  }

  function renderVideo(videos) {
    var watch = document.getElementById('watch');
    var id = new URLSearchParams(location.search).get('id');
    var v = videos.filter(function (x) { return x.id === id && hasInfo(x); })[0];

    if (!v) {
      watch.style.display = 'block';
      watch.appendChild(h('div', { class: 'empty' },
        h('p', { text: '영상을 찾을 수 없습니다.' }),
        h('a', { class: 'btn', href: 'index.html', text: '홈으로' })));
      return;
    }

    document.title = v.title + ' · Baby Boss Shorts';
    var live = isPublished(v);
    var yt = safeId(v.youtubeId);

    var player = h('div', { class: 'player', style: live ? null : bg(v) });
    if (live) {
      player.appendChild(h('iframe', {
        src: 'https://www.youtube-nocookie.com/embed/' + yt + '?rel=0&playsinline=1',
        title: v.title,
        allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
        allowfullscreen: true,
        loading: 'lazy',
        referrerpolicy: 'strict-origin-when-cross-origin'
      }));
    } else {
      player.appendChild(h('div', { class: 'soon' }, h('span', { text: '영상 준비 중' })));
    }

    var info = h('div', { class: 'info' },
      h('span', { class: 'kicker', text: (live ? '' : '공개 예정 · ') + v.episode }),
      h('h1', { text: v.title }),
      v.titleEn ? h('p', { class: 'en', text: v.titleEn }) : null,
      h('p', { class: 'desc', text: v.description }),
      h('p', { class: 'meta', text: [v.duration ? '길이 ' + v.duration : '', v.publishedAt ? '게시일 ' + v.publishedAt : ''].filter(Boolean).join(' · ') }),
      h('div', { class: 'notice' },
        h('b', {}, h('span', { class: 'ai-badge', text: 'AI 패러디' }), '실제가 아닙니다'),
        '이 영상은 AI로 제작된 패러디이며, 실제 인물의 발언·행동이 아닙니다.'),
      h('div', { class: 'btn-row' },
        live ? h('a', { class: 'btn', href: 'https://www.youtube.com/shorts/' + yt, target: '_blank', rel: 'noopener', text: 'YouTube에서 보기' }) : null,
        h('a', { class: 'btn ghost', href: 'index.html', text: '목록으로' })));

    watch.appendChild(player);
    watch.appendChild(info);

    var others = videos.filter(function (x) { return x.id !== v.id && hasInfo(x); });
    if (others.length) {
      document.getElementById('more-title').hidden = false;
      var grid = document.getElementById('grid');
      others.forEach(function (x) { grid.appendChild(card(x)); });
    }
  }

  function fail() {
    var main = document.querySelector('main');
    main.appendChild(h('p', { class: 'empty', text: '영상 목록을 불러오지 못했습니다. 파일을 직접 열었다면 미리보기 서버로 열어 주세요.' }));
  }

  var page = document.body.getAttribute('data-page');
  if (page !== 'home' && page !== 'video') return;

  fetch('videos.json', { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (videos) { (page === 'home' ? renderHome : renderVideo)(videos); })
    .catch(fail);
})();
