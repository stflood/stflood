/* Theme switcher */
(function () {
  var STORAGE_KEY = 'stflood_theme';

  var THEMES = [
    { id: 'neon', name: 'Неон (стандарт)' },
    { id: 'ph', name: 'ПХ (чёрно-оранжевая)' }
  ];

  function getSavedTheme() {
    try { return localStorage.getItem(STORAGE_KEY) || 'neon'; } catch (e) { return 'neon'; }
  }

  function applyTheme(id) {
    var theme = id;
    var exists = false;
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === theme) { exists = true; break; }
    }
    if (!exists) theme = 'neon';

    if (theme === 'neon') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }

    try { localStorage.setItem(STORAGE_KEY, theme); } catch (e) {}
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
