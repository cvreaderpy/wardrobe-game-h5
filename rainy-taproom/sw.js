/*
 * 雨夜精酿馆独立 Service Worker（作用域: /rainy-taproom/）。
 *
 * Pages 仓库根目录的「小店衣橱」sw.js 作用域覆盖整个站点，且对所有静态资源采用
 * 缓存优先（缓存键不随 rainy-taproom 发版变化），会把同源子路径下的旧 JS / GLB
 * 长期钉在旧版本。这里用更具体作用域的空壳 SW 接管本页面：不落盘缓存，并对
 * 同源 GET 强制向网络校验（no-cache，仍可命中 ETag 304），保证每次发版立即生效。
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
  event.respondWith(fetch(req, { cache: 'no-cache' }));
});
