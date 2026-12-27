(() => {
  const link = document.getElementById('load-more-btn');
  const grid = document.getElementById('story-grid');
  const status = document.getElementById('story-status');

  async function loadStories(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.hasAttribute('aria-busy')) return;

    link.setAttribute('aria-busy', 'true');
    status.textContent = 'Loading stories...';
    try {
      const response = await fetch(link.href);
      if (!response.ok) throw new Error('Page unavailable');
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      const cards = page.querySelectorAll('#story-grid > div');
      if (!cards.length) throw new Error('No stories found');

      const next = page.getElementById('load-more-btn');
      grid.append(...cards);
      if (next) link.href = next.getAttribute('href');
      if (document.activeElement === link) {
        cards[0].querySelector('h3 a')?.focus({ preventScroll: true });
      }
      if (!next) link.remove();
      status.textContent = next ? 'More stories loaded.' : 'All stories loaded.';
    } catch {
      // Leave an ordinary link to the same page for the next attempt.
      link.removeEventListener('click', loadStories);
      status.textContent = 'Could not load stories here. Follow the link to open the next page.';
    } finally {
      link.removeAttribute('aria-busy');
    }
  }

  link.addEventListener('click', loadStories);
})();
