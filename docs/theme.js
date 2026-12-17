(() => {
  const key = 'cs_pc_theme';
  const root = document.documentElement;
  let mode = 'dark';
  try { if (localStorage.getItem(key) === 'light') mode = 'light'; } catch (_) {}
  root.dataset.mode = mode;
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('themeToggle');
    function render() {
      root.dataset.mode = mode;
      button.textContent = mode === 'dark' ? '☀ 라이트' : '☾ 다크';
      button.setAttribute('aria-label', mode === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
    }
    button.addEventListener('click', () => {
      mode = mode === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, mode); } catch (_) {}
      render();
    });
    render();
  });
})();
