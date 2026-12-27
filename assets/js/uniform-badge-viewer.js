import { paintBadge } from './uniform-art.js';

for (const root of document.querySelectorAll('[data-uniform-viewer]')) {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    initialise(root).catch(error => {
      console.error('Uniform viewer could not start', error);
      root.querySelector('.uniform-shell').hidden = true;
    });
  }, { rootMargin: '320px' });
  observer.observe(root);
}

async function initialise(root) {
  const find = selector => root.querySelector(selector);
  const config = JSON.parse(find('[data-uniform-config]').textContent);
  const { panels, views, guides } = config.badgePlacement;
  const status = find('[data-uniform-status]');
  const canvas = find('[data-uniform-canvas]');
  const list = find('[data-badge-list]');
  const link = find('[data-badge-link]');
  const official = find('[data-official-guide]');
  const debug = config.debugEnabled && new URLSearchParams(location.search).has('badgeDebug');
  const cache = new Map();
  let section, families, selected, renderer, view = 'front';

  function flatGuide() {
    root.classList.add('is-flat');
    status.hidden = false;
    status.textContent = '3D is unavailable. Select a badge in the list for placement instructions.';
    renderer = null;
  }

  function chooseShirt(next) {
    section = next;
    const youth = section.slug !== 'adult';
    const pocketless = section.uniform_pocket === false;
    const earned = config.sections.slice(0, config.sections.indexOf(section) + 1).map(item => item.slug);
    families = [];
    for (const [surface, groups] of Object.entries(panels)) {
      for (const group of groups) {
        if (group.audience && group.audience !== section.slug && !(youth && group.audience === 'youth')) continue;
        if (group.needs_pocket && pocketless) continue;
        const patches = group.patches.filter(patch => !patch.from || earned.includes(patch.from))
          .map(patch => ({ ...patch, ...(pocketless && patch.without_pocket) }));
        if (!patches.length) continue;
        const text = pocketless && group.pocketless || group.text;
        const family = { ...group, surface, text, patches };
        families.push(family);
        for (const patch of patches) {
          const key = patch.id + (patch.icon || patch.art?.includes('SECTION') ? section.slug : '');
          if (!cache.has(key)) cache.set(key, paintBadge(patch, section, config));
          patch.image = cache.get(key);
        }
      }
    }
    official.href = youth ? guides.youth : guides.adult;
    official.textContent = youth ? 'Scouts Victoria youth guide' : 'Scouts Victoria adult guide';
    for (const button of root.querySelectorAll('[data-uniform-section]')) {
      button.setAttribute('aria-pressed', button.dataset.uniformSection === section.slug);
    }
    renderer?.dress(section, families);
    chooseView(view);
  }

  function chooseView(next) {
    view = next;
    for (const button of root.querySelectorAll('[data-uniform-view]')) {
      button.setAttribute('aria-pressed', button.dataset.uniformView === view);
    }
    find('[data-guide-title]').textContent = section.shortname + ' · ' + views[view];
    list.replaceChildren();
    for (const family of families.filter(item => item.surface === view)) {
      const button = document.createElement('button');
      const thumb = document.createElement('canvas');
      thumb.setAttribute('aria-hidden', 'true');
      family.patches[0].image.then(image => {
        thumb.width = image.width;
        thumb.height = image.height;
        thumb.getContext('2d').drawImage(image, 0, 0);
      });
      button.type = 'button';
      button.append(thumb, family.label);
      button.addEventListener('click', () => chooseBadge(selected === family ? null : family));
      list.append(button);
      family.button = button;
    }
    chooseBadge(null);
  }

  function chooseBadge(family, patch) {
    if (family && family.surface !== view) chooseView(family.surface);
    selected = family;
    for (const item of families) item.button?.setAttribute('aria-pressed', item === family);
    const skill = patch?.icon?.startsWith('oas-') && patch.id;
    const name = skill ? skill[0].toUpperCase() + skill.slice(1) : patch?.name;
    find('[data-badge-title]').textContent = family ? name || family.label : 'Where does it go?';
    find('[data-badge-text]').textContent = family?.text || 'Select a badge to see its position and how to wear it. Left and right refer to the person wearing the shirt.';
    let href = guides[family?.link];
    if (family?.link && !href) {
      const slug = family.link === 'peak-award' && patch?.from || section.slug;
      href = '/sections/' + slug + '/' + family.link + (skill ? '#' + skill : '');
    }
    link.hidden = !href;
    if (href) link.href = href;
    renderer?.focus(view, family);
  }

  for (const button of root.querySelectorAll('[data-uniform-section]')) {
    button.addEventListener('click', () => chooseShirt(config.sections.find(s => s.slug === button.dataset.uniformSection)));
  }
  for (const button of root.querySelectorAll('[data-uniform-view]')) {
    button.addEventListener('click', () => chooseView(button.dataset.uniformView));
  }
  chooseShirt(config.sections[0]);
  if (!canvas.getContext('webgl2', { alpha: true, antialias: true })) return flatGuide();
  try {
    const { createScene } = await import('./uniform-scene.js');
    renderer = createScene(root, chooseBadge, debug);
    renderer.dress(section, families);
    renderer.focus(view, selected);
    status.hidden = true;
    canvas.addEventListener('webglcontextlost', flatGuide);
    root.classList.add('is-ready');
  } catch (error) {
    console.warn('3D uniform unavailable', error);
    flatGuide();
  }
}
