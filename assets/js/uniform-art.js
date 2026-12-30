let serviceYearTemplate;

async function serviceYearImage(patch) {
  serviceYearTemplate ??= fetch('/assets/images/badges/uniform/service-year.svg')
    .then(response => {
      if (!response.ok) throw new Error('Service badge template unavailable');
      return response.text();
    })
    .then(source => new DOMParser().parseFromString(source, 'image/svg+xml').documentElement);

  const svg = (await serviceYearTemplate).cloneNode(true);
  svg.querySelector('#outer-rect').setAttribute('fill', patch.fill);
  svg.querySelector('#inner-rect').setAttribute('fill', '#b0a783');
  svg.querySelector('#text').textContent = patch.number;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
}

// Each patch has one canvas shared by the guide thumbnail and the 3D texture.
// Use the site's artwork where available and draw illustrative samples otherwise.
export async function paintBadge(patch, section, config) {
  const canvas = document.createElement('canvas');
  canvas.width = patch.tape || patch.ribbons ? 768 : 320;
  canvas.height = Math.round(canvas.width * patch.h / patch.w);
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  if (patch.art || patch.icon || patch.number) {
    const image = new Image();
    if (patch.icon) {
      const oas = config.oas[section.slug];
      const skills = [...oas.core_skills, ...oas.specialist_skills];
      const skill = skills.find(item => item.name.toLowerCase() === patch.id);
      const stage = skill?.stage || oas.stage_requirement;
      const colour = patch.icon === 'sia-all' ? section.colour : config.oas.stages[stage];
      const svg = config.badgeIcons[patch.icon].replaceAll('currentColor', colour).replaceAll('OAS_STAGE', stage);
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    } else if (patch.art) {
      const path = patch.art.replace('SECTION', section.slug);
      image.src = path.startsWith('/') ? path : '/assets/images/badges/uniform/' + path;
    }
    try {
      if (patch.number) image.src = await serviceYearImage(patch);
      await image.decode();
      if (patch.round) {
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.clip();
      }
      ctx.drawImage(image, 0, 0, w, h);
      return canvas;
    } catch {
      console.warn('Could not load uniform artwork', patch.id);
    }
  }

  function label(text, colour, size, y = h / 2) {
    ctx.font = 'bold ' + size + 'px Arial, sans-serif';
    ctx.fillStyle = colour;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, y, w * .9);
  }
  function backing(colour, round = false) {
    ctx.beginPath();
    ctx.roundRect(5, 5, w - 10, h - 10, round ? w / 2 : h * .07);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#f5e6bc';
    ctx.stroke();
    ctx.clip();
  }
  if (patch.tape || patch.number) {
    backing(patch.fill || '#183a78');
    label(patch.tape || patch.number, patch.ink || (patch.number ? 'white' : '#ffda63'), h * (patch.number ? .85 : .56));
  } else if (patch.ribbons) {
    const colours = ['#a32b43', '#137969', '#73478e', '#286598', '#b75530'];
    const width = w / patch.ribbons;
    for (let i = 0; i < patch.ribbons; i++) {
      const x = i * width;
      ctx.fillStyle = '#f1dfaf';
      ctx.fillRect(x, 0, width * .92, h);
      ctx.fillStyle = colours[i];
      ctx.fillRect(x + width * .03, 5, width * .86, h - 10);
      ctx.fillStyle = '#fff0c4';
      for (const stripe of [.19, .66]) ctx.fillRect(x + stripe * width, 5, width * .075, h - 10);
    }
  } else if (patch.id === 'wings') {
    ctx.fillStyle = '#f3d897';
    for (let i = 0; i < 4; i++) ctx.fillRect(i * 30, i * 16, w - i * 60, 10);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, h / 2, 0, Math.PI * 2);
    ctx.fill();
    label('S', '#192c53', 48);
  } else if (patch.id === 'knot') {
    ['#b35c34', '#ffcb33', '#872639', '#14845e', '#c72038'].forEach((colour, i) => {
      ctx.fillStyle = colour;
      ctx.fillRect(i * 30, 0, 190, h - i * 36);
    });
    ctx.fillStyle = '#f4cc75';
    ctx.fillRect(5, 24, 310, 80);
    label('ROVERS', '#422711', 55, 68);
  } else if (patch.id === 'aid') {
    backing('#126750');
    ctx.fillStyle = 'white';
    ctx.fillRect(130, 32, 60, 160);
    ctx.fillRect(80, 82, 160, 60);
  } else if (patch.id === 'earth') {
    backing('#167a92', true);
    ctx.strokeStyle = '#d2f19a';
    for (const width of [37, 85]) {
      ctx.beginPath();
      ctx.ellipse(160, 133, width, 85, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#d2f19a';
    ctx.fillRect(75, 130, 170, 6);
    label('EARTH TRIBE', 'white', 29, 252);
  } else {
    const event = patch.id === 'event';
    backing(event ? '#17466a' : '#245954', event);
    ctx.fillStyle = '#ffbb56';
    ctx.beginPath();
    ctx.arc(202, 90, 41, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9bdcbe';
    ctx.fill(new Path2D('M20 160 L112 57 L157 119 L183 92 L275 160 Z'));
    ctx.fillStyle = '#fff5da';
    ctx.fill(new Path2D('M83 90 L112 57 L140 96 L113 83 L104 96 Z'));
    label(event ? 'EVENT' : patch.id.toUpperCase(), '#fff5da', event ? 48 : 33, event ? 218 : 192);
  }
  return canvas;
}
