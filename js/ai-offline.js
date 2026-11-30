/* 小店衣橱 — 离线 AI 图层合成
 *
 * 运行时不请求任何服务：只把 assets/hd/offline 里的 WebP 图层
 * 按 manifest.js 的偏移叠在统一底图上。
 */
(function () {
  var A = window.AILook = window.AILook || {};

  // AI 使用范围：
  //   people（默认）：顾客 / 店员 / 店主用 AI，商品图标用人台目录图
  //   fit          ：只有试衣间 / 结果页用 AI，其余矢量
  //   off          ：全部矢量
  //   all          ：兼容旧链接，等同 people
  A.mode = (function () {
    var q = null;
    try {
      var m = /[?&]ai=(people|all|fit|off)\b/.exec((window.location && window.location.search) || '');
      q = m ? m[1] : null;
    } catch (e) {}
    return (q === 'people' || q === 'all' || q === 'fit' || q === 'off') ? q : 'people';
  })();
  A.lookEnabled = function () { return A.mode !== 'off'; };
  A.peopleEnabled = function () { return A.mode === 'people' || A.mode === 'all'; };
  A.iconsEnabled = function () { return A.mode === 'people' || A.mode === 'all'; };

  A.failed = false;
  A.ready = function () {
    return A.lookEnabled() && !!(window.AI_OFFLINE && window.AI_OFFLINE.base) && !A.failed;
  };

  // 点「试穿 / 进试衣间」时先把底图和当前搭配的图层拉下来并解码。
  // 走进试衣间的动画结束时，图通常已经在缓存里了。
  A._preloaded = {};
  A.preload = function (customerId, ids, colors) {
    if (!A.lookEnabled()) { return; }
    var data = A.look(customerId, ids, colors);
    if (!data) { return; }
    var prefix = window.AI_OFFLINE_BASE_PATH || '';
    var files = [data.base.file];
    data.layers.forEach(function (l) { files.push(l.file); });
    files.forEach(function (file) {
      var url = prefix + file;
      if (A._preloaded[url]) { return; }
      A._preloaded[url] = true;
      var im = new Image();
      im.decoding = 'async';
      im.src = url;
      if (im.decode) { im.decode().catch(function () {}); }
    });
  };

  function variantId(id, colors) {
    var c = colors && colors[id];
    return c ? id + '__' + c : id;
  }

  function entryFor(cat, id, colors) {
    var m = window.AI_OFFLINE || {};
    var map = m[cat];
    if (!map) { return null; }
    var vid = variantId(id, colors);
    if (map[vid]) { return map[vid]; }
    return map[id] || null;
  }

  function catOf(ids, colors) {
    var out = {};
    var m = window.AI_OFFLINE || {};
    (ids || []).forEach(function (id) {
      ['tops', 'bottoms', 'shoes', 'dresses', 'outers'].forEach(function (cat) {
        if (entryFor(cat, id, colors)) { out[cat] = id; }
      });
    });
    return out;
  }

  function extrasOf(ids, colors) {
    var out = { hosiery: null, bag: null, accessories: [] };
    var m = window.AI_OFFLINE || {};
    (ids || []).forEach(function (id) {
      if (entryFor('hosiery', id, colors)) { out.hosiery = id; }
      if (entryFor('bags', id, colors)) { out.bag = id; }
      if (entryFor('accessories', id, colors)) { out.accessories.push(id); }
    });
    var order = ['neck', 'ear', 'hair', 'eyes', 'wrist', 'waist', 'other'];
    var items = (window.GAME_DATA && window.GAME_DATA.ITEMS_BY_ID) || {};
    out.accessories.sort(function (a, b) {
      var ia = items[a], ib = items[b];
      var sa = order.indexOf(ia && ia.slot), sb = order.indexOf(ib && ib.slot);
      return (sa < 0 ? 99 : sa) - (sb < 0 ? 99 : sb);
    });
    return out;
  }

  function baseFor(customerId) {
    var m = window.AI_OFFLINE;
    if (m.customers && customerId && m.customers[customerId]) { return m.customers[customerId]; }
    return m.base;
  }

  // Canvas 合成：所有图层按底图坐标绘制一次，浏览器只缩放最终结果。
  // 这样不会让每件衣服分别经过一次 CSS 缩放，避免边缘软化和层间错位。
  A._frames = {};
  A._frameSeq = 0;

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('image load failed: ' + url)); };
      im.src = url;
    });
  }

  function hosePaint(layer) {
    var GD = window.GAME_DATA || {};
    var spec = layer.hose || {};
    var hex = (GD.COLOR_HEX && GD.COLOR_HEX[spec.color]) || '#2E2A27';
    var kind = spec.kind || 'tights';
    var id = spec.id || '';
    var opacity = 0.9;
    if (id === 'h_sheer' || id === 'h_sheer_wine') { opacity = 0.55; }
    else if (id === 'h_legging') { opacity = 0.94; }
    else if (kind === 'knee' || kind === 'ankle' || kind === 'crew' || kind === 'overknee') { opacity = 0.95; }
    var clipTop = 0;
    if (kind === 'knee') { clipTop = 0.38; }
    else if (kind === 'ankle') { clipTop = 0.72; }
    else if (kind === 'crew') { clipTop = 0.55; }
    else if (kind === 'overknee') { clipTop = 0.12; }
    return { hex: hex, kind: kind, opacity: opacity, clipTop: clipTop };
  }

  function drawHose(ctx, im, layer, base) {
    var x = layer.x - base.x;
    var y = layer.y - base.y;
    var w = layer.w;
    var h = layer.h;
    var spec = hosePaint(layer);
    var off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    var octx = off.getContext('2d');
    octx.drawImage(im, 0, 0, w, h);
    octx.globalCompositeOperation = 'source-in';
    octx.globalAlpha = spec.opacity;
    octx.beginPath();
    octx.rect(0, h * spec.clipTop, w, h * (1 - spec.clipTop));
    octx.clip();
    if (spec.kind === 'fishnet') {
      octx.strokeStyle = 'rgba(20,20,20,.78)';
      octx.lineWidth = 1;
      for (var d = -h; d < w + h; d += 7) {
        octx.beginPath();
        octx.moveTo(d, 0);
        octx.lineTo(d + h, h);
        octx.moveTo(d, h);
        octx.lineTo(d + h, 0);
        octx.stroke();
      }
    } else {
      octx.fillStyle = spec.hex;
      octx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(off, x, y, w, h);
  }

  A.mount = function (id) {
    var job = A._frames[id];
    var canvas = document.getElementById(id);
    if (!job || !canvas) { delete A._frames[id]; return Promise.resolve(); }
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) {
      if (window.UI && UI.lookError) { UI.lookError(canvas); }
      delete A._frames[id];
      return Promise.resolve();
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    var prefix = window.AI_OFFLINE_BASE_PATH || '';
    var entries = [job.base].concat(job.layers);
    return Promise.all(entries.map(function (entry) { return loadImage(prefix + entry.file); }))
      .then(function (images) {
        if (!canvas.parentNode) { delete A._frames[id]; return; }
        var total = entries.length;
        var loaded = 0;
        function readyOne() {
          loaded++;
          canvas.setAttribute('data-loaded', String(loaded));
        }
        readyOne();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(images[0], 0, 0, job.base.w, job.base.h);
        for (var i = 1; i < entries.length; i++) {
          var layer = entries[i];
          var im = images[i];
          if (layer.hose) {
            if (!layer.overlayOnly) {
              ctx.drawImage(im, layer.x - job.base.x, layer.y - job.base.y, layer.w, layer.h);
            }
            drawHose(ctx, im, layer, job.base);
          } else {
            ctx.drawImage(im, layer.x - job.base.x, layer.y - job.base.y, layer.w, layer.h);
          }
          readyOne();
        }
        canvas.setAttribute('data-loaded', String(total));
        canvas.classList.add('is-ready');
        var frame = canvas.parentNode;
        if (frame && frame.classList) { frame.classList.add('is-ready'); }
        delete A._frames[id];
      })
      .catch(function () {
        if (!canvas.parentNode) { delete A._frames[id]; return; }
        if (window.UI && UI.lookError) { UI.lookError(canvas); }
        delete A._frames[id];
      });
  };

  function toneFor(customerId) {
    var m = window.AI_OFFLINE || {};
    var c = m.customers && customerId && m.customers[customerId];
    return (c && c.tone) || 't3';
  }

  function pushSkin(layers, layer, tone, hose) {
    // renderVersion 2 bases already contain the complete, tone-matched body.
    // Garment assets are garment-only, so painting another skin layer would
    // duplicate limbs and can reintroduce colour fringes.
    if (window.AI_OFFLINE && AI_OFFLINE.renderVersion >= 2) { return; }
    if (!layer || !layer.skin || !layer.skin.tones) { return; }
    var file = layer.skin.tones[tone] || layer.skin.tones.t3;
    if (!file) { return; }
    // Legacy manifests keep the old underlay / hosiery behaviour.
    if (!hose && window.AI_OFFLINE && AI_OFFLINE.legs) { return; }
    layers.push({
      file: file, x: layer.skin.x, y: layer.skin.y, w: layer.skin.w, h: layer.skin.h,
      hose: hose || null,
      overlayOnly: !!hose && !!(window.AI_OFFLINE && AI_OFFLINE.legs)
    });
  }

  function pushHosiery(layers, id, colors, spec) {
    var hose = entryFor('hosiery', id, colors);
    if (!hose) { return; }
    layers.push({
      file: hose.file, x: hose.x, y: hose.y, w: hose.w, h: hose.h,
      hose: spec, overlayOnly: true
    });
  }

  A.look = function (customerId, ids, colors) {
    if (!A.ready()) { return null; }
    // 仍需要 manifest；ready 已包含 lookEnabled / failed 判断
    var m = window.AI_OFFLINE;
    var b = baseFor(customerId);
    var tone = toneFor(customerId);
    var cats = catOf(ids, colors);
    var extras = extrasOf(ids, colors);
    var layers = [];
    var fullBody = m.renderVersion >= 2;
    // Legacy manifests still need the separate limb underlays.  Version 2
    // stores the complete natural body in the base image, including arms and
    // ankles, so no reconstructed limb layers are added.
    if (!fullBody) {
      var arms = m.arms;
      if (arms && arms.tones && arms.tones[tone]) {
        layers.push({ file: arms.tones[tone], x: arms.x, y: arms.y, w: arms.w, h: arms.h });
      }
      var mid = m.midriff;
      if (mid && mid.tones && mid.tones[tone]) {
        layers.push({ file: mid.tones[tone], x: mid.x, y: mid.y, w: mid.w, h: mid.h });
      }
      var legs = m.legs;
      if (legs && legs.tones) {
        var legFile = legs.tones[tone] || legs.tones.t3;
        if (legFile) { layers.push({ file: legFile, x: legs.x, y: legs.y, w: legs.w, h: legs.h }); }
      }
    }
    // 丝袜 / 连裤袜：直接给「露出来的腿」那层皮肤上色。
    // 裙裤自己的 skin 图层本来就只覆盖露出的腿，所以不会盖住裙摆。
    var hoseSpec = null;
    if (extras.hosiery) {
      var hoseItem = (window.GAME_DATA && window.GAME_DATA.ITEMS_BY_ID[extras.hosiery]) || {};
      hoseSpec = {
        id: extras.hosiery,
        color: (colors && colors[extras.hosiery]) || hoseItem.color || 'black',
        kind: hoseItem.shape || 'tights'
      };
    }
    var def = m.defaults && m.defaults.safetyShorts;
    if (cats.dresses) {
      var dress = entryFor('dresses', cats.dresses, colors);
      layers.push(dress);
      if (fullBody && hoseSpec) { pushHosiery(layers, extras.hosiery, colors, hoseSpec); }
      else { pushSkin(layers, dress, tone, hoseSpec); }
    } else {
      if (cats.bottoms) {
        var bottom = entryFor('bottoms', cats.bottoms, colors);
        layers.push(bottom);
        if (fullBody && hoseSpec) { pushHosiery(layers, extras.hosiery, colors, hoseSpec); }
        else { pushSkin(layers, bottom, tone, hoseSpec); }
      } else if (def) {
        // 从裙子切到上衣、又没选下装时，默认补一条安全裤，避免下半身透明
        layers.push(def);
        if (fullBody && hoseSpec) { pushHosiery(layers, extras.hosiery, colors, hoseSpec); }
        else { pushSkin(layers, def, tone, hoseSpec); }
      }
      if (cats.tops) {
        var top = entryFor('tops', cats.tops, colors);
        layers.push(top);
        pushSkin(layers, top, tone);
      }
    }
    if (!cats.dresses && cats.outers) {
      var outer = entryFor('outers', cats.outers, colors);
      layers.push(outer);
      pushSkin(layers, outer, tone);
    }
    // 包和配饰在衣服 / 外套上面，鞋最后
    if (extras.bag) {
      var bag = entryFor('bags', extras.bag, colors);
      if (bag) { layers.push(bag); }
    }
    extras.accessories.forEach(function (id) {
      var acc = entryFor('accessories', id, colors);
      if (acc) { layers.push(acc); }
    });
    if (cats.shoes) {
      var shoes = entryFor('shoes', cats.shoes, colors);
      if (shoes) { layers.push(shoes); }
    } else if (fullBody) {
      // The full body no longer bakes shoes into the base.  Keep the previous
      // default footwear when the player has not selected a pair.
      var defaultShoes = (m.defaults && m.defaults.shoes) || (m.shoes && m.shoes.s_sneaker);
      if (defaultShoes) { layers.push(defaultShoes); }
    }
    return { base: b, tone: tone, layers: layers };
  };

  function attr(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  A.html = function (customerId, ids, opts) {
    opts = opts || {};
    var data = A.look(customerId, ids, opts.colors);
    if (!data) { return ''; }
    var b = data.base;
    var id = 'ai-look-' + (++A._frameSeq);
    var total = 1 + data.layers.length;
    A._frames[id] = data;
    // 矢量全身图先垫底（data URI，零请求），Canvas 合成完成后整块淡入。
    var placeholder = opts.fallback
      ? '<img class="ai-look-vector" src="' + attr(opts.fallback) + '" alt="">'
      : '';
    var canvas = '<canvas id="' + id + '" class="ai-look-stack' + (opts.cls ? ' ' + opts.cls : '') + '" ' +
      'width="' + b.w + '" height="' + b.h + '" data-total="' + total + '" data-loaded="0" ' +
      'role="img" aria-label="顾客试衣效果"></canvas>';
    var html = '<div class="ai-look-frame" data-fallback="' + attr(opts.fallback || '') + '" style="aspect-ratio:' + b.w + '/' + b.h + '">' +
      placeholder + canvas + '</div>';
    // innerHTML 插入后下一次任务再挂载，保证 canvas 已进入 DOM。
    setTimeout(function () { A.mount(id); }, 0);
    return html;
  };

  A.failedPortraits = {};
  A.markPortraitFailed = function (customerId) {
    if (customerId) { A.failedPortraits[customerId] = true; }
  };

  A.portraitUrl = function (customerId) {
    if (!A.peopleEnabled() || A.failedPortraits[customerId]) { return ''; }
    var m = window.AI_OFFLINE;
    var c = m.customers && customerId && m.customers[customerId];
    if (!c || !c.portrait) { return ''; }
    return (window.AI_OFFLINE_BASE_PATH || '') + c.portrait;
  };

  A.spriteUrl = function (customerId) {
    if (!A.peopleEnabled()) { return ''; }
    var m = window.AI_OFFLINE;
    var c = m.customers && customerId && m.customers[customerId];
    if (!c || !c.sprite) { return ''; }
    return (window.AI_OFFLINE_BASE_PATH || '') + c.sprite;
  };

  var STAFF_F = ['s01', 's03', 's04', 's06', 's07', 's09', 's10', 's11'];
  var STAFF_M = ['s02', 's05', 's08', 's12'];
  var STAFF_MALE = { '大熊': 1, '阿哲': 1, '老周': 1 };
  var STAFF_BY_NAME = {
    '阿 May': 's01', '小林': 's03', '大熊': 's02', '阿哲': 's05',
    '小满': 's04', '阿洛': 's06', '桃子': 's07', '安安': 's09',
    'Kiki': 's10', '老周': 's08', '阿澄': 's11', '小鹿': 's12'
  };

  A.staffAsset = function (m) {
    if (!A.peopleEnabled() || !m) { return null; }
    var staff = window.AI_OFFLINE.staff;
    if (!staff) { return null; }
    var named = STAFF_BY_NAME[m.name];
    if (named && staff[named]) { return staff[named]; }
    var pool = STAFF_MALE[m.name] ? STAFF_M : STAFF_F;
    var s = String(m.uid || m.name || 'staff');
    var h = 0;
    for (var i = 0; i < s.length; i++) { h = ((h * 31) + s.charCodeAt(i)) >>> 0; }
    return staff[pool[h % pool.length]] || null;
  };

  A.staffSpriteUrl = function (m) {
    var a = A.staffAsset(m);
    return a ? ((window.AI_OFFLINE_BASE_PATH || '') + a.file) : '';
  };

  A.failedStaffPortraits = {};
  A.markStaffPortraitFailed = function (m) {
    var a = A.staffAsset(m);
    if (a && a.file) { A.failedStaffPortraits[a.file] = true; }
  };

  A.staffPortraitUrl = function (m) {
    var a = A.staffAsset(m);
    if (!a || A.failedStaffPortraits[a.file]) { return ''; }
    return (window.AI_OFFLINE_BASE_PATH || '') + a.portrait;
  };

  A.keeperUrl = function () {
    if (!A.peopleEnabled() || !window.AI_OFFLINE.keeper) { return ''; }
    return (window.AI_OFFLINE_BASE_PATH || '') + window.AI_OFFLINE.keeper.file;
  };

  A.ownerSpriteUrl = function () {
    if (!A.peopleEnabled() || !window.AI_OFFLINE.owner) { return ''; }
    return (window.AI_OFFLINE_BASE_PATH || '') + window.AI_OFFLINE.owner.file;
  };

  A.ownerPortraitUrl = function () {
    if (!A.peopleEnabled() || !window.AI_OFFLINE.owner) { return ''; }
    return (window.AI_OFFLINE_BASE_PATH || '') + window.AI_OFFLINE.owner.portrait;
  };

  A.failedIcons = {};
  A.markIconFailed = function (id) {
    if (id) { A.failedIcons[id] = true; }
  };

  A.iconUrl = function (id) {
    if (!A.iconsEnabled() || (id && A.failedIcons[id])) { return ''; }
    var m = window.AI_OFFLINE;
    var e = m.icons && id && m.icons[id];
    if (!e) { return ''; }
    return (window.AI_OFFLINE_BASE_PATH || '') + e.file;
  };

  A.swatchUrl = function (id) {
    if (!A.iconsEnabled() || !id) { return ''; }
    var m = window.AI_OFFLINE;
    var e = m.swatches && m.swatches[id];
    return e ? (window.AI_OFFLINE_BASE_PATH || '') + e.file : '';
  };

  A.detailUrl = function (id) {
    if (!A.iconsEnabled() || !id) { return ''; }
    var m = window.AI_OFFLINE;
    var e = m.details && m.details[id];
    return e ? (window.AI_OFFLINE_BASE_PATH || '') + e.file : '';
  };

  A.idsFor = function (selected) { return (selected || []).slice(); };

  // 单文件版旁边通常仍有部署目录中的 assets/hd/offline，可以直接用 AI。
  // 真正只分发一个 HTML 时，图片加载失败会由各页面的现有回退逻辑处理。
})();
