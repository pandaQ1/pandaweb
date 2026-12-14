/**
 * Panda 项目中心 —— 路由与页面拼装
 * 路由：#/        首页（搜索框 + 项目热门推荐）
 *       #/c/<合集>  合集页（按热度从高到低）
 *       #/p/<项目>  项目详情
 * 依赖：assets/plugins.data.js（数据）、assets/ui.js（组件）、assets/fx.js（动效，可选）
 */
(function () {
  'use strict';

  var UI = window.PandaUI;
  if (!UI) {
    console.error('[site] 缺少 assets/ui.js');
    return;
  }
  var esc = UI.esc;
  var PROJECTS = UI.projects;
  var CATEGORIES = UI.categories;
  var SITE = UI.site;
  var FX = window.PandaFX;

  /* ============ 通用小块 ============ */

  function badgesHtml(p) {
    return (p.badges || []).map(function (b) {
      return '<span class="badge">' + esc(b) + '</span>';
    }).join('');
  }

  function memberNoteHtml(p) {
    if (!p.membership) return '';
    var m = p.membership;
    return (
      '<div class="member-note' + (m.required ? ' required' : '') + '" data-reveal>' +
        '<span class="member-badge">' + esc(m.label || (m.required ? 'PRO 会员' : '免费可用')) + '</span>' +
        '<span class="member-text">' + esc(m.note || '') + '</span>' +
        '<a class="member-link" href="account.html">账号与会员 →</a>' +
      '</div>'
    );
  }

  function stepsHtml(p) {
    var zipName = p && p.download ? p.download.file.split('/').pop() : '插件安装包.zip';
    return (
      '<div class="steps">' +
        '<div class="step" data-reveal><h3>下载并解压 zip</h3>' +
          '<p>下载 <code>' + esc(zipName) + '</code>，解压到任意固定位置（安装后不要删除这个文件夹）。</p></div>' +
        '<div class="step" data-reveal><h3>打开扩展管理页</h3>' +
          '<p>地址栏输入 <code>edge://extensions</code>（Chrome 为 <code>chrome://extensions</code>）回车。' +
          '<button class="mini-copy" type="button" data-copy="edge://extensions">复制地址</button></p></div>' +
        '<div class="step" data-reveal><h3>开启开发人员模式</h3>' +
          '<p>打开页面左侧（或右上角）的「开发人员模式 / 开发者模式」开关。</p></div>' +
        '<div class="step" data-reveal><h3>加载解压缩的扩展</h3>' +
          '<p>点击「加载解压缩的扩展」，选中刚解压出的文件夹（里面应有 <code>manifest.json</code>），完成 ✅</p></div>' +
      '</div>' +
      '<p class="note" data-reveal>手动安装的扩展不会自动更新：新版本在同一页面点「重新加载」即可；建议先移除旧版再加载新版。</p>'
    );
  }

  function whyHtml() {
    return (
      '<details class="why" data-reveal>' +
        '<summary>为什么点一下不能自动装进浏览器？</summary>' +
        '<div class="why-body">' +
          '<p>浏览器从安全角度禁止网页静默安装扩展：如果任意网站都能往浏览器里装插件，恶意站点就能随意窃取数据。' +
          '历史上 Chrome 的 <code>chrome.webstore.install()</code>「内联安装」接口已在 Chrome 71 被移除，' +
          'Edge / Chrome 现在只保留两条合法通道：</p>' +
          '<ul>' +
            '<li><strong>商店安装（最接近「点一下就装好」）</strong>：上架 Edge 加载项 / Chrome 网上应用店后，' +
            '点上面的商店按钮 → 浏览器弹出确认框 → 确认即装好，并且后续自动更新；</li>' +
            '<li><strong>本地 zip + 开发者模式</strong>：直接用本站压缩包安装，无需等待审核，但不会自动更新。</li>' +
          '</ul>' +
          '<p>所以本站的做法是：<strong>zip 直链下载始终可用</strong>，商店按钮在上架后自动变成一键安装；' +
          '企业内网批量部署可用 <code>ExtensionInstallForcelist</code> 策略静默安装（需管理员权限）。</p>' +
        '</div>' +
      '</details>'
    );
  }

  function featuresHtml(p) {
    return (p.features || []).map(function (f) {
      return (
        '<div class="card" data-reveal>' +
          '<div class="ico" aria-hidden="true">' + f.icon + '</div>' +
          '<h3>' + esc(f.title) + '</h3>' +
          '<p>' + esc(f.desc) + '</p>' +
          (f.tag ? '<span class="tag">' + esc(f.tag) + '</span>' : '') +
        '</div>'
      );
    }).join('');
  }

  function permsHtml(p) {
    var rows = (p.permissions || []).map(function (x) {
      return '<tr><td><code>' + esc(x.name) + '</code></td><td>' + esc(x.purpose) + '</td></tr>';
    }).join('');
    return rows ? '<table class="data"><tr><th>权限 / 范围</th><th>用途</th></tr>' + rows + '</table>' : '';
  }

  /* ============ 排行榜卡片（首页热门推荐 / 合集页 / 搜索结果共用） ============ */

  function cardHtml(p, rank) {
    var cat = UI.categoryById(p.category);
    var bullets = (p.features || []).slice(0, 3).map(function (f) {
      return '<li><span class="li-ico" aria-hidden="true">' + f.icon + '</span>' + esc(f.title) + '</li>';
    }).join('');
    var dl = p.download
      ? '<a class="btn btn-ghost sm" href="' + esc(UI.dlHref(p)) + '" download>⬇ 下载 ' + esc(UI.versionLabel(p)) + '</a>'
      : '';
    return (
      '<article class="pcard" data-reveal>' +
        '<div class="pcard-rank">' +
          '<span class="rank-no' + (rank <= 3 ? ' top' : '') + '" aria-label="热度第 ' + rank + ' 名">NO.' + rank + '</span>' +
          '<span class="heat" title="热度">🔥 ' + esc(UI.heatText(p.heat)) + '</span>' +
        '</div>' +
        '<div class="pcard-head">' +
          UI.icon(p, 'pcard-ico', 46) +
          '<div class="pcard-title">' +
            '<h3>' + esc(p.name) + '</h3>' +
            '<span class="pcard-ver">' + esc(cat ? cat.name : '') + (p.download ? ' · ' + esc(UI.versionLabel(p)) : '') + '</span>' +
          '</div>' +
        '</div>' +
        '<p class="pcard-tag">' + esc(p.tagline || p.summary || '') + '</p>' +
        (bullets ? '<ul class="pcard-list">' + bullets + '</ul>' : '') +
        (p.stores ? '<div class="pcard-stores">' + UI.storePills(p, { size: 'sm' }) + '</div>' : '') +
        '<div class="pcard-foot">' +
          '<a class="btn btn-primary sm" href="#/p/' + esc(p.id) + '">查看详情</a>' + dl +
        '</div>' +
      '</article>'
    );
  }

  function gridHtml(list) {
    return list.map(function (p, i) { return cardHtml(p, i + 1); }).join('');
  }

  /* ============ 首页：搜索框 + 项目热门推荐 ============ */

  var SEARCH_HINTS = ['翻译', 'B站', '视频', '下载', '浏览器插件'];

  function renderHub() {
    var hot = UI.hotProjects();
    var hints = SEARCH_HINTS.map(function (h) {
      return '<button class="hint-chip" type="button" data-search="' + esc(h) + '">' + esc(h) + '</button>';
    }).join('');
    var catCards = CATEGORIES.map(function (c) {
      var n = UI.projectsIn(c.id).length;
      return '<a class="cat-card" href="#/c/' + esc(c.id) + '" data-reveal>' +
        '<span class="cat-ico" aria-hidden="true">' + esc(c.icon || '📦') + '</span>' +
        '<span class="cat-body"><b>' + esc(c.name) + '</b><span>' + esc(c.desc || '') + '</span></span>' +
        '<span class="cat-count">' + n + ' 个项目 →</span>' +
      '</a>';
    }).join('');

    return (
      UI.nav('') +
      '<main>' +
        '<section class="hub-hero">' +
          '<div class="hero-bg" aria-hidden="true">' +
            '<span class="glow g1" data-parallax="0.16"></span>' +
            '<span class="glow g2" data-parallax="0.09"></span>' +
            '<span class="dotgrid" data-parallax="0.05"></span>' +
          '</div>' +
          '<div class="container hero-inner">' +
            '<p class="kicker" data-reveal>' + esc(SITE.name) + '</p>' +
            '<h1 data-reveal>想找什么，<span class="hl">搜一下</span></h1>' +
            '<form class="search-box" id="searchForm" role="search" data-reveal>' +
              '<span class="search-ico" aria-hidden="true">🔍</span>' +
              '<input class="search-input" id="searchInput" type="search" name="q" placeholder="搜索项目、功能或关键词…" aria-label="搜索项目" autocomplete="off" value="' + esc(searchState.q) + '" />' +
              '<button class="btn btn-primary search-btn" type="submit">搜索</button>' +
            '</form>' +
            '<div class="search-hints" data-reveal><span>热门搜索</span>' + hints + '</div>' +
            '<p class="search-meta" data-reveal>共 ' + PROJECTS.length + ' 个项目 · ' + CATEGORIES.length + ' 个合集 · 按热度从高到低排行</p>' +
          '</div>' +
        '</section>' +

        '<section class="section" id="hot">' +
          '<div class="container">' +
            '<div class="section-head" data-reveal>' +
              '<div class="kicker">Hot</div>' +
              '<h2>项目热门推荐</h2>' +
              '<p>按热度从高到低排名，从左往右逐行陈列；每个项目都有独立详情与隐私政策。</p>' +
            '</div>' +
            '<div class="rank-grid">' + gridHtml(hot) + '</div>' +
          '</div>' +
        '</section>' +

        '<section class="section" id="searchResults" hidden>' +
          '<div class="container">' +
            '<div class="section-head" data-reveal>' +
              '<div class="kicker">Search</div>' +
              '<h2 id="searchTitle">搜索结果</h2>' +
              '<p id="searchSummary"></p>' +
            '</div>' +
            '<div class="rank-grid" id="searchGrid"></div>' +
            '<div class="empty-state" id="searchEmpty" hidden>' +
              '<div class="ico" aria-hidden="true">🔍</div>' +
              '<h3>没有找到相关项目</h3>' +
              '<p>换个关键词试试，或者回到 <a class="inline-link" href="#/" data-search-clear>项目热门推荐</a> 看看。</p>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="section" id="cats">' +
          '<div class="container">' +
            '<div class="section-head" data-reveal>' +
              '<div class="kicker">Collections</div>' +
              '<h2>按合集浏览</h2>' +
              '<p>浏览器插件、电脑软件、Mac 软件、iOS 软件、安卓软件——每个合集内部同样按热度从高到低排列。</p>' +
            '</div>' +
            '<div class="cat-grid">' + catCards + '</div>' +
          '</div>' +
        '</section>' +

        '<section class="section" id="about">' +
          '<div class="container">' +
            '<div class="section-head" data-reveal>' +
              '<div class="kicker">Principles</div><h2>做项目的几条底线</h2>' +
            '</div>' +
            '<div class="grid">' +
              '<div class="card" data-reveal><div class="ico" aria-hidden="true">🔒</div><h3>本地优先</h3>' +
                '<p>设置、历史、生词本等数据默认只存在你的设备里；卸载即清除，没有云端账号也能用。</p>' +
                '<span class="tag">无埋点 · 无遥测</span></div>' +
              '<div class="card" data-reveal><div class="ico" aria-hidden="true">🚫</div><h3>不注入远程代码</h3>' +
                '<p>所有脚本随安装包下发，不从服务器下载执行；这也符合 Edge / Chrome 应用商店的审核要求。</p>' +
                '<span class="tag">MV3 合规</span></div>' +
              '<div class="card" data-reveal><div class="ico" aria-hidden="true">🧾</div><h3>写明联网点</h3>' +
                '<p>隐私政策按模块逐条列出「什么时候联网、把什么发给了谁」，只用最少必要数据。</p>' +
                '<a class="inline-link" href="privacy.html">查看隐私政策 →</a></div>' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</main>' +
      UI.footer()
    );
  }

  /* ============ 合集页（按热度从高到低） ============ */

  function renderCategory(cat) {
    var items = UI.projectsIn(cat.id);
    var body = items.length
      ? '<div class="rank-grid">' + gridHtml(items) + '</div>'
      : '<div class="empty-state" data-reveal>' +
          '<div class="ico" aria-hidden="true">' + esc(cat.icon || '📦') + '</div>' +
          '<h3>「' + esc(cat.name) + '」合集还在整理中</h3>' +
          '<p>这一类还没有收录项目。先去首页看看 <a class="inline-link" href="#/">项目热门推荐</a>，' +
          '或者到 <a class="inline-link" href="privacy.html?m=' + esc(cat.id) + '">' + esc(cat.moduleName || cat.name + '模块') + '</a> 了解隐私说明。</p>' +
          '<a class="btn btn-primary" href="#/">回到首页</a>' +
        '</div>';

    return (
      UI.nav(cat.id) +
      '<main>' +
        '<div class="container page-head">' +
          '<p class="kicker" data-reveal>' + esc(cat.kicker || 'Collection') + '</p>' +
          '<h1 data-reveal>' + esc(cat.name) + '</h1>' +
          '<p class="meta" data-reveal>' + esc(cat.desc || '') + '</p>' +
          '<p class="meta" data-reveal>' + items.length + ' 个项目 · 按热度从高到低排名，从左往右逐行陈列' +
            ' · <a class="inline-link" href="privacy.html?m=' + esc(cat.id) + '">' + esc(cat.moduleName || cat.name + '模块') + '</a></p>' +
        '</div>' +
        '<div class="container" style="padding-bottom:84px">' + body + '</div>' +
      '</main>' +
      UI.footer()
    );
  }

  /* ============ 项目详情 ============ */

  function renderPlugin(p) {
    var cat = UI.categoryById(p.category);
    var catName = cat ? cat.name : '全部项目';
    var catHref = cat ? '#/c/' + esc(cat.id) : '#/';
    var downloadCta = p.download
      ? '<a class="btn btn-primary" href="' + esc(UI.dlHref(p)) + '" download>⬇ 下载 ' + esc(UI.versionLabel(p)) + '</a>'
      : '';
    var storesHtml = p.stores ? UI.storePills(p, { align: 'left' }) : '';

    var installSection = p.download
      ? '<section class="section" id="install">' +
          '<div class="container">' +
            '<div class="section-head" data-reveal>' +
              '<div class="kicker">Install</div><h2>手动安装</h2>' +
              '<p>适用于 Edge / Chrome / 其他 Chromium 内核浏览器，约 1 分钟。</p>' +
            '</div>' +
            stepsHtml(p) + whyHtml() + UI.pkgMeta(p) +
          '</div>' +
        '</section>'
      : '';

    var featuresSection = (p.features && p.features.length)
      ? '<section class="section" id="features">' +
          '<div class="container">' +
            '<div class="section-head" data-reveal>' +
              '<div class="kicker">Features</div><h2>' + esc(p.shortName || p.name) + '能做什么</h2>' +
              '<p>' + esc(p.tagline || '') + '</p>' +
            '</div>' +
            '<div class="grid">' + featuresHtml(p) + '</div>' +
          '</div>' +
        '</section>'
      : '';

    var privacySection = (p.permissions && p.permissions.length)
      ? '<section class="section" id="privacy">' +
          '<div class="container">' +
            '<div class="section-head" data-reveal>' +
              '<div class="kicker">Privacy</div><h2>权限与隐私</h2>' +
              '<p>这是「' + esc(p.shortName || p.name) + '」申请的全部权限与用途；完整政策见 ' +
              '<a class="inline-link" href="privacy.html?p=' + encodeURIComponent(p.id) + '">隐私政策</a>。</p>' +
            '</div>' +
            '<div class="perm-wrap" data-reveal>' + permsHtml(p) + '</div>' +
          '</div>' +
        '</section>'
      : '';

    return (
      UI.nav(p.category) +
      '<main>' +
        '<div class="sticky-bar"><div class="container crumb-row">' +
          '<a class="crumb" href="' + catHref + '">← ' + esc(catName) + '</a>' +
          UI.chips(p.id) +
        '</div></div>' +

        '<section class="detail-hero">' +
          '<div class="hero-bg" aria-hidden="true">' +
            '<span class="glow g1" data-parallax="0.12"></span>' +
            '<span class="dotgrid" data-parallax="0.04"></span>' +
          '</div>' +
          '<div class="container">' +
            '<div class="detail-top">' +
              '<div class="detail-ico-wrap" data-parallax="-0.06">' + UI.icon(p, 'detail-ico', 84) + '</div>' +
              '<div class="detail-head" data-reveal>' +
                '<p class="detail-kicker">' + esc(p.shortName || catName) + '</p>' +
                '<h1>' + esc(p.name) + ' <span class="ver-pill">' + esc(UI.versionLabel(p)) + '</span></h1>' +
                '<p class="detail-tag">' + esc(p.tagline || '') + '</p>' +
              '</div>' +
            '</div>' +
            '<p class="sub" data-reveal>' + esc(p.summary || '') + '</p>' +
            '<div class="hero-actions" data-reveal>' +
              storesHtml +
              '<div class="cta-row">' + downloadCta +
                (p.download ? '<a class="btn btn-ghost" href="#/" data-goto="install">安装步骤</a>' : '') +
                '<a class="btn btn-ghost" href="privacy.html?p=' + encodeURIComponent(p.id) + '">隐私政策</a>' +
              '</div>' +
            '</div>' +
            '<div class="hero-badges" data-reveal>' +
              '<span class="heat-chip">🔥 热度 ' + esc(UI.heatText(p.heat)) + '</span>' +
              '<span class="badge">' + esc(catName) + '</span>' + badgesHtml(p) +
            '</div>' +
            memberNoteHtml(p) +
          '</div>' +
        '</section>' +

        installSection + featuresSection + privacySection +
      '</main>' +
      UI.footer()
    );
  }

  /* ============ 搜索 ============ */

  var searchState = { q: '' };

  function applySearch(q) {
    searchState.q = String(q == null ? '' : q);
    var resultsEl = document.getElementById('searchResults');
    if (!resultsEl) return;
    var hot = document.getElementById('hot');
    var cats = document.getElementById('cats');
    var about = document.getElementById('about');
    var query = searchState.q.trim();

    if (!query) {
      resultsEl.setAttribute('hidden', '');
      if (hot) hot.removeAttribute('hidden');
      if (cats) cats.removeAttribute('hidden');
      if (about) about.removeAttribute('hidden');
      return;
    }

    var list = UI.searchProjects(query);
    resultsEl.removeAttribute('hidden');
    if (hot) hot.setAttribute('hidden', '');
    if (cats) cats.setAttribute('hidden', '');
    if (about) about.setAttribute('hidden', '');

    var titleEl = document.getElementById('searchTitle');
    var summaryEl = document.getElementById('searchSummary');
    var gridEl = document.getElementById('searchGrid');
    var emptyEl = document.getElementById('searchEmpty');
    if (titleEl) titleEl.textContent = '搜索「' + query + '」';
    if (summaryEl) summaryEl.textContent = list.length
      ? '找到 ' + list.length + ' 个相关项目，按热度从高到低排列'
      : '没有找到相关项目，换个关键词试试';
    if (gridEl) {
      gridEl.innerHTML = gridHtml(list);
      if (list.length) gridEl.removeAttribute('hidden');
      else gridEl.setAttribute('hidden', '');
    }
    if (emptyEl) {
      if (list.length) emptyEl.setAttribute('hidden', '');
      else emptyEl.removeAttribute('hidden');
    }
    if (FX) FX.refresh();
  }

  /* ============ 路由 ============ */

  var lastRoute = null;

  function parseRoute() {
    var hash = location.hash.replace(/^#\/?/, '');
    var c = /^c\/([\w-]+)/.exec(hash);
    if (c) return { name: 'category', id: c[1] };
    var m = /^p\/([\w-]+)/.exec(hash);
    if (m) return { name: 'plugin', id: m[1] };
    return { name: 'hub' };
  }

  function setMeta(title, description) {
    document.title = title;
    var el = document.querySelector('meta[name="description"]');
    if (el && description) el.setAttribute('content', description);
  }

  function render() {
    var app = document.getElementById('app');
    if (!app) return;
    var route = parseRoute();

    if (route.name === 'plugin') {
      var p = UI.byId(route.id);
      if (p) {
        searchState.q = '';
        app.innerHTML = renderPlugin(p);
        setMeta(p.name + ' ' + UI.versionLabel(p) + ' — ' + SITE.name, p.summary || p.tagline);
        document.documentElement.setAttribute('data-plugin', p.id);
        document.documentElement.setAttribute('data-category', p.category || '');
        if (lastRoute !== 'p:' + p.id) window.scrollTo(0, 0);
        lastRoute = 'p:' + p.id;
        if (FX) FX.refresh();
        return;
      }
    }

    if (route.name === 'category') {
      var cat = UI.categoryById(route.id);
      if (cat) {
        searchState.q = '';
        app.innerHTML = renderCategory(cat);
        setMeta(cat.name + ' — ' + SITE.name, cat.desc || (SITE.name + ' · ' + cat.name));
        document.documentElement.setAttribute('data-plugin', '');
        document.documentElement.setAttribute('data-category', cat.id);
        if (lastRoute !== 'c:' + cat.id) window.scrollTo(0, 0);
        lastRoute = 'c:' + cat.id;
        if (FX) FX.refresh();
        return;
      }
    }

    app.innerHTML = renderHub();
    setMeta(SITE.name + ' — 找项目，从搜索开始', SITE.summary || '');
    document.documentElement.setAttribute('data-plugin', '');
    document.documentElement.setAttribute('data-category', '');
    if (lastRoute !== 'hub') window.scrollTo(0, 0);
    lastRoute = 'hub';
    if (FX) FX.refresh();
    if (searchState.q.trim()) {
      var input = document.getElementById('searchInput');
      if (input) input.value = searchState.q;
      applySearch(searchState.q);
    }
  }

  /* ============ 交互 ============ */

  function scrollToSection(id) {
    var target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: FX && FX.enabled ? 'smooth' : 'auto', block: 'start' });
      return true;
    }
    return false;
  }

  /** 导航里的「安装」：当前页有区块就滚，没有就回首页再滚，跨页时记住目标 */
  function gotoSection(id) {
    if (scrollToSection(id)) return;
    if (!document.getElementById('app')) {
      try { sessionStorage.setItem('panda-goto', id); } catch (e) { /* ignore */ }
      location.href = 'index.html';
      return;
    }
    location.hash = '#/';
    setTimeout(function () { scrollToSection(id); }, 90);
  }

  function bind() {
    document.addEventListener('click', function (e) {
      var copyBtn = e.target.closest('[data-copy]');
      if (copyBtn) {
        e.preventDefault();
        UI.copyText(copyBtn.getAttribute('data-copy'), copyBtn);
        return;
      }

      var searchBtn = e.target.closest('[data-search]');
      if (searchBtn) {
        e.preventDefault();
        var q = searchBtn.getAttribute('data-search') || '';
        var input = document.getElementById('searchInput');
        if (input) input.value = q;
        applySearch(q);
        return;
      }

      var clearBtn = e.target.closest('[data-search-clear]');
      if (clearBtn) {
        e.preventDefault();
        var input2 = document.getElementById('searchInput');
        if (input2) input2.value = '';
        applySearch('');
        return;
      }

      var goto = e.target.closest('[data-goto]');
      if (goto) {
        e.preventDefault();
        gotoSection(goto.getAttribute('data-goto'));
        return;
      }
    });

    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'searchInput') applySearch(e.target.value);
    });

    document.addEventListener('submit', function (e) {
      if (e.target && e.target.id === 'searchForm') {
        e.preventDefault();
        var input = document.getElementById('searchInput');
        applySearch(input ? input.value : '');
      }
    });

    window.addEventListener('hashchange', function () {
      render();
      UI.initTheme();
    });
  }

  /* ============ 启动 ============ */

  function ready() {
    try {
      // 只在首页把旧链接 ?p=<id> 换成 hash 路由（privacy.html 自己也用 ?p=）
      var isIndex = /(?:^|\/)(index\.html)?$/.test(location.pathname);
      var q = new URLSearchParams(location.search).get('p');
      if (isIndex && q && UI.byId(q) && !/^#\/?p\//.test(location.hash)) {
        location.replace(location.pathname + '#/p/' + q);
        return;
      }
    } catch (e) { /* ignore */ }

    if (!PROJECTS.length) {
      var app = document.getElementById('app');
      if (app) {
        app.innerHTML = '<div class="container" style="padding:80px 24px">' +
          '<h1>数据未生成</h1><p>请先运行 <code>node tools/build.mjs</code> 生成 assets/plugins.data.js。</p></div>';
      }
      return;
    }
    render();
    UI.initTheme();
    bind();

    // 从 account.html 等非 SPA 页跳回来时，恢复「要滚到哪个区块」
    var pending = null;
    try { pending = sessionStorage.getItem('panda-goto'); } catch (e) { /* ignore */ }
    if (pending) {
      try { sessionStorage.removeItem('panda-goto'); } catch (e) { /* ignore */ }
      setTimeout(function () { scrollToSection(pending); }, 60);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
})();
