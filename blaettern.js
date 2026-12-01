(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const nativeTurns = window.self === window.top && location.protocol !== "file:" && "CSSViewTransitionRule" in window;
  const linkSelector = 'a[data-turn="next"][href], a[data-turn="prev"][href]';
  const interactive = 'a, button, input, select, textarea, label, summary, video, audio, [tabindex], [contenteditable]:not([contenteditable="false"]), [role="slider"], [role="button"], [role="tab"], [role="link"], [role="textbox"]';
  window.addEventListener("pagereveal", (event) => {
    const previousUrl = event.activation?.from?.url || window.navigation?.activation?.from?.url;
    if (!previousUrl) return;
    const previousName = new URL(previousUrl).pathname.split("/").pop();
    const positions = { "": 1, "index.html": 1, "erdbeben-cyberangriffe-verschluesselung.html": 1, "wittig.html": 2, "trier.html": 3, "jerusalem.html": 4, "afghanistan.html": 5 };
    const previous = positions[previousName];
    if (previous) document.documentElement.dataset.arrival = Number(document.body?.dataset.page) < previous ? "prev" : "next";
  });
  let cancelTurn = null;
  let touch = null;

  function clear() {
    touch = null;
    if (cancelTurn) cancelTurn();
  }

  function paperLink(direction) {
    return document.querySelector('.folio-bar a[data-turn="' + direction + '"][href]');
  }

  function hasSelection() {
    const selection = window.getSelection();
    return selection && !selection.isCollapsed;
  }

  function hasModifier(event) {
    return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
  }

  function startFallback(link) {
    const href = link.href;
    const stage = document.createElement("div");
    stage.className = "folio-stage";
    stage.dataset.turn = link.dataset.turn;
    stage.setAttribute("aria-hidden", "true");
    stage.setAttribute("inert", "");
    stage.style.width = document.documentElement.clientWidth + "px";

    const under = document.createElement("div");
    under.className = "folio-under";
    const preview = document.createElement("iframe");
    preview.tabIndex = -1;
    preview.title = "";
    preview.setAttribute("aria-hidden", "true");
    preview.setAttribute("sandbox", "allow-same-origin");

    const sheet = document.createElement("div");
    sheet.className = "folio-sheet";
    const viewport = document.createElement("div");
    viewport.className = "folio-viewport";
    // Preserve the reader's exact viewport, including open reading tools and sticky elements.
    for (const node of document.body.children) {
      if (node.matches("script, style, link, template, noscript")) continue;
      const copy = node.cloneNode(true);
      if (copy.id) copy.removeAttribute("id");
      for (const child of copy.querySelectorAll("[id]")) child.removeAttribute("id");
      for (const child of copy.querySelectorAll("script, iframe")) child.remove();
      if (copy.matches(interactive)) copy.tabIndex = -1;
      for (const child of copy.querySelectorAll(interactive)) child.tabIndex = -1;
      viewport.append(copy);
    }
    sheet.append(viewport);
    stage.append(under, sheet);

    let startTimer;
    let finishTimer;
    let started = false;
    let committed = false;

    function cleanup() {
      clearTimeout(startTimer);
      clearTimeout(finishTimer);
      preview.removeEventListener("load", start);
      sheet.removeEventListener("animationend", finished);
      stage.remove();
      cancelTurn = null;
    }

    function visit() {
      if (committed || cancelTurn !== cleanup) return;
      committed = true;
      clearTimeout(startTimer);
      clearTimeout(finishTimer);
      window.location.assign(href);
      // A canceled navigation must leave the original page usable.
      finishTimer = window.setTimeout(cleanup, 1600);
    }

    function finished(event) {
      if (event.target === sheet && !event.pseudoElement && event.animationName === "folio-turn") visit();
    }

    function start() {
      if (started || cancelTurn !== cleanup) return;
      started = true;
      clearTimeout(startTimer);
      if (reducedMotion.matches) {
        visit();
        return;
      }
      stage.classList.add("folio-running");
      // Older browsers may skip animationend when the tab is backgrounded.
      finishTimer = window.setTimeout(visit, 780);
    }

    cancelTurn = cleanup;
    sheet.addEventListener("animationend", finished);
    preview.addEventListener("load", start, { once: true });
    preview.src = href;
    under.append(preview);
    document.body.append(stage);
    viewport.scrollTop = window.scrollY;
    viewport.scrollLeft = window.scrollX;
    startTimer = window.setTimeout(start, 140);
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || hasModifier(event)) return;
    const link = event.target.closest?.(linkSelector);
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    if (cancelTurn) {
      event.preventDefault();
      return;
    }
    if (nativeTurns || reducedMotion.matches) return;
    if (link.origin !== location.origin || !["http:", "https:", "file:"].includes(link.protocol)) return;
    event.preventDefault();
    try {
      startFallback(link);
    } catch {
      clear();
      window.location.assign(link.href);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.repeat || event.isComposing || hasModifier(event) || hasSelection()) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    if (event.target.closest?.(interactive) || document.querySelector('dialog[open], [aria-modal="true"]')) return;
    const link = paperLink(event.key === "ArrowRight" ? "next" : "prev");
    if (!link) return;
    event.preventDefault();
    if (!cancelTurn) link.click();
  });

  document.addEventListener("touchstart", (event) => {
    touch = null;
    const target = event.target;
    if (event.defaultPrevented || event.touches.length !== 1 || !target.closest?.("main") || target.closest(interactive)) return;
    const finger = event.touches[0];
    // Leave iOS and Android edge gestures, zoom and text selection to the browser.
    if (finger.clientX < 32 || finger.clientX > window.innerWidth - 32 || hasSelection()) return;
    if (window.visualViewport && window.visualViewport.scale > 1.01) return;
    touch = { id: finger.identifier, x: finger.clientX, y: finger.clientY, time: event.timeStamp };
  }, { passive: true });

  document.addEventListener("touchmove", (event) => {
    if (!touch) return;
    const finger = event.touches[0];
    if (event.touches.length !== 1 || finger.identifier !== touch.id
      || Math.abs(finger.clientY - touch.y) > 36) touch = null;
  }, { passive: true });

  document.addEventListener("touchend", (event) => {
    const gesture = touch;
    touch = null;
    if (!gesture || event.defaultPrevented || event.touches.length || hasSelection()) return;
    if (event.timeStamp - gesture.time > 750) return;
    const finger = event.changedTouches[0];
    if (!finger || finger.identifier !== gesture.id) return;
    const dx = finger.clientX - gesture.x;
    const dy = finger.clientY - gesture.y;
    if (Math.abs(dx) < 55 || Math.abs(dx) < 2 * Math.abs(dy) || Math.abs(dy) > 36) return;
    if (!cancelTurn) paperLink(dx < 0 ? "next" : "prev")?.click();
  }, { passive: true });

  document.addEventListener("touchcancel", () => { touch = null; }, { passive: true });
  window.addEventListener("beforeprint", clear);
  window.addEventListener("pagehide", clear);
  window.addEventListener("pageshow", (event) => { if (event.persisted) clear(); });
})();
