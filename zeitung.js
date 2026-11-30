(() => {
  function speechChunks() {
    const chunks = [];
    for (const node of document.querySelectorAll("h1, .dek, .story h3, .story p")) {
      let chunk = "";
      for (let word of node.textContent.trim().split(/\s+/u)) {
        if (chunk && chunk.length + word.length + 1 > 140) {
          chunks.push(chunk);
          chunk = "";
        }
        while (word.length > 140) {
          chunks.push(word.slice(0, 140));
          word = word.slice(140);
        }
        chunk = chunk ? chunk + " " + word : word;
        if (/[.!?…][»“”"')]*$/u.test(chunk)) {
          chunks.push(chunk);
          chunk = "";
        }
      }
      if (chunk) chunks.push(chunk);
    }
    return chunks;
  }

  function setup() {
    const tools = document.querySelector(".tools");
    if (!tools) return;

    const bookmark = document.getElementById("bookmark");
    const headline = document.querySelector("h1").textContent.trim();
    const articlePath = new URL(document.querySelector('link[rel="canonical"]')?.href || location.href).pathname;
    const bookmarkKey = (path) => "tageszeitung:gemerkt:" + path + ":" + headline;
    const key = bookmarkKey(articlePath);
    function showBookmark(saved) {
      bookmark.setAttribute("aria-pressed", String(saved));
      bookmark.querySelector("[data-label]").textContent = saved ? "Gemerkt" : "Merken";
    }
    let saved = false;
    try {
      // Older copies of the front page saved bookmarks under "/" or "index.html".
      const directory = new URL(".", location.href).pathname;
      for (const oldPath of [directory, directory + "index.html"]) {
        const oldKey = bookmarkKey(oldPath);
        if (oldKey !== key && localStorage.getItem(oldKey) === "1") {
          localStorage.setItem(key, "1");
          localStorage.removeItem(oldKey);
        }
      }
      saved = localStorage.getItem(key) === "1";
    } catch {
      // The button still works for this visit when storage is unavailable.
    }
    showBookmark(saved);
    bookmark.addEventListener("click", () => {
      saved = !saved;
      showBookmark(saved);
      try {
        if (saved) localStorage.setItem(key, "1");
        else localStorage.removeItem(key);
      } catch {
        // Keep the current in-memory state.
      }
    });

    const summary = document.getElementById("summary");
    const content = document.getElementById("summary-content");
    summary.setAttribute("aria-expanded", String(!content.hidden));
    summary.addEventListener("click", () => {
      content.hidden = !content.hidden;
      summary.setAttribute("aria-expanded", String(!content.hidden));
    });
    document.getElementById("print").addEventListener("click", () => window.print());

    const listen = document.getElementById("listen");
    const synth = window.speechSynthesis;
    if (synth && typeof window.SpeechSynthesisUtterance === "function") {
      const live = document.getElementById("live");
      let session = null;
      function setPlaying(playing) {
        listen.setAttribute("aria-pressed", String(playing));
        listen.querySelector("[data-label]").textContent = playing ? "Stoppen" : "Vorlesen";
      }
      function stop() {
        if (!session) return;
        session = null;
        setPlaying(false);
        synth.cancel();
      }
      function start() {
        const chunks = speechChunks();
        if (!chunks.length) return;
        const active = { current: null };
        session = active;
        let index = 0;
        live.textContent = "";
        setPlaying(true);
        function failed() {
          if (session !== active) return;
          stop();
          live.textContent = "Das Vorlesen konnte nicht fortgesetzt werden. Bitte versuche es erneut.";
        }
        function speakNext() {
          if (session !== active) return;
          if (index === chunks.length) {
            session = null;
            setPlaying(false);
            return;
          }
          try {
            const utterance = new SpeechSynthesisUtterance(chunks[index++]);
            active.current = utterance;
            utterance.lang = "de-DE";
            utterance.onend = () => {
              if (active.current !== utterance) return;
              active.current = null;
              speakNext();
            };
            utterance.onerror = () => {
              if (active.current === utterance) failed();
            };
            synth.speak(utterance);
          } catch {
            failed();
          }
        }
        speakNext();
      }
      setPlaying(false);
      listen.addEventListener("click", () => {
        if (session) stop();
        else start();
      });
      window.addEventListener("pagehide", stop);
    } else {
      listen.hidden = true;
    }

    tools.hidden = false;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, { once: true });
  else setup();
})();
