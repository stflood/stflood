/* Theme switcher */
(function () {
  var STORAGE_KEY = 'stflood_theme';

  var THEMES = [
    { id: 'neon', name: 'Неон (стандарт)' },
    { id: 'ph', name: 'PH (чёрно-оранжевая)' },
    { id: 'winter', name: 'Зима (снежная)' }
  ];

  function getSavedTheme() {
    try { return localStorage.getItem(STORAGE_KEY) || 'winter'; } catch (e) { return 'winter'; }
  }

  function applyTheme(id) {
    var theme = id;
    var exists = false;
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === theme) { exists = true; break; }
    }
    if (!exists) theme = 'winter';

    if (theme === 'neon') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }

    try { localStorage.setItem(STORAGE_KEY, theme); } catch (e) {}

    if (theme === 'winter') {
      startSnow();
    } else {
      stopSnow();
    }

    return theme;
  }

  function renderSwitcher() {
    var sidebar = document.getElementById('sidebar');
    if (!sidebar) return;
    if (document.getElementById('themeSwitcher')) return;

    var wrap = document.createElement('div');
    wrap.className = 'theme-switcher';
    wrap.id = 'themeSwitcher';

    var label = document.createElement('label');
    label.className = 'theme-switcher-label';
    label.setAttribute('for', 'themeSelect');
    label.textContent = 'Тема';

    var select = document.createElement('select');
    select.className = 'theme-select';
    select.id = 'themeSelect';

    var current = getSavedTheme();
    for (var i = 0; i < THEMES.length; i++) {
      var opt = document.createElement('option');
      opt.value = THEMES[i].id;
      opt.textContent = THEMES[i].name;
      if (THEMES[i].id === current) opt.selected = true;
      select.appendChild(opt);
    }

    select.addEventListener('change', function () {
      applyTheme(select.value);
    });

    wrap.appendChild(label);
    wrap.appendChild(select);

    var user = sidebar.querySelector('.sidebar-user');
    if (user) sidebar.insertBefore(wrap, user);
    else sidebar.appendChild(wrap);
  }

  /* Snow effect (winter theme) */
  var snowState = { canvas: null, raf: null, flakes: [], onResize: null, pile: [], pileStep: 4, bulldozer: null, onKeyDown: null };

  function startSnow() {
    if (snowState.canvas) return;
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', function () {
        if (document.documentElement.getAttribute('data-theme') === 'winter') startSnow();
      }, { once: true });
      return;
    }
    var c = document.createElement('canvas');
    c.id = 'stflood-snow';
    c.style.position = 'fixed';
    c.style.left = '0';
    c.style.top = '0';
    c.style.width = '100%';
    c.style.height = '100%';
    c.style.pointerEvents = 'none';
    c.style.zIndex = '999';
    document.body.appendChild(c);
    snowState.canvas = c;

    var ctx = c.getContext('2d');
    var w = 0, h = 0, dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    var COUNT = 90;
    var pileStep = 8;
    snowState.pileStep = pileStep;

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var cols = Math.max(1, Math.ceil(w / pileStep) + 2);
      var old = snowState.pile || [];
      var pile = new Array(cols);
      for (var i = 0; i < cols; i++) pile[i] = old[i] || 0;
      snowState.pile = pile;
    }
    function rand(min, max) { return Math.random() * (max - min) + min; }
    function makeFlake(spawnTop) {
      return {
        x: rand(0, w || window.innerWidth || 1000),
        y: spawnTop ? rand(- (h || 800), 0) : rand(0, (h || window.innerHeight || 800)),
        r: rand(1.2, 3.6),
        vy: rand(0.6, 1.6),
        vx: rand(-0.35, 0.35),
        drift: rand(0, Math.PI * 2),
        driftSpeed: rand(0.004, 0.012),
        alpha: rand(0.4, 0.95)
      };
    }

    function pileIndex(x) {
      return Math.max(0, Math.min(snowState.pile.length - 1, Math.floor(x / pileStep)));
    }
    function pileHeightAt(x) {
      var i = pileIndex(x);
      var a = snowState.pile[i] || 0;
      var b = snowState.pile[Math.min(snowState.pile.length - 1, i + 1)] || a;
      return Math.max(a, b);
    }
    function addSnow(x, amount) {
      var i = pileIndex(x);
      for (var dx = -2; dx <= 2; dx++) {
        var j = i + dx;
        if (j < 0 || j >= snowState.pile.length) continue;
        var wgt = dx === 0 ? 1 : (Math.abs(dx) === 1 ? 0.75 : 0.35);
        snowState.pile[j] = Math.min(140, (snowState.pile[j] || 0) + amount * wgt);
      }
      // light smoothing for bigger drifts
      for (var k = Math.max(1, i - 3); k < Math.min(snowState.pile.length - 1, i + 3); k++) {
        var avg = ((snowState.pile[k - 1] || 0) + (snowState.pile[k] || 0) * 2 + (snowState.pile[k + 1] || 0)) / 4;
        snowState.pile[k] = (snowState.pile[k] || 0) * 0.7 + avg * 0.3;
      }
    }
    function maxPile() {
      var m = 0;
      for (var i = 0; i < snowState.pile.length; i++) if (snowState.pile[i] > m) m = snowState.pile[i];
      return m;
    }

    resize();
    snowState.flakes = [];
    for (var i = 0; i < COUNT; i++) snowState.flakes.push(makeFlake(false));
    snowState.bulldozer = null;

    function drawPile() {
      if (!snowState.pile.length) return;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (var i = 0; i < snowState.pile.length; i++) {
        var x = i * pileStep;
        var y = h - (snowState.pile[i] || 0);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(245,250,255,0.96)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(210,230,245,0.9)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    function drawBulldozer(b) {
      var x = b.x;
      var y = h - 8;
      // snow being pushed (small pile in bucket)
      ctx.beginPath();
      ctx.fillStyle = 'rgba(245,250,255,0.98)';
      ctx.ellipse(x + 108, y - 18, 22, 14, 0, Math.PI, 0);
      ctx.lineTo(x + 130, y - 6);
      ctx.lineTo(x + 86, y - 6);
      ctx.closePath();
      ctx.fill();

      // bulldozer emoji (mirrored to face right)
      ctx.save();
      ctx.translate(x + 70, y - 2);
      ctx.scale(-1, 1);
      ctx.font = '64px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('🚜', -58, 0);
      ctx.restore();
    }

    function updateBulldozer() {
      var b = snowState.bulldozer;
      if (!b) {
        if (maxPile() >= 85) {
          snowState.bulldozer = { x: -160, speed: 2.4 };
        }
        return;
      }
      b.x += b.speed;
      // scoop snow in front of bucket
      var scoopX = b.x + 118;
      var from = pileIndex(Math.max(0, b.x - 10));
      var to = pileIndex(Math.min(w, scoopX + 10));
      for (var i = from; i <= to; i++) {
        var px = i * pileStep;
        if (px > b.x - 10 && px < scoopX) {
          // pile up a bit in the bucket area, then clear behind
          if (px > b.x + 70) {
            snowState.pile[i] = Math.max(0, (snowState.pile[i] || 0) - 5.5);
          } else {
            snowState.pile[i] = Math.max(0, (snowState.pile[i] || 0) - 2.2);
          }
        }
      }
      // clear passed area
      var clearTo = pileIndex(Math.max(0, b.x - 15));
      for (var j = 0; j < clearTo; j++) snowState.pile[j] = 0;

      if (b.x > w + 140) {
        // ensure fully cleared
        for (var k = 0; k < snowState.pile.length; k++) snowState.pile[k] = 0;
        snowState.bulldozer = null;
      }
    }

    function tick() {
      ctx.clearRect(0, 0, w, h);

      // snowflakes
      for (var i = 0; i < snowState.flakes.length; i++) {
        var f = snowState.flakes[i];
        f.drift += f.driftSpeed;
        f.x += f.vx + Math.sin(f.drift) * 0.35;
        f.y += f.vy;

        var groundY = h - pileHeightAt(f.x) - 2;
        if (f.y >= groundY) {
          addSnow(f.x, 3.2);
          snowState.flakes[i] = makeFlake(true);
          snowState.flakes[i].y = -8;
          continue;
        }
        if (f.x > w + 8) f.x = -8;
        if (f.x < -8) f.x = w + 8;

        ctx.beginPath();
        ctx.fillStyle = 'rgba(255,255,255,' + f.alpha + ')';
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      updateBulldozer();
      drawPile();
      if (snowState.bulldozer) drawBulldozer(snowState.bulldozer);

      snowState.raf = requestAnimationFrame(tick);
    }

    snowState.onResize = resize;
    window.addEventListener('resize', resize);

    snowState.onKeyDown = function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'h' || e.key === 'H' || e.key === 'р' || e.key === 'Р')) {
        e.preventDefault();
        if (!snowState.bulldozer) {
          snowState.bulldozer = { x: -160, speed: 2.4 };
        }
      }
    };
    window.addEventListener('keydown', snowState.onKeyDown);

    snowState.raf = requestAnimationFrame(tick);
  }

  function stopSnow() {
    if (snowState.raf) { cancelAnimationFrame(snowState.raf); snowState.raf = null; }
    if (snowState.onResize) { window.removeEventListener('resize', snowState.onResize); snowState.onResize = null; }
    if (snowState.onKeyDown) { window.removeEventListener('keydown', snowState.onKeyDown); snowState.onKeyDown = null; }
    if (snowState.canvas && snowState.canvas.parentNode) { snowState.canvas.parentNode.removeChild(snowState.canvas); }
    snowState.canvas = null;
    snowState.flakes = [];
    snowState.pile = [];
    snowState.bulldozer = null;
  }

  // apply ASAP
  applyTheme(getSavedTheme());

  document.addEventListener('DOMContentLoaded', function () {
    renderSwitcher();
  });

  window.STFLOOD_THEMES = {
    list: THEMES,
    apply: applyTheme,
    get: getSavedTheme
  };
})();








