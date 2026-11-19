(function () {
  const {
    PROTOCOL_SIGNATURE,
    PLATFORMS,
    DEFAULT_STATE,
    detectPlatformFromHostname,
    mergeWithDefaults,
    generateActivePrompt
  } = window.ProtocolPromptEngine;

  const currentPlatform = detectPlatformFromHostname(window.location.hostname);
  if (!currentPlatform) return;

  let currentState = mergeWithDefaults(DEFAULT_STATE);
  let isInjecting = false;

  chrome.storage.local.get(null, (stored) => {
    currentState = mergeWithDefaults(stored);
    if (!stored || Object.keys(stored).length === 0 || stored.schemaVersion !== currentState.schemaVersion) {
      chrome.storage.local.set(currentState);
    }
    updateFloatingHud();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    const raw = { ...currentState };
    for (const [key, { newValue }] of Object.entries(changes)) {
      raw[key] = newValue;
    }
    currentState = mergeWithDefaults(raw);
    updateFloatingHud();
  });

  function isPlatformMatched() {
    return currentState.selectedAI === currentPlatform;
  }

  function resolveRootEditor(el) {
    if (!el) return null;
    if (el.tagName === "TEXTAREA") return el;
    if (el.isContentEditable) {
      // Walk up to the root contenteditable editor (e.g., div.ql-editor or div.ProseMirror), never an inner <p>
      let root = el;
      while (
        root.parentElement &&
        root.parentElement.isContentEditable &&
        root.parentElement !== document.body
      ) {
        root = root.parentElement;
      }
      return root;
    }
    return null;
  }

  function getEditorElement() {
    // 1. Check currently focused editable element first
    const active = document.activeElement;
    if (active && active.offsetParent !== null) {
      const resolved = resolveRootEditor(active);
      if (resolved) return resolved;
    }

    // 2. Fall back to platform-specific selectors
    const selectors = PLATFORMS[currentPlatform].editorSelectors;
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.offsetParent !== null) {
        return resolveRootEditor(el) || el;
      }
    }
    return null;
  }

  function getSendButton() {
    const selectors = PLATFORMS[currentPlatform].sendSelectors;
    for (const sel of selectors) {
      const btn = document.querySelector(sel);
      if (
        btn &&
        !btn.disabled &&
        btn.getAttribute("aria-disabled") !== "true" &&
        btn.offsetParent !== null
      ) {
        return btn;
      }
    }
    return null;
  }

  function readEditorText(el) {
    if (!el) return "";
    if (el.tagName === "TEXTAREA") return el.value || "";
    return el.innerText || el.textContent || "";
  }

  function selectAllInElement(el) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(el);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function moveCaretToEnd(el) {
    el.focus();
    if (el.tagName === "TEXTAREA") {
      el.selectionStart = el.selectionEnd = el.value.length;
      return;
    }
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function alreadyHasProtocol(text) {
    return (text || "").includes(PROTOCOL_SIGNATURE);
  }

  function writeEditorText(el, fullText) {
    el.focus();

    if (el.tagName === "TEXTAREA") {
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value"
      ).set;
      nativeSetter.call(el, fullText);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }

    // Strategy 1: Synthetic Clipboard Paste (preserves line breaks in ProseMirror & Quill)
    selectAllInElement(el);
    try {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData("text/plain", fullText);
      const pasteEvent = new ClipboardEvent("paste", {
        clipboardData: dataTransfer,
        bubbles: true,
        cancelable: true
      });
      el.dispatchEvent(pasteEvent);
    } catch (_) {
      // Fallback handled below
    }

    // Strategy 2: Verify protocol header was inserted; otherwise use execCommand
    if (!alreadyHasProtocol(readEditorText(el))) {
      selectAllInElement(el);
      document.execCommand("insertText", false, fullText);
    }

    // Strategy 3: Final DOM paragraph fallback if both clipboard & execCommand were blocked
    if (!alreadyHasProtocol(readEditorText(el))) {
      el.innerHTML = "";
      fullText.split("\n").forEach((line) => {
        const p = document.createElement("p");
        p.textContent = line || "\u200B";
        el.appendChild(p);
      });
      el.dispatchEvent(new InputEvent("input", { bubbles: true }));
    }
  }

  function isControlCommand(text) {
    const cleaned = text.trim().toLowerCase().replace(/[.!?$]+/g, "").replace(/\s+/g, " ");
    return (
      cleaned === "switch to dpsp" ||
      cleaned === "switch to psp" ||
      cleaned === "switch to psps"
    );
  }

  function shouldInjectNow(userText) {
    if (!currentState.enabled) return false;
    if (!isPlatformMatched()) return false;
    if (!currentState.armed) return false;
    if (!userText || !userText.trim()) return false;
    if (isControlCommand(userText)) return false;
    if (alreadyHasProtocol(userText)) return false;
    return true;
  }

  function showPageToast(message) {
    let toast = document.getElementById("psp-page-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "psp-page-toast";
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
      toast.classList.remove("visible");
    }, 2800);
  }

  function formatWrappedPayload(protocolInstruction, userInput) {
    const trimmed = (userInput || "").trim();
    return `${protocolInstruction}\n\n====================\nINPUT (PROVIDED NOTES / UPLOADED FILE / TOPIC):\n====================\n${trimmed}`;
  }

  function applyProtocolDirectlyToBox() {
    const editor = getEditorElement();
    if (!editor) return false;

    const existingText = readEditorText(editor).trim();
    if (alreadyHasProtocol(existingText)) {
      moveCaretToEnd(editor);
      showPageToast(`${currentState.mode} is already in the chat box`);
      return true;
    }

    const protocolInstruction = generateActivePrompt(currentState);
    const payload = formatWrappedPayload(protocolInstruction, existingText);

    writeEditorText(editor, payload);
    moveCaretToEnd(editor);

    // Disarm single-shot injection so follow-up messages send normally without wasting tokens
    currentState.armed = false;
    chrome.storage.local.set({ armed: false });
    updateFloatingHud();

    const aiName = PLATFORMS[currentPlatform]?.name || "AI";
    showPageToast(
      existingText
        ? `✓ Wrapped your input with ${currentState.mode} on ${aiName}`
        : `✓ Inserted ${currentState.mode} — add notes/topic or attach a file & send`
    );
    return true;
  }

  function clickSendWhenReady(editor, attemptsLeft = 18) {
    const sendBtn = getSendButton();
    if (sendBtn) {
      sendBtn.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      sendBtn.click();
      setTimeout(() => {
        isInjecting = false;
      }, 350);
      return;
    }

    if (attemptsLeft > 0) {
      setTimeout(() => clickSendWhenReady(editor, attemptsLeft - 1), 40);
    } else {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          code: "Enter",
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true
        })
      );
      setTimeout(() => {
        isInjecting = false;
      }, 350);
    }
  }

  function performInjectionAndSend(editor) {
    const userInput = readEditorText(editor);
    if (!shouldInjectNow(userInput)) return false;

    const protocolInstruction = generateActivePrompt(currentState);
    const combinedPayload = formatWrappedPayload(protocolInstruction, userInput);

    isInjecting = true;
    writeEditorText(editor, combinedPayload);

    // Disarm single-shot injection so subsequent messages in this chat don't re-paste the prompt
    currentState.armed = false;
    chrome.storage.local.set({ armed: false });
    updateFloatingHud();

    showPageToast(`✓ Applied ${currentState.mode} once — follow-ups will send normally`);

    requestAnimationFrame(() => {
      setTimeout(() => clickSendWhenReady(editor), 60);
    });

    return true;
  }

  // Listen for direct commands from popup.js
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "APPLY_TO_CHAT") {
      currentState.enabled = true;
      currentState.selectedAI = currentPlatform;
      chrome.storage.local.set({ enabled: true, selectedAI: currentPlatform });
      updateFloatingHud();
      const ok = applyProtocolDirectlyToBox();
      sendResponse({ ok });
      return true;
    }
  });

  // Auto-wrap once when pressing Enter inside the active AI chat editor
  document.addEventListener(
    "keydown",
    (e) => {
      if (isInjecting) return;
      if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) {
        return;
      }

      const editor = getEditorElement();
      if (!editor || !editor.contains(e.target)) return;

      const userInput = readEditorText(editor);
      if (!shouldInjectNow(userInput)) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      performInjectionAndSend(editor);
    },
    true
  );

  // Auto-wrap once when clicking Send inside the active AI chat page
  document.addEventListener(
    "click",
    (e) => {
      if (isInjecting) return;
      const sendBtn = getSendButton();
      if (!sendBtn || !sendBtn.contains(e.target)) return;

      const editor = getEditorElement();
      if (!editor) return;

      const userInput = readEditorText(editor);
      if (!shouldInjectNow(userInput)) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      performInjectionAndSend(editor);
    },
    true
  );

  // Floating Status & Quick-Inject Pill
  function ensureHudElement() {
    let hud = document.getElementById("psp-floating-hud");
    if (hud) return hud;

    hud = document.createElement("div");
    hud.id = "psp-floating-hud";
    hud.innerHTML = `
      <button type="button" id="psp-hud-toggle" title="Turn Extension On/Off">
        <span class="psp-hud-dot"></span>
        <span id="psp-hud-mode">PSP</span>
      </button>
      <span id="psp-hud-detail">Extension Off</span>
      <button type="button" id="psp-hud-inject" title="Insert or wrap protocol directly in chat box">Apply Now</button>
      <button type="button" id="psp-hud-action">Turn On</button>
    `;
    document.body.appendChild(hud);

    hud.querySelector("#psp-hud-toggle").addEventListener("click", () => {
      const nextEnabled = !currentState.enabled;
      currentState.enabled = nextEnabled;
      if (nextEnabled) {
        currentState.armed = true;
        currentState.selectedAI = currentPlatform;
      }
      chrome.storage.local.set({
        enabled: nextEnabled,
        armed: currentState.armed,
        selectedAI: currentState.selectedAI
      });
      updateFloatingHud();
    });

    hud.querySelector("#psp-hud-inject").addEventListener("click", () => {
      currentState.enabled = true;
      currentState.selectedAI = currentPlatform;
      chrome.storage.local.set({ enabled: true, selectedAI: currentPlatform });
      updateFloatingHud();
      applyProtocolDirectlyToBox();
    });

    hud.querySelector("#psp-hud-action").addEventListener("click", () => {
      if (!currentState.enabled || !isPlatformMatched()) {
        currentState.selectedAI = currentPlatform;
        currentState.enabled = true;
        currentState.armed = true;
        chrome.storage.local.set({
          selectedAI: currentPlatform,
          enabled: true,
          armed: true
        });
      } else {
        currentState.enabled = true;
        currentState.armed = true;
        chrome.storage.local.set({ enabled: true, armed: true });
        showPageToast(`✓ Re-armed ${currentState.mode} for next message`);
      }
      updateFloatingHud();
    });

    return hud;
  }

  function updateFloatingHud() {
    if (!document.body) return;
    const hud = ensureHudElement();
    const modeSpan = hud.querySelector("#psp-hud-mode");
    const detailSpan = hud.querySelector("#psp-hud-detail");
    const injectBtn = hud.querySelector("#psp-hud-inject");
    const actionBtn = hud.querySelector("#psp-hud-action");

    if (!currentState.enabled) {
      hud.dataset.mode = "OFF";
      hud.classList.add("psp-inactive");
      modeSpan.textContent = "PSP";
      detailSpan.textContent = "Extension Off";
      injectBtn.style.display = "none";
      actionBtn.textContent = "Turn On";
      actionBtn.className = "psp-pill-engage";
      return;
    }

    hud.dataset.mode = currentState.mode;
    modeSpan.textContent = currentState.mode;

    const matched = isPlatformMatched();
    hud.classList.toggle("psp-inactive", !matched);

    if (!matched) {
      const targetName = PLATFORMS[currentState.selectedAI]?.name || "Other AI";
      const hereName = PLATFORMS[currentPlatform]?.name || "Here";
      detailSpan.textContent = `Selected: ${targetName}`;
      injectBtn.style.display = "none";
      actionBtn.textContent = `Switch to ${hereName}`;
      actionBtn.className = "psp-pill-switch";
      return;
    }

    injectBtn.style.display = "inline-block";

    if (currentState.mode === "PSPS") {
      const count = currentState.pspsSettings.characters.length;
      const scenes = currentState.pspsSettings.scenarios || [];
      detailSpan.textContent =
        scenes.length > 0
          ? `${count} Cast • ${scenes.length} Scene${scenes.length > 1 ? "s" : ""}`
          : `${count} Cast • ${currentState.pspsSettings.language || "English"}`;
    } else if (currentState.mode === "DPSP") {
      detailSpan.textContent = `${currentState.dpspSettings.persona || "Aizen"} • ${currentState.dpspSettings.language || "English"}`;
    } else {
      detailSpan.textContent = `${currentState.pspSettings.persona || "Koro-sensei"} • ${currentState.pspSettings.language || "English"}`;
    }

    if (currentState.armed) {
      actionBtn.textContent = "Ready";
      actionBtn.className = "psp-pill-ready";
    } else {
      actionBtn.textContent = "Re-arm Next";
      actionBtn.className = "psp-pill-standby";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateFloatingHud);
  } else {
    updateFloatingHud();
  }

  setInterval(() => {
    if (document.body && !document.getElementById("psp-floating-hud")) {
      updateFloatingHud();
    }
  }, 2000);
})();