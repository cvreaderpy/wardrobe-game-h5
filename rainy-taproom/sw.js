/*
 * 雨夜精酿馆独立 Service Worker（作用域: /rainy-taproom/）。
 *
 * Pages 仓库根目录的「小店衣橱」sw.js 作用域覆盖整个站点，且对所有静态资源采用
 * 缓存优先（缓存键不随 rainy-taproom 发版变化），会把同源子路径下的旧 JS / GLB
 * 长期钉在旧版本。这里用更具体作用域的 SW 接管本页面：不落盘 Cache Storage，
 * 导航与 HTML 强制向网络校验（no-cache）；带内容哈希的 JS/CSS 以及带 ?v=<commit>
 * 的 GLB/贴图 URL 随发版变化，可安全复用浏览器 HTTP 缓存以加快二次进入。
 */
'use strict';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') { return; }
  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) { return; }
  var path = url.pathname;
  var mustRevalidate =
    req.mode === 'navigate' ||
    path.charAt(path.length - 1) === '/' ||
    path.slice(-5) === '.html' ||
    path.slice(-6) === '/sw.js';
  event.respondWith(fetch(req, mustRevalidate ? { cache: 'no-cache' } : undefined));
});
