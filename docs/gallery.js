(() => {
  'use strict';
  let destroyActiveGallery = null;
  window.destroyKiyoGallery = () => destroyActiveGallery?.();

  window.initKiyoGallery = function (suppliedMixes) {
    destroyActiveGallery?.();
    const viewport = document.getElementById('gallery-viewport');
    const source = suppliedMixes || window.KIYO_GALLERY || window.KIYO_DATA;
    const mixes = Array.isArray(source) ? source : source?.mixes || [];
    if (!viewport || !mixes.length) return;

    const shell = viewport.closest('.gallery-shell') || viewport.parentElement;
    const list = viewport.querySelector('.gallery-titles');
    const sleeves = [...shell.querySelectorAll('.orbit-sleeve')]
      .sort((a,b) => Number(a.dataset.slot || 0) - Number(b.dataset.slot || 0)).slice(0,7);
    const rows = new Map(), links = new Map(), cleanups = [];
    const motion = document.getElementById('gallery-motion');
    const previousButton = document.getElementById('gallery-prev');
    const nextButton = document.getElementById('gallery-next');
    const openLink = document.getElementById('gallery-open');
    const number = document.getElementById('gallery-number');
    const caption = document.getElementById('gallery-current-caption');
    const live = document.getElementById('gallery-live');
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value,low,high) => Math.min(high,Math.max(low,value));
    let paused = media.matches, current = -1, target = 0, smooth = 0;
    let rowHeight = 70, anchor = 0.10, cardWidth = 260;
    let animationFrame = 0, resizeFrame = 0, previousTime = 0;
    let announceTimer = 0, wheelTimer = 0, destroyed = false;
    let nearbyRows = new Set(), pendingFocus = null, navigationTarget = null, gesture = null;
    let lastWidth = -1, lastHeight = -1, lastCardWidth = -1, originalSnapType = viewport.style.scrollSnapType;

    viewport.querySelectorAll('[data-mix-index]').forEach((row,fallbackIndex) => {
      const value = Number(row.dataset.mixIndex);
      const index = Number.isInteger(value) ? value : fallbackIndex;
      if (index < 0 || index >= mixes.length) return;
      rows.set(index,row);
      const link = row.querySelector('[data-gallery-link]') || row.querySelector('a');
      if (link) {
        links.set(index,link);
        link.tabIndex = -1;
        link.removeAttribute('aria-current');
      }
      row.classList.remove('is-active','is-near');
      row.style.transform = 'none';
      row.style.opacity = '';
      row.style.scrollSnapAlign = 'start';
      const title = row.querySelector('.gallery-title');
      if (title) title.style.fontSize = '';
    });
    sleeves.forEach(element => {
      element.setAttribute('aria-hidden','true');
      element.dataset.assignedIndex = '';
    });

    function listen(element,type,handler,options) {
      if (!element) return;
      element.addEventListener(type,handler,options);
      cleanups.push(() => element.removeEventListener(type,handler,options));
    }
    function destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(animationFrame);
      cancelAnimationFrame(resizeFrame);
      clearTimeout(announceTimer);
      clearTimeout(wheelTimer);
      viewport.style.scrollSnapType = originalSnapType;
      shell.classList.remove('is-dragging');
      cleanups.forEach(cleanup => cleanup());
      if (destroyActiveGallery === destroy) destroyActiveGallery = null;
    }
    destroyActiveGallery = destroy;

    function requestDraw() {
      if (destroyed) return;
      if (!viewport.isConnected) { destroy(); return; }
      if (!animationFrame) animationFrame = requestAnimationFrame(draw);
    }
    function announce() {
      if (live && current >= 0) live.textContent = `${mixes[current].title}、${current + 1}作品目、全${mixes.length}作品`;
    }
    function applyPendingFocus() {
      if (pendingFocus !== current) return;
      pendingFocus = null;
      links.get(current)?.focus({preventScroll:true});
    }
    function setCurrent(index) {
      if (current === index) { applyPendingFocus(); return; }
      const oldLink = links.get(current);
      rows.get(current)?.classList.remove('is-active');
      if (oldLink) { oldLink.tabIndex = -1; oldLink.removeAttribute('aria-current'); }
      current = index;
      const mix = mixes[index], link = links.get(index), ui = window.KIYO_UI || {};
      rows.get(index)?.classList.add('is-active');
      if (link) { link.tabIndex = 0; link.setAttribute('aria-current','true'); }
      if (number) number.textContent = String(index + 1).padStart(String(mixes.length).length,'0');
      if (caption) caption.textContent = ui.formatLabel ? ui.formatLabel(mix) : (mix.formats || []).join(' / ');
      if (openLink) openLink.href = ui.mixUrl ? ui.mixUrl(mix) : link?.href || openLink.href;
      if (previousButton) previousButton.disabled = index === 0;
      if (nextButton) nextButton.disabled = index === mixes.length - 1;
      clearTimeout(announceTimer);
      announceTimer = setTimeout(announce,160);
      applyPendingFocus();
    }

    function drawRows() {
      const before = Math.ceil(viewport.clientHeight * anchor / rowHeight) + 1;
      const after = Math.ceil(viewport.clientHeight * (1 - anchor) / rowHeight) + 1;
      const nextNearby = new Set();
      const start = Math.max(0,Math.floor(target) - before);
      const end = Math.min(mixes.length - 1,Math.ceil(target) + after);
      for (let index = start; index <= end; index += 1) {
        const row = rows.get(index);
        if (!row) continue;
        nextNearby.add(index);
        if (!nearbyRows.has(index)) row.classList.add('is-near');
        row.style.opacity = String(clamp(1 - Math.abs(index - target) * 0.07,0.82,1));
      }
      nearbyRows.forEach(index => {
        if (nextNearby.has(index)) return;
        const row = rows.get(index);
        row?.classList.remove('is-near');
        if (row) row.style.opacity = '';
      });
      nearbyRows = nextNearby;
    }

    // Every sleeve stays on one horizontal plane. Only the horizontal orbit and
    // the yaw change; there is no tilt, diagonal spin, or vertical displacement.
    function drawSleeves() {
      if (!sleeves.length) return;
      const center = Math.round(smooth), poolRadius = Math.floor(sleeves.length / 2);
      const assigned = new Map();
      for (let index = Math.max(0,center - poolRadius); index <= Math.min(mixes.length - 1,center + poolRadius); index += 1) {
        assigned.set(index % sleeves.length,index);
      }
      const angleStep = 0.38;
      const radius = cardWidth * 1.16 / Math.sin(angleStep);
      sleeves.forEach((element,slot) => {
        const index = assigned.get(slot);
        if (index === undefined) {
          element.style.visibility = 'hidden'; element.style.opacity = '0';
          return;
        }
        if (element.dataset.assignedIndex !== String(index)) {
          element.dataset.assignedIndex = String(index);
          window.KIYO_UI?.releaseJackets?.(element);
          element.innerHTML = window.KIYO_UI?.artwork ? window.KIYO_UI.artwork(mixes[index],{decorative:true}) : '';
          window.KIYO_UI?.fitJackets?.(element);
        }
        const distance = index - smooth;
        const angle = distance * angleStep;
        const x = Math.sin(angle) * radius;
        const z = (Math.cos(angle) - 1) * radius * 0.55;
        const yaw = -angle * 180 / Math.PI;
        const opacity = clamp(0.94 - Math.abs(distance) * 0.13,0.30,0.94);
        element.style.visibility = 'visible';
        element.style.opacity = String(opacity);
        element.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(3)}px,0px,${z.toFixed(3)}px) rotateY(${yaw.toFixed(3)}deg)`;
        element.style.zIndex = String(30 - Math.round(Math.abs(distance) * 5));
      });
    }
    function draw(time) {
      animationFrame = 0;
      if (destroyed || !viewport.isConnected) { destroy(); return; }
      const elapsed = previousTime ? Math.min(64,time - previousTime) : 16;
      previousTime = time;
      if (paused) smooth = Math.round(target);
      else {
        // Bound long jumps so Home/End never fetches the entire catalog in flight.
        if (Math.abs(target - smooth) > 2) smooth = target - Math.sign(target - smooth) * 2;
        smooth += (target - smooth) * (1 - Math.exp(-elapsed / 95));
        if (Math.abs(target - smooth) < 0.001) smooth = target;
      }
      setCurrent(clamp(Math.round(target),0,mixes.length - 1));
      drawRows();
      drawSleeves();
      if (!paused && smooth !== target) animationFrame = requestAnimationFrame(draw);
      else previousTime = 0;
    }
    function readScroll() {
      target = clamp(viewport.scrollTop / rowHeight,0,mixes.length - 1);
      if (navigationTarget !== null && Math.abs(target - navigationTarget) < 0.01) navigationTarget = null;
      requestDraw();
    }
    function go(index,focusTitle=false) {
      const next = clamp(index,0,mixes.length - 1);
      navigationTarget = next;
      if (focusTitle) pendingFocus = next;
      const top = next * rowHeight;
      if (Math.abs(viewport.scrollTop - top) < 1) {
        target = next; navigationTarget = null; requestDraw(); return;
      }
      viewport.scrollTo({top,behavior:paused ? 'auto' : 'smooth'});
    }
    function navigationBase() { return Math.round(navigationTarget ?? target); }
    function onNavigation(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      let destination;
      if (['ArrowDown','ArrowRight','PageDown'].includes(event.key)) destination = navigationBase() + 1;
      else if (['ArrowUp','ArrowLeft','PageUp'].includes(event.key)) destination = navigationBase() - 1;
      else if (event.key === 'Home') destination = 0;
      else if (event.key === 'End') destination = mixes.length - 1;
      else if (event.key === 'Enter' && event.target === viewport) {
        event.preventDefault(); links.get(current)?.click(); return;
      } else return;
      event.preventDefault();
      go(destination,Boolean(event.target.closest?.('[data-gallery-link]')));
    }

    function resize() {
      resizeFrame = 0;
      if (destroyed || !viewport.isConnected) { destroy(); return; }
      const width = viewport.clientWidth, height = viewport.clientHeight;
      const viewportStyle = getComputedStyle(viewport);
      const configuredRow = parseFloat(viewportStyle.getPropertyValue('--gallery-row'));
      const configuredAnchor = parseFloat(viewportStyle.getPropertyValue('--gallery-anchor'));
      const nextRowHeight = configuredRow > 0 ? configuredRow : rows.get(0)?.clientHeight || 70;
      const nextCardWidth = sleeves[0]?.clientWidth || Math.min(420,width * 0.58);
      const nextAnchor = Number.isFinite(configuredAnchor) ? clamp(configuredAnchor,0.05,0.9) : 0.10;
      if (lastWidth === width && lastHeight === height && lastCardWidth === nextCardWidth && rowHeight === nextRowHeight && anchor === nextAnchor) return;
      lastWidth = width; lastHeight = height; lastCardWidth = nextCardWidth;
      rowHeight = nextRowHeight; anchor = nextAnchor; cardWidth = Math.max(120,nextCardWidth);
      const initialIndex = clamp(Number.parseInt(viewport.dataset.initialIndex,10) || 0,0,mixes.length - 1);
      const selected = current < 0 ? initialIndex : current;
      const before = Math.max(10,height * anchor - rowHeight / 2);
      const after = Math.max(0,height - before - rowHeight);
      if (list) {
        list.style.paddingTop = `${before}px`;
        list.style.paddingBottom = `${after}px`;
      }
      viewport.style.scrollPaddingTop = `${before}px`;
      viewport.style.scrollPaddingBottom = `${after}px`;
      viewport.style.setProperty('--gallery-pad-before',`${before}px`);
      viewport.style.setProperty('--gallery-pad-after',`${after}px`);
      viewport.scrollTop = selected * rowHeight;
      target = selected; smooth = selected; navigationTarget = null;
      requestDraw();
    }
    function scheduleResize() {
      if (!resizeFrame && !destroyed) resizeFrame = requestAnimationFrame(resize);
    }
    function updateMotion() {
      if (motion) {
        motion.setAttribute('aria-pressed',String(paused));
        motion.textContent = paused ? '動きを再開' : '動きを止める';
        motion.setAttribute('aria-label',paused ? 'ジャケットの動きを再開' : 'ジャケットの動きを止める');
      }
      document.body.classList.toggle('gallery-motion-off',paused);
      if (paused) {
        target = clamp(Math.round(viewport.scrollTop / rowHeight),0,mixes.length - 1);
        viewport.scrollTo({top:target * rowHeight,behavior:'auto'});
        smooth = target; navigationTarget = null;
      }
      requestDraw();
    }
    function stopHorizontalGesture(snap=true) {
      const active = gesture;
      gesture = null;
      shell.classList.remove('is-dragging');
      viewport.style.scrollSnapType = originalSnapType;
      if (active && viewport.hasPointerCapture?.(active.id)) viewport.releasePointerCapture(active.id);
      if (!active?.horizontal || !snap) return;
      const moved = active.lastX - active.x;
      let destination = Math.round(viewport.scrollTop / rowHeight);
      const startIndex = Math.round(active.startScroll / rowHeight);
      if (destination === startIndex && Math.abs(moved) > cardWidth * 0.18) destination = startIndex - Math.sign(moved);
      go(destination);
    }
    function onPointerDown(event) {
      if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      if (event.target.closest?.('a,button,input,select,textarea,summary')) return;
      navigationTarget = null;
      clearTimeout(wheelTimer);
      viewport.style.scrollSnapType = originalSnapType;
      gesture = {id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,startScroll:viewport.scrollTop,horizontal:false};
    }
    function onPointerMove(event) {
      if (!gesture || gesture.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
      gesture.lastX = event.clientX;
      if (!gesture.horizontal) {
        if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return;
        if (Math.abs(dy) >= Math.abs(dx) * 0.9) { gesture = null; return; }
        gesture.horizontal = true;
        viewport.style.scrollSnapType = 'none';
        shell.classList.add('is-dragging');
        viewport.setPointerCapture?.(event.pointerId);
      }
      if (event.cancelable) event.preventDefault();
      viewport.scrollTop = clamp(gesture.startScroll - dx / (cardWidth * 1.05) * rowHeight,0,(mixes.length - 1) * rowHeight);
      readScroll();
    }
    function onHorizontalWheel(event) {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY) || !event.deltaX) {
        if (Math.abs(event.deltaY) > 0) navigationTarget = null;
        return;
      }
      if (event.cancelable) event.preventDefault();
      navigationTarget = null;
      viewport.style.scrollSnapType = 'none';
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
      viewport.scrollTop = clamp(viewport.scrollTop + event.deltaX * unit / (cardWidth * 1.05) * rowHeight,0,(mixes.length - 1) * rowHeight);
      readScroll();
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        viewport.style.scrollSnapType = originalSnapType;
        go(Math.round(viewport.scrollTop / rowHeight));
      },140);
    }

    listen(viewport,'scroll',readScroll,{passive:true});
    listen(viewport,'scrollend',announce);
    listen(viewport,'keydown',onNavigation);
    listen(previousButton,'click',() => go(navigationBase() - 1));
    listen(nextButton,'click',() => go(navigationBase() + 1));
    listen(shell,'pointerdown',onPointerDown,{passive:true});
    listen(shell,'pointermove',onPointerMove,{passive:false});
    listen(shell,'pointerup',event => { if (gesture?.id === event.pointerId) stopHorizontalGesture(); });
    listen(shell,'pointercancel',event => { if (gesture?.id === event.pointerId) stopHorizontalGesture(false); });
    // Touch starts on the cover. Ignore the implicit capture lost by that
    // child when the horizontal drag is handed to the scrolling viewport.
    listen(viewport,'lostpointercapture',event => {
      if (event.target === viewport && gesture?.id === event.pointerId) stopHorizontalGesture();
    });
    listen(shell,'wheel',onHorizontalWheel,{passive:false});
    listen(motion,'click',() => { paused = !paused; updateMotion(); });
    listen(media,'change',event => { paused = event.matches; updateMotion(); });
    listen(window,'resize',scheduleResize,{passive:true});
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(scheduleResize);
      observer.observe(viewport);
      if (sleeves[0]) observer.observe(sleeves[0]);
      cleanups.push(() => observer.disconnect());
    }
    resize();
    updateMotion();
  };
})();
