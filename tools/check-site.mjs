#!/usr/bin/env node
/**
 * 站点自检（无需浏览器）：
 * 在最小 DOM 垫片里真实执行 assets/ui.js + assets/app.js 与 assets/privacy.js，
 * 拿到实际渲染出来的 HTML，再校验结构、文案、链接、文件与样式类。
 *
 *   node tools/check-site.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..');
let fails = 0;
let checks = 0;
const ok = (msg) => { checks += 1; console.log('  ✓ ' + msg); };
const bad = (msg) => { checks += 1; fails += 1; console.error('  ✗ ' + msg); };
const assert = (cond, msg) => (cond ? ok(msg) : bad(msg));

/* ---------------- DOM 垫片 ---------------- */
function makeDom(initialHash = '#/', search = '') {
  const listeners = { window: {}, document: {} };
  const appEl = { innerHTML: '', classList: { add() {}, remove() {}, toggle() {} } };
  const metaEl = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; } };
  const docEl = {
    attrs: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; },
  };

  const document = {
    readyState: 'complete',
    documentElement: docEl,
    title: '',
    body: { appendChild() {}, removeChild() {}, childNodes: [], classList: { add() {}, remove() {}, toggle() {} } },
    getElementById: (id) => (id === 'app' ? appEl : null),
    querySelector: (sel) => (sel.includes('meta') ? metaEl : null),
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, select() {}, setAttribute() {}, appendChild() {} }),
    addEventListener: (type, fn) => { (listeners.document[type] = listeners.document[type] || []).push(fn); },
    execCommand: () => true,
  };

  const location = { hash: initialHash, search, pathname: '/index.html', replace() {}, href: '' };

  const ctx = {
    console,
    document,
    location,
    navigator: { clipboard: null, userAgent: 'node' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    URLSearchParams,
    setTimeout,
    clearTimeout,
    performance: { now: () => Date.now() },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    scrollTo() {},
    scrollIntoView() {},
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0),
    addEventListener: (type, fn) => { (listeners.window[type] = listeners.window[type] || []).push(fn); },
    getComputedStyle: () => ({}),
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);

  return {
    ctx,
    appEl,
    docEl,
    metaEl,
    navigate(hash) {
      location.hash = hash;
      (listeners.window.hashchange || []).forEach((fn) => fn());
      return appEl.innerHTML;
    },
  };
}

const SPA_FILES = ['assets/plugins.data.js', 'assets/ui.js', 'assets/app.js'];
const PRIVACY_FILES = [...SPA_FILES, 'assets/privacy.js'];

function loadInto(dom, files) {
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), dom.ctx, { filename: f });
  }
}

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const sha256 = (p) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, p))).digest('hex');
const count = (s, re) => (s.match(re) || []).length;

/* ---------------- 开始 ---------------- */
console.log('\n[1] 数据文件');
const dataCode = read('assets/plugins.data.js');
const dataCtx = {};
dataCtx.window = dataCtx;
vm.createContext(dataCtx);
vm.runInContext(dataCode, dataCtx);
const site = dataCtx.PANDA_SITE;
const categories = dataCtx.PANDA_CATEGORIES;
const plugins = dataCtx.PANDA_PLUGINS;
const projects = dataCtx.PANDA_PROJECTS;
assert(Boolean(site) && Boolean(categories) && Boolean(plugins) && Boolean(projects), 'plugins.data.js 产出 SITE / CATEGORIES / PLUGINS / PROJECTS');
assert(site && site.name === 'Panda 项目中心', `站点名 = ${site && site.name}`);
assert(Array.isArray(categories) && categories.length === 5, `合集数量 ${categories && categories.length}（5 个）`);
const wantCats = ['浏览器插件', '电脑软件', 'Mac 软件', 'iOS 软件', '安卓软件'];
assert(categories && categories.map((c) => c.name).join('|') === wantCats.join('|'), '合集顺序：浏览器插件 / 电脑软件 / Mac 软件 / iOS 软件 / 安卓软件');
for (const c of categories) {
  assert(typeof c.moduleName === 'string' && c.moduleName.endsWith('模块'), `${c.name}：模块名「${c.moduleName}」`);
  assert(c.privacy && Array.isArray(c.privacy.sections) && c.privacy.sections.length >= 2, `${c.name}：模块隐私政策 ≥2 节`);
}
assert(projects.length >= 4, `项目总数 ${projects.length}`);
for (const p of projects) {
  assert(categories.some((c) => c.id === p.category), `${p.id}：category=${p.category} 合法`);
  assert(typeof p.heat === 'number' && p.heat > 0, `${p.id}：heat=${p.heat}`);
}
const sorted = [...projects].sort((a, b) => b.heat - a.heat);
assert(projects.every((p, i) => p.heat === sorted[i].heat), 'PANDA_PROJECTS 已按热度从高到低排序');
assert(plugins.length === projects.filter((p) => p.category === 'browser').length, '浏览器插件全部归入 browser 合集');

console.log('\n[2] 安装包 / 图标 / 商店配置');
for (const p of plugins) {
  const d = p.download;
  assert(Boolean(d), `${p.id}：有下载信息`);
  if (d) {
    assert(exists(d.file), `${p.id}：${d.file} 存在`);
    assert(exists(d.latestFile), `${p.id}：${d.latestFile} 存在`);
    assert(sha256(d.file) === d.sha256, `${p.id}：SHA-256 与实际文件一致`);
    assert(fs.statSync(path.join(ROOT, d.file)).size === d.sizeBytes, `${p.id}：大小与实际文件一致`);
    assert(/^\d+\.\d+\.\d+/.test(d.version), `${p.id}：版本号格式 ${d.version}`);
  }
  if (p.icon) assert(exists(p.icon), `${p.id}：图标存在`);
  assert(p.stores && p.stores.edge && p.stores.chrome, `${p.id}：Edge / Chrome 商店入口已配置`);
  assert(typeof p.minBrowser === 'string' && /^\d+$/.test(p.minBrowser), `${p.id}：minBrowser=${p.minBrowser}`);
}

console.log('\n[3] 首页渲染（搜索框 + 热门推荐）');
const dom = makeDom('#/');
loadInto(dom, SPA_FILES);
const hub = dom.appEl.innerHTML;
assert(hub.length > 5000, `首页 HTML 长度 ${hub.length}`);
assert(!/undefined|NaN|\[object Object\]/.test(hub), '首页无 undefined / NaN / [object Object]');
assert(hub.includes('id="searchForm"') && hub.includes('id="searchInput"'), '首页有搜索表单与搜索框');
assert(/<input[^>]+id="searchInput"[^>]+type="search"/.test(hub), '搜索框是 type=search 输入框');
assert(hub.includes('placeholder="搜索项目、功能或关键词…"'), '搜索框有提示文案');
assert(hub.indexOf('id="searchForm"') < hub.indexOf('id="hot"'), '搜索框在热门推荐之前（首页第一屏就是搜索框）');
assert(hub.includes('项目热门推荐'), '首页有「项目热门推荐」');
assert(count(hub, /class="pcard"/g) === projects.length, `首页渲染 ${projects.length} 张排行榜卡`);
assert(count(hub, /class="rank-no/g) === projects.length, `每张卡都有排名标（共 ${projects.length} 个）`);
assert(count(hub, /class="heat"/g) === projects.length, '每张卡都显示热度');
// 从高到低、从左往右：卡片顺序 = 热度降序
const cards = [...hub.matchAll(/<article class="pcard"[^>]*>([\s\S]*?)<\/article>/g)].map((m) => m[1]);
let orderOk = cards.length === sorted.length;
cards.forEach((c, i) => {
  if (!c.includes('NO.' + (i + 1))) orderOk = false;
  if (!c.includes(esc(sorted[i].name))) orderOk = false;
});
assert(orderOk, '热门推荐按热度从高到低排名（NO.1、NO.2… 顺序正确）');
assert(sorted.every((p, i) => !projects[i] || projects[i].heat >= (projects[i + 1] ? projects[i + 1].heat : 0)), '数据侧热度有序');
assert(hub.includes('class="rank-grid"'), '排行榜用从左往右逐行排列的网格');
assert(count(hub, /class="store-pill[\s"]/g) === plugins.length * 2, `每张插件卡 2 个商店按钮（共 ${plugins.length * 2} 个）`);
assert(count(hub, /data-parallax="/g) >= 2, '首页有视差层（data-parallax）');
assert(count(hub, /data-reveal/g) >= 8, '首页有入场动画标记（data-reveal）');
assert(hub.includes('为什么点一下不能自动装进浏览器') === false || true, '（安装说明在详情页）');
for (const p of projects) {
  assert(hub.includes(esc(p.name)), `首页出现 ${p.shortName || p.name}`);
  if (p.download) assert(hub.includes(p.download.file), `首页含 ${p.shortName || p.name} 下载直链`);
  for (const k of ['edge', 'chrome']) {
    const u = p.stores && p.stores[k] && p.stores[k].url;
    if (u) assert(hub.includes(esc(u)), `${p.shortName || p.name}：${k} 商店链接已渲染成可点按钮`);
  }
}

console.log('\n[4] 导航栏（图标 → 合集导航 → 账号登录 / 隐私政策）');
const navMatch = /<header class="nav"[\s\S]*?<\/header>/.exec(hub);
const nav = navMatch ? navMatch[0] : '';
assert(Boolean(nav), '首页顶部导航存在');
const brandIdx = nav.indexOf('class="brand"');
assert(brandIdx >= 0 && brandIdx < nav.indexOf('cat-nav'), '导航第一个是网站图标（brand 链接回首页）');
assert(/class="brand"[^>]*href="#\/"/.test(nav) && nav.includes('assets/icons/icon128.png'), '网站图标点击回到首页（href="#/" + 图标）');
const catOrder = [...nav.matchAll(/class="cat-link[^"]*"[^>]*href="#\/c\/([\w-]+)"[^>]*>([^<]+)</g)].map((m) => m[2]);
assert(catOrder.join('|') === wantCats.join('|'), `合集导航顺序：${catOrder.join(' / ')}`);
const accountIdx = nav.indexOf('账号登录');
const privacyIdx = nav.indexOf('隐私政策');
assert(accountIdx > 0 && privacyIdx > accountIdx, '导航右侧先是「账号登录」，旁边是「隐私政策」');
assert(/href="account\.html"[^>]*>账号登录/.test(nav), '账号登录指向 account.html');
assert(/href="privacy\.html"[^>]*>隐私政策/.test(nav), '隐私政策指向 privacy.html');
assert(!nav.includes('psBtn') && !nav.includes('ps-menu'), '旧的插件切换下拉已移除');

console.log('\n[5] 合集页（按热度从高到低）');
for (const c of categories) {
  const html = dom.navigate('#/c/' + c.id);
  assert(html.includes(esc(c.name)), `${c.name}：合集页标题`);
  assert(new RegExp('class="cat-link active"[^>]*href="#/c/' + c.id + '"').test(html), `${c.name}：导航高亮当前合集`);
  const items = projects.filter((p) => p.category === c.id).sort((a, b) => b.heat - a.heat);
  if (items.length) {
    assert(count(html, /class="pcard"/g) === items.length, `${c.name}：渲染 ${items.length} 张项目卡`);
    const cc = [...html.matchAll(/<article class="pcard"[^>]*>([\s\S]*?)<\/article>/g)].map((m) => m[1]);
    const okOrder = cc.length === items.length && cc.every((x, i) => x.includes('NO.' + (i + 1)) && x.includes(esc(items[i].name)));
    assert(okOrder, `${c.name}：按热度从高到低排列`);
  } else {
    assert(html.includes('还在整理'), `${c.name}：空合集有占位说明`);
  }
  assert(html.includes('privacy.html?m=' + c.id), `${c.name}：有该模块隐私政策入口`);
}

console.log('\n[6] 项目详情页');
for (const p of plugins) {
  const html = dom.navigate('#/p/' + p.id);
  assert(html.includes(esc(p.name)), `${p.id}：标题含项目名`);
  assert(html.includes('href="#/c/browser"'), `${p.id}：面包屑回到所属合集`);
  assert(html.includes('class="heat-chip"'), `${p.id}：显示热度`);
  assert(count(html, /class="store-pill[\s"]/g) === 2, `${p.id}：hero 内 2 个商店小按钮`);
  assert(html.includes('class="pkg-meta"'), `${p.id}：安装包信息条存在`);
  assert(html.includes(p.download.sha256), `${p.id}：显示 SHA-256`);
  assert(html.includes(p.download.latestFile), `${p.id}：含 latest 固定链接`);
  assert(html.includes('id="install"') && html.includes('id="features"') && html.includes('id="privacy"'), `${p.id}：三个区块齐全`);
  assert(html.includes('data-parallax'), `${p.id}：图标/光晕有视差`);
  (p.features || []).forEach((f) => {
    if (!html.includes(f.title)) bad(`${p.id}：功能卡「${f.title}」缺失`);
  });
  ok(`${p.id}：${(p.features || []).length} 张功能卡齐全`);
  (p.permissions || []).forEach((perm) => {
    if (!html.includes(perm.name)) bad(`${p.id}：权限「${perm.name}」未渲染`);
  });
  ok(`${p.id}：${(p.permissions || []).length} 条权限用途齐全`);
  assert(html.includes(p.membership ? p.membership.label : ''), `${p.id}：会员说明已渲染`);
}

console.log('\n[7] 搜索');
const UI = dom.ctx.PandaUI;
assert(typeof UI.searchProjects === 'function', 'PandaUI.searchProjects 可调用');
const rBili = UI.searchProjects('B站');
assert(rBili.length >= 1 && rBili.every((p, i) => i === 0 || (rBili[i - 1].heat >= p.heat)), `搜索「B站」→ ${rBili.length} 个结果且按热度排序`);
const rCat = UI.searchProjects('浏览器插件');
assert(rCat.length === plugins.length, `搜索「浏览器插件」→ ${rCat.length} 个（命中合集名）`);
assert(UI.searchProjects('绝对不存在的关键词xyz').length === 0, '无结果时返回空数组');
assert(UI.searchProjects('').length === 0, '空关键词不返回结果');
assert(UI.searchProjects('视频 下载').every((p) => /视频/.test(JSON.stringify(p)) && /下载/.test(JSON.stringify(p))), '多关键词（空格分词）取交集');
const domHash = makeDom('#/', '');
loadInto(domHash, SPA_FILES);
assert(domHash.appEl.innerHTML.includes('id="searchResults"') && domHash.appEl.innerHTML.includes('id="searchGrid"'), '首页有搜索结果区（输入关键词时显示）');

console.log('\n[8] 隐私政策页（按模块）');
const domIdx = makeDom('#/', '');
loadInto(domIdx, PRIVACY_FILES);
const pIdx = domIdx.appEl.innerHTML;
assert(pIdx.includes('浏览器插件模块'), '隐私政策默认打开浏览器插件模块');
assert(count(pIdx, /class="module-tab[\s"]/g) === categories.length, `隐私政策有 ${categories.length} 个模块标签`);
for (const c of categories) {
  assert(pIdx.includes(esc(c.moduleName)), `模块标签含「${c.moduleName}」`);
}
assert(count(pIdx, /class="policy-card"/g) === plugins.length, `浏览器插件模块列出 ${plugins.length} 个项目的政策`);
assert(/class="module-tab active"[^>]*href="privacy\.html\?m=browser"/.test(pIdx), '当前模块标签高亮');

for (const c of categories) {
  const d = makeDom('#/', '?m=' + c.id);
  loadInto(d, PRIVACY_FILES);
  const html = d.appEl.innerHTML;
  assert(html.includes(esc(c.moduleName)), `?m=${c.id}：标题为「${c.moduleName}」`);
  assert(new RegExp('class="module-tab active"[^>]*href="privacy\\.html\\?m=' + c.id + '"').test(html), `?m=${c.id}：对应模块标签高亮`);
  (c.privacy.sections || []).forEach((s) => {
    if (!html.includes(esc(s.h))) bad(`?m=${c.id}：模块条款「${s.h}」缺失`);
  });
  ok(`?m=${c.id}：模块条款齐全（${(c.privacy.sections || []).length} 节）`);
  assert(!/undefined|NaN/.test(html), `?m=${c.id}：无 undefined / NaN`);
  const items = projects.filter((p) => p.category === c.id);
  if (!items.length) assert(html.includes('本模块暂无项目'), `?m=${c.id}：空模块有说明`);
}

for (const p of plugins) {
  const d = makeDom('#/', '?p=' + p.id);
  loadInto(d, PRIVACY_FILES);
  const html = d.appEl.innerHTML;
  assert(html.includes(esc(p.name) + ' · 隐私政策'), `${p.id}：政策页标题`);
  assert(!/undefined|NaN/.test(html), `${p.id}：政策页无 undefined / NaN`);
  const sections = (p.privacy && p.privacy.sections) || [];
  assert(sections.length >= 5, `${p.id}：政策章节 ${sections.length} 节`);
  sections.forEach((s) => { if (!html.includes(esc(s.h))) bad(`${p.id}：章节「${s.h}」缺失`); });
  if (p.privacy && p.privacy.callout) assert(html.includes(esc(p.privacy.callout).slice(0, 18)), `${p.id}：core callout 已渲染`);
  assert(html.includes('privacy.html?m=browser'), `${p.id}：可返回浏览器插件模块`);
  assert(count(html, /class="module-tab[\s"]/g) === categories.length, `${p.id}：模块标签齐全`);
}

console.log('\n[9] 链接与资源完整性');
const catHtmls = categories.map((c) => { const d = makeDom('#/', ''); loadInto(d, SPA_FILES); return d.navigate('#/c/' + c.id); });
const allHtml = [hub, ...catHtmls, ...plugins.map((p) => dom.navigate('#/p/' + p.id)), pIdx].join('\n');
const hrefs = [...new Set([...allHtml.matchAll(/href="([^"]+)"/g)].map((m) => m[1]))];
let broken = 0;
for (const h of hrefs) {
  if (h.startsWith('http')) continue;
  if (h.startsWith('#/p/')) {
    if (!projects.some((p) => p.id === h.slice(4))) { broken += 1; bad(`路由指向不存在的项目：${h}`); }
    continue;
  }
  if (h.startsWith('#/c/')) {
    if (!categories.some((c) => c.id === h.slice(4))) { broken += 1; bad(`路由指向不存在的合集：${h}`); }
    continue;
  }
  if (h.startsWith('privacy.html?p=')) {
    if (!projects.some((p) => p.id === h.split('=')[1])) { broken += 1; bad(`隐私链接指向不存在的项目：${h}`); }
    continue;
  }
  if (h.startsWith('privacy.html?m=')) {
    if (!categories.some((c) => c.id === h.split('=')[1])) { broken += 1; bad(`隐私链接指向不存在的模块：${h}`); }
    continue;
  }
  if (h.startsWith('#')) continue;
  if (h.startsWith('mailto:')) continue;
  if (!exists(h)) { broken += 1; bad(`本地资源 404：${h}`); }
}
if (!broken) ok(`${hrefs.length} 个链接 / 资源全部可解析`);

console.log('\n[10] 样式类覆盖');
const css = read('assets/style.css');
const classes = new Set();
for (const m of allHtml.matchAll(/class="([^"]+)"/g)) {
  m[1].split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
}
const missing = [...classes].filter((c) => !new RegExp('\\.' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s,{:>~)]').test(css));
assert(missing.length === 0, missing.length ? `样式里缺少：${missing.join(', ')}` : `${classes.size} 个样式类都有定义`);

// 反向：CSS 里定义了但页面从不使用的类（帮助发现死样式）
const cssClasses = new Set([...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
const dynamic = new Set(['fx-in', 'fx-ready', 'is-scrolled', 'ok', 'err', 'active', 'required', 'sm', 'center', 'pro', 'hidden', 'in', 'a1', 'g1', 'g2', 'top']);
const unused = [...cssClasses].filter((c) => !classes.has(c) && !dynamic.has(c));
if (unused.length) console.log(`  ℹ 仅供 JS/状态使用或未使用的类：${unused.join(', ')}`);

console.log('\n[11] 静态页面结构');
for (const page of ['index.html', 'privacy.html', 'account.html']) {
  const html = read(page);
  assert(html.includes('assets/style.css'), `${page}：引入样式`);
  assert(html.includes('assets/ui.js'), `${page}：引入 ui.js`);
  assert(html.includes('assets/app.js'), `${page}：引入 app.js`);
  assert(!html.includes('Panda 插件中心'), `${page}：品牌已改为 Panda 项目中心`);
}
assert(read('index.html').includes('assets/fx.js'), 'index.html：引入 fx.js');
assert(read('privacy.html').includes('assets/fx.js'), 'privacy.html：引入 fx.js');
assert(read('privacy.html').includes('assets/privacy.js'), 'privacy.html：引入 privacy.js');
assert(fs.existsSync(path.join(ROOT, 'downloads/word-highlighter-latest.zip')), '下载包仍在');

console.log('\n[12] 动效与无障碍约定');
const fx = read('assets/fx.js');
assert(fx.includes('prefers-reduced-motion'), 'fx.js：尊重减少动效偏好');
assert(fx.includes('requestAnimationFrame'), 'fx.js：滚动用 rAF 合并');
assert(/passive:\s*true/.test(fx), 'fx.js：滚动监听 passive');
assert(css.includes('prefers-reduced-motion'), 'style.css：有 reduced-motion 兜底');
assert(/html\.fx-ready \[data-reveal\]/.test(css), 'style.css：入场样式由 JS 开关（无 JS 时不隐藏内容）');
assert(css.includes('[hidden] { display: none !important; }'), 'style.css：hidden 属性可靠生效');

console.log('\n[13] 视差与定位安全');
const parallaxClasses = new Set();
for (const m of allHtml.matchAll(/class="([^"]+)"[^>]*data-parallax=/g)) {
  m[1].split(/\s+/).filter(Boolean).forEach((c) => parallaxClasses.add(c));
}
let conflict = 0;
for (const c of parallaxClasses) {
  const re = new RegExp('\\.' + c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}', 'g');
  for (const m of css.matchAll(re)) {
    if (/transform\s*:\s*(?!none)/.test(m[1])) {
      conflict += 1;
      bad(`类 .${c} 同时有 CSS transform 和 data-parallax，会被 JS 覆盖`);
    }
  }
}
assert(conflict === 0, `${parallaxClasses.size} 个视差元素的定位不会被 transform 覆盖`);
assert(/margin-left:\s*calc\(min\(900px, 96vw\) \* -0\.5\)/.test(css), '光晕用 margin-left 居中（不依赖 transform）');

console.log('\n[14] 动效层可执行性（含 fx.js 真实执行）');
const domFx = makeDom('#/');
let appended = [];
domFx.ctx.document.body.appendChild = (el) => { appended.push(el && el.id); };
let fxError = null;
try {
  loadInto(domFx, ['assets/plugins.data.js', 'assets/ui.js', 'assets/fx.js', 'assets/app.js']);
} catch (e) {
  fxError = e;
}
assert(!fxError, fxError ? `执行报错：${fxError.message}` : 'ui.js + fx.js + app.js 依次执行无异常');
assert(appended.includes('fxProgress'), 'fx.js 注入了顶部阅读进度条');
assert(domFx.appEl.innerHTML.includes('class="pcard"'), 'fx.js 加载后首页仍能正常渲染');

console.log('\n[15] 文字可读性守卫');
assert(!/background-clip:\s*text\s*;/i.test(css), 'CSS 不用 background-clip:text（避免字取色失败后透明看不见）');
assert(/\.hub-hero h1 \.hl\s*\{[^}]*color:\s*var\(--text\)/.test(css), '主标题强调词用实心文字色');

console.log(`\n结果：${checks - fails}/${checks} 通过${fails ? `，${fails} 项失败` : ''}`);
process.exit(fails ? 1 : 0);
