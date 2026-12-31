// Starts the animations and videos of a page, each on its own, so that one that fails does not stop the others, and adds the button that pauses them.
// Behind each animation is a still picture of it. It shows until the animation runs, while the graphics card recovers after a crash, and for good if the animation cannot run.
(() => {
  const { dark, white } = window.MOTION?.colors ?? {};
  const plain = (color) => ({ ink: color, leg: color, wing: color, colors: {} });          // the whole animal, its feet and trails in one color
  const border = (above) => { const [top, below] = above === 'dark' ? ['#ffffff', '#1a4fa0'] : ['#1a4fa0', '#ffffff']; return { ...plain(top), weight: 1.35, edge: .5, below: plain(below), ahead: 2.3, fade: 'left' }; };

  function fly(canvas) {
    const { fly: kind, above, follow } = canvas.dataset, look = follow === undefined ? { emblem: true } : { follow: true, trail: 1.8, dot: 1.4 };
    return new MotionArt(canvas, kind, canvas.closest('.title') ? { ...look, ...dark.all } : above ? border(above) : { follow: true, ...white.all });
  }

  // mice: paths of all points of those with four; of the nose of those with 37, unless data-trails names more, as in rodent-art.js. data-follow: the camera goes with the animals
  function mouse(canvas) {
    const { mouse: kind, above, follow, trails } = canvas.dataset, near = { camera: 'all', fade: 'edge', view: 2.7, trail: 1.1, weight: 1.2 };
    const look = above ? { ...border(above), ...(follow === undefined ? { view: 1.28, trail: 2.4, ahead: 1.05, level: true, weight: 1.1 } : near) } : { ...(follow === undefined ? { weight: 1.4 } : { ...near, view: 2.05, trail: 1.6 }), colors: dark.all.colors };
    return new RodentArt(canvas, kind, { dots: [0, 1, 2, 3], trails: [0, 1, 2, 3], trailTypes: trails ? trails.split(' ') : ['nose'], ...look });
  }

  const arts = window.arts = [];
  for (const [selector, make] of [['[data-fly]', fly], ['[data-mouse]', mouse]]) for (const canvas of document.querySelectorAll(selector)) {
    const live = (yes) => canvas.classList.toggle('live', yes);                            // hides the still picture, see site.css
    let art;
    try {
      art = make(canvas); art.rest();                                                      // goes on from the moment that the still picture shows
      canvas.addEventListener('contextlost', () => live(false));
      canvas.addEventListener('contextrestored', () => live(true));
      live(true); arts.push(art);
    } catch (error) { if (art) art.paused = true; console.error(error); }
  }
  document.querySelectorAll('[data-foot]').forEach((word) => { if (dark) word.style.color = dark.all.colors[word.dataset.foot]; });

  // videos play while they are on the screen. Nothing moves for visitors who prefer less motion, or who have paused it, also on the next page
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), videos = [...document.querySelectorAll('.themes video')], seen = new Set();
  let paused = false;
  try { paused = localStorage.getItem('motion') === 'off'; } catch { /* the browser keeps nothing */ }
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'motion';
  function update() {
    for (const art of arts) art.paused = paused;
    for (const video of videos) if (seen.has(video) && !paused && !calm.matches) video.play().catch(() => {}); else video.pause();
    button.title = paused ? 'Play animations' : 'Pause animations'; button.setAttribute('aria-label', button.title);
    button.innerHTML = `<svg viewBox="0 0 28 28" aria-hidden="true"><path d="${paused ? 'M11 8l9 6-9 6z' : 'M11 8v12M17 8v12'}"/></svg>`;
  }
  button.addEventListener('click', () => { paused = !paused; try { localStorage.setItem('motion', paused ? 'off' : 'on'); } catch { /* it still pauses this page */ } update(); });
  const watch = new IntersectionObserver((all) => { for (const { target, isIntersecting } of all) seen[isIntersecting ? 'add' : 'delete'](target); update(); }, { threshold: .2 });
  videos.forEach((video) => watch.observe(video));
  if (arts.length || videos.length) document.querySelector('.title .bar').after(button);
  update();
})();
