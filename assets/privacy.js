/**
 * 隐私政策页：按合集分成不同模块
 *   privacy.html                默认显示第一个模块（浏览器插件模块）
 *   privacy.html?m=<合集id>     指定模块（browser / desktop / mac / ios / android）
 *   privacy.html?p=<项目id>     单个项目的完整隐私政策（模块标签仍可切换）
 * 模块通则来自 assets/plugins.data.js 的 PANDA_CATEGORIES，项目政策来自 PANDA_PROJECTS。
 */
(function () {
  'use strict';

  var UI = window.PandaUI || {};
  var PROJECTS = UI.projects || window.PANDA_PROJECTS || [];
  var CATEGORIES = UI.categories || window.PANDA_CATEGORIES || [];
  var SITE = UI.site || window.PANDA_SITE || {};
  var FX = window.PandaFX;

  var esc = UI.esc || function (s) { return String(s == null ? '' : s); };
  var navHtml = UI.nav || function () { return ''; };
  var footerHtml = UI.footer || function () { return ''; };
  var iconHtml = UI.icon || function () { return ''; };

  function byId(id) {
    for (var i = 0; i < PROJECTS.length; i += 1) if (PROJECTS[i].id === id) return PROJECTS[i];
    return null;
  }

  function catById(id) {
    for (var i = 0; i < CATEGORIES.length; i += 1) if (CATEGORIES[i].id === id) return CATEGORIES[i];
    return null;
  }

  function byHeat(a, b) { return (Number(b.heat) || 0) - (Number(a.heat) || 0); }

  function projectsOf(catId) {
    return PROJECTS.filter(function (p) { return p.category === catId; }).slice().sort(byHeat);
  }

  function sectionHtml(s, i) {
    var out = '<h2' + (i < 2 ? ' data-reveal' : '') + '>' + esc(s.h) + '</h2>';
    if (s.p) {
      out += s.p.map(function (t) {
        return '<p' + (i < 2 ? ' data-reveal' : '') + '>' + esc(t) + '</p>';
      }).join('');
    }
    if (s.list) {
      out += '<ul' + (i < 2 ? ' data-reveal' : '') + '>' + s.list.map(function (t) {
        return '<li>' + esc(t) + '</li>';
      }).join('') + '</ul>';
    }
    if (s.table) {
      out += '<table class="data">' +
        '<tr>' + s.table.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>' +
        s.table.rows.map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
        }).join('') +
        '</table>';
    }
    return out;
  }

  /** 顶部模块标签：浏览器插件模块 / 电脑软件模块 / … */
  function moduleTabs(activeCatId) {
    var tabs = CATEGORIES.map(function (c) {
      var on = c.id === activeCatId;
      return '<a class="module-tab' + (on ? ' active' : '') + '" href="privacy.html?m=' + encodeURIComponent(c.id) + '"' +
        (on ? ' aria-current="page"' : '') + '>' + esc(c.icon || '') + ' ' + esc(c.moduleName || c.name + '模块') + '</a>';
    }).join('');
    return '<nav class="module-tabs" aria-label="隐私政策模块">' + tabs + '</nav>';
  }

  function projectPolicyCard(p) {
    var pr = p.privacy || {};
    var count = pr.sections ? pr.sections.length : 0;
    return '<a class="policy-card" href="privacy.html?p=' + encodeURIComponent(p.id) + '" data-reveal>' +
      iconHtml(p, 'pc-ico', 42) +
      '<span class="pc-body">' +
        '<h3>' + esc(p.name) + '</h3>' +
        '<p>' + (p.download ? 'v' + esc(p.download.version) + ' · ' : '') +
          (pr.updated ? '更新于 ' + esc(pr.updated) : '') +
          (count ? ' · 共 ' + count + ' 节' : '') + '</p>' +
      '</span>' +
      '<span class="pc-go">查看 →</span>' +
    '</a>';
  }

  /** 一个模块的隐私政策页 */
  function modulePage(cat) {
    var pr = cat.privacy || { sections: [] };
    var items = projectsOf(cat.id);
    var itemsHtml = items.length
      ? '<div class="container doc" style="padding-bottom:8px">' +
          '<h2 data-reveal>本模块的项目政策</h2>' +
          '<p data-reveal>「' + esc(cat.moduleName || cat.name + '模块') + '」收录的每个项目都单独成篇，点击查看完整政策。</p>' +
        '</div>' +
        '<div class="container" style="padding-bottom:44px"><div class="policy-list">' +
          items.map(projectPolicyCard).join('') +
        '</div></div>'
      : '<div class="container doc" style="padding-bottom:56px">' +
          '<div class="empty-state" data-reveal>' +
            '<div class="ico" aria-hidden="true">' + esc(cat.icon || '📦') + '</div>' +
            '<h3>本模块暂无项目</h3>' +
            '<p>「' + esc(cat.name) + '」还没有收录项目，下面是这个模块的通用隐私规则；有项目后会在这里逐个列出。</p>' +
          '</div>' +
        '</div>';

    return (
      navHtml(cat.id) +
      '<main>' +
        '<div class="container page-head">' +
          '<p class="kicker" data-reveal>Privacy</p>' +
          '<h1 data-reveal>' + esc(cat.moduleName || cat.name + '模块') + '</h1>' +
          '<p class="meta" data-reveal>' +
            (pr.updated ? '最后更新：' + esc(pr.updated) + ' · ' : '') +
            '共 ' + items.length + ' 个项目 · ' + esc(cat.desc || '') +
          '</p>' +
          moduleTabs(cat.id) +
        '</div>' +
        '<div class="container doc">' +
          (pr.callout ? '<div class="callout" data-reveal>' + esc(pr.callout) + '</div>' : '') +
          (pr.sections || []).map(sectionHtml).join('') +
        '</div>' +
        itemsHtml +
        '<div class="container doc" style="padding-top:0">' +
          '<p class="doc-sub">返回：<a class="inline-link" href="#/c/' + esc(cat.id) + '">' + esc(cat.name) + '合集</a> · ' +
          '<a class="inline-link" href="#/">首页</a></p>' +
        '</div>' +
      '</main>' +
      footerHtml()
    );
  }

  /** 单个项目的完整隐私政策 */
  function policyPage(p) {
    var pr = p.privacy || { sections: [] };
    var cat = catById(p.category);
    var meta = '最后更新：' + esc(pr.updated || '—') +
      ' · 适用于「' + esc(p.name) + '」' +
      (p.download ? '（v' + esc(p.download.version) + ' 及以上版本）' : '');
    return (
      navHtml(p.category) +
      '<main>' +
        '<div class="container page-head">' +
          '<p class="kicker" data-reveal>' + esc(cat ? (cat.moduleName || cat.name + '模块') : '隐私政策') + '</p>' +
          '<h1 data-reveal>' + esc(p.name) + ' · 隐私政策</h1>' +
          '<p class="meta" data-reveal>' + meta + '</p>' +
          moduleTabs(p.category) +
        '</div>' +
        '<div class="container doc">' +
          (pr.callout ? '<div class="callout" data-reveal>' + esc(pr.callout) + '</div>' : '') +
          pr.sections.map(sectionHtml).join('') +
          '<p class="doc-sub" style="margin-top:34px">返回：' +
            (cat ? '<a class="inline-link" href="privacy.html?m=' + encodeURIComponent(cat.id) + '">' + esc(cat.moduleName || cat.name + '模块') + '</a> · ' : '') +
            '<a class="inline-link" href="#/p/' + esc(p.id) + '">' + esc(p.name) + ' 详情</a> · ' +
            '<a class="inline-link" href="#/">首页</a></p>' +
        '</div>' +
      '</main>' +
      footerHtml()
    );
  }

  function run() {
    var app = document.getElementById('app');
    if (!app) return;
    var m = '';
    var id = '';
    try {
      var sp = new URLSearchParams(location.search);
      m = sp.get('m') || '';
      id = sp.get('p') || '';
    } catch (e) { /* ignore */ }

    var p = id ? byId(id) : null;
    if (p) {
      app.innerHTML = policyPage(p);
      document.title = p.name + ' · 隐私政策 — ' + (SITE.name || 'Panda 项目中心');
      var d = document.querySelector('meta[name="description"]');
      if (d) d.setAttribute('content', p.name + ' 的隐私政策：数据存储位置、联网场景、权限用途与第三方服务说明。');
    } else {
      var cat = catById(m) || CATEGORIES[0] || null;
      if (cat) {
        app.innerHTML = modulePage(cat);
        document.title = (cat.moduleName || cat.name + '模块') + ' · 隐私政策 — ' + (SITE.name || 'Panda 项目中心');
      } else {
        app.innerHTML = navHtml('') + '<main><div class="container page-head"><h1 data-reveal>隐私政策</h1>' +
          '<p class="meta" data-reveal>暂无可展示的模块。</p></div></main>' + footerHtml();
        document.title = '隐私政策 — ' + (SITE.name || 'Panda 项目中心');
      }
    }
    if (UI.initTheme) UI.initTheme();
    if (FX) FX.refresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
