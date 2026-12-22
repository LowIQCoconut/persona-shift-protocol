(function () {
  const {
    PROTOCOL_SIGNATURE,
    PLATFORMS,
    DEFAULT_STATE,
    getTimeframeConfig,
    formatSecondsClock,
    clampPercentage,
    detectPlatformFromHostname,
    mergeWithDefaults,
    generateActivePrompt
  } = window.ProtocolPromptEngine;

  const currentPlatform = detectPlatformFromHostname(window.location.hostname);
  if (!currentPlatform) return;

  let currentState = mergeWithDefaults(DEFAULT_STATE);
  let isInjecting = false;

  // =========================================================
  // DPSP LIVE STOPWATCH & WEB AUDIO CHIME STATE
  // =========================================================
  const stopwatch = {
    dpspSessionActive: false,
    phase: "idle", // "idle" | "waiting_ai" | "running" | "overtime" | "paused"
    elapsedSeconds: 0,
    targetSeconds: 60,
    chimePlayed: false,
    intervalId: null,
    aiWatchId: null,
    sawAiGenerating: false,
    waitStartedAt: 0
  };

  let sharedAudioCtx = null;

  function unlockAudioContext() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!sharedAudioCtx) {
        sharedAudioCtx = new AudioCtx();
      }
      if (sharedAudioCtx.state === "suspended") {
        sharedAudioCtx.resume().catch(() => {});
      }
      return sharedAudioCtx;
    } catch (_) {
      return null;
    }
  }

  ["pointerdown", "keydown"].forEach((evt) => {
    document.addEventListener(evt, unlockAudioContext, { capture: true, passive: true });
  });

  // Pleasant harmonic bell ringtone when the target time expires
  function playPleasantRingtone() {
    const ctx = unlockAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Warm C-major-9th harmonic chime (C5 -> E5 -> G5 -> B5 -> D6)
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];

    notes.forEach((freq, idx) => {
      const startTime = now + idx * 0.14;
      const duration = 0.85;

      const oscPrimary = ctx.createOscillator();
      const oscHarmonic = ctx.createOscillator();
      const gain = ctx.createGain();

      oscPrimary.type = "sine";
      oscPrimary.frequency.setValueAtTime(freq, startTime);

      oscHarmonic.type = "triangle";
      oscHarmonic.frequency.setValueAtTime(freq * 2, startTime);

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.14, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.16, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      oscPrimary.connect(gain);
      oscHarmonic.connect(harmonicGain);
      harmonicGain.connect(gain);
      gain.connect(ctx.destination);

      oscPrimary.start(startTime);
      oscHarmonic.start(startTime);
      oscPrimary.stop(startTime + duration + 0.05);
      oscHarmonic.stop(startTime + duration + 0.05);
    });
  }

  function isAiCurrentlyGenerating() {
    const stopSelectors = PLATFORMS[currentPlatform]?.stopSelectors || [];
    for (const sel of stopSelectors) {
      const el = document.querySelector(sel);
      if (el && el.offsetParent !== null) {
        return true;
      }
    }
    return false;
  }

  function clearStopwatchTimers() {
    if (stopwatch.intervalId) {
      clearInterval(stopwatch.intervalId);
      stopwatch.intervalId = null;
    }
    if (stopwatch.aiWatchId) {
      clearInterval(stopwatch.aiWatchId);
      stopwatch.aiWatchId = null;
    }
  }

  function isTimedDpspConfigured() {
    return (
      currentState.enabled &&
      isPlatformMatched() &&
      currentState.mode === "DPSP" &&
      !!currentState.dpspSettings?.timerEnabled
    );
  }

  function startStopwatchCounting(resetElapsed = true) {
    clearStopwatchTimers();
    stopwatch.targetSeconds = getTimeframeConfig(currentState.dpspSettings?.timeLimitSeconds).seconds;
    if (resetElapsed) {
      stopwatch.elapsedSeconds = 0;
      stopwatch.chimePlayed = false;
    }
    stopwatch.phase = stopwatch.elapsedSeconds >= stopwatch.targetSeconds ? "overtime" : "running";
    updateFloatingHud();

    stopwatch.intervalId = setInterval(() => {
      if (stopwatch.phase !== "running" && stopwatch.phase !== "overtime") return;
      stopwatch.elapsedSeconds += 1;

      if (stopwatch.elapsedSeconds >= stopwatch.targetSeconds) {
        stopwatch.phase = "overtime";
        if (!stopwatch.chimePlayed) {
          stopwatch.chimePlayed = true;
          playPleasantRingtone();
          const tf = getTimeframeConfig(stopwatch.targetSeconds);
          showPageToast(
            `⏰ ${tf.label} Time's Up! Add "OVERTIME" at the end of your answer if you went over.`
          );
        }
      }
      updateFloatingHud();
    }, 1000);
  }

  function waitForAiQuestionThenStartStopwatch() {
    clearStopwatchTimers();
    stopwatch.targetSeconds = getTimeframeConfig(currentState.dpspSettings?.timeLimitSeconds).seconds;
    stopwatch.elapsedSeconds = 0;
    stopwatch.chimePlayed = false;
    stopwatch.phase = "waiting_ai";
    stopwatch.sawAiGenerating = false;
    stopwatch.waitStartedAt = Date.now();
    updateFloatingHud();

    stopwatch.aiWatchId = setInterval(() => {
      const generating = isAiCurrentlyGenerating();
      const waitedMs = Date.now() - stopwatch.waitStartedAt;

      if (generating) {
        stopwatch.sawAiGenerating = true;
      }

      // Start counting as soon as AI finishes generating its question (or after 3.8s fallback)
      if ((stopwatch.sawAiGenerating && !generating && waitedMs >= 900) || (!stopwatch.sawAiGenerating && waitedMs >= 3800)) {
        startStopwatchCounting(true);
      }
    }, 250);
  }

  function stopAndResetStopwatch(deactivateSession = false) {
    clearStopwatchTimers();
    if (deactivateSession) {
      stopwatch.dpspSessionActive = false;
    }
    stopwatch.phase = "idle";
    stopwatch.elapsedSeconds = 0;
    stopwatch.chimePlayed = false;
    updateFloatingHud();
  }

  chrome.storage.local.get(null, (stored) => {
    currentState = mergeWithDefaults(stored);
    if (!stored || Object.keys(stored).length === 0 || stored.schemaVersion !== currentState.schemaVersion) {
      chrome.storage.local.set(currentState);
    }
    stopwatch.targetSeconds = getTimeframeConfig(currentState.dpspSettings?.timeLimitSeconds).seconds;
    updateFloatingHud();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    const raw = { ...currentState };
    for (const [key, { newValue }] of Object.entries(changes)) {
      raw[key] = newValue;
    }
    currentState = mergeWithDefaults(raw);
    stopwatch.targetSeconds = getTimeframeConfig(currentState.dpspSettings?.timeLimitSeconds).seconds;

    if (!isTimedDpspConfigured()) {
      stopAndResetStopwatch(true);
    }
    updateFloatingHud();
  });

  function isPlatformMatched() {
    return currentState.selectedAI === currentPlatform;
  }

  function resolveRootEditor(el) {
    if (!el) return null;
    if (el.tagName === "TEXTAREA") return el;
    if (el.isContentEditable) {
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
    const active = document.activeElement;
    if (active && active.offsetParent !== null) {
      const resolved = resolveRootEditor(active);
      if (resolved) return resolved;
    }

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

    if (!alreadyHasProtocol(readEditorText(el))) {
      selectAllInElement(el);
      document.execCommand("insertText", false, fullText);
    }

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

  function normalizeCommand(text) {
    return (text || "")
      .trim()
      .toLowerCase()
      .replace(/[.!?$]+/g, "")
      .replace(/\s+/g, " ");
  }

  function isSwitchToDpspCommand(text) {
    return normalizeCommand(text) === "switch to dpsp";
  }

  function isSwitchToPspCommand(text) {
    const cleaned = normalizeCommand(text);
    return cleaned === "switch to psp" || cleaned === "switch to psps";
  }

  function isControlCommand(text) {
    return isSwitchToDpspCommand(text) || isSwitchToPspCommand(text);
  }

  function handleOutgoingDpspLifecycle(userText) {
    if (!currentState.enabled || !isPlatformMatched()) return;
    if (!userText || !userText.trim()) return;

    if (isSwitchToDpspCommand(userText)) {
      stopwatch.dpspSessionActive = true;
      if (isTimedDpspConfigured()) {
        unlockAudioContext();
        waitForAiQuestionThenStartStopwatch();
        const tf = getTimeframeConfig(currentState.dpspSettings?.timeLimitSeconds);
        showPageToast(`⏱️ DPSP Stopwatch armed (${tf.shortLabel} limit) — starts when question appears`);
      }
      return;
    }

    if (isSwitchToPspCommand(userText)) {
      stopAndResetStopwatch(true);
      return;
    }

    // If user just sent an answer while DPSP sparring is active, reset & wait for the next question
    if (stopwatch.dpspSessionActive && isTimedDpspConfigured() && !alreadyHasProtocol(userText)) {
      waitForAiQuestionThenStartStopwatch();
    }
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
    }, 3400);
  }

  function formatWrappedPayload(protocolInstruction, userInput) {
    const trimmed = (userInput || "").trim();
    return `${protocolInstruction}\n\n====================\nSTUDY INPUT (PROVIDED NOTES / UPLOADED FILE / TOPIC):\n====================\n${trimmed}`;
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

    currentState.armed = false;
    chrome.storage.local.set({ armed: false });
    updateFloatingHud();

    showPageToast(`✓ Applied ${currentState.mode} once — follow-ups will send normally`);

    requestAnimationFrame(() => {
      setTimeout(() => clickSendWhenReady(editor), 60);
    });

    return true;
  }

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
      handleOutgoingDpspLifecycle(userInput);

      if (!shouldInjectNow(userInput)) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      performInjectionAndSend(editor);
    },
    true
  );

  document.addEventListener(
    "click",
    (e) => {
      if (isInjecting) return;
      const sendBtn = getSendButton();
      if (!sendBtn || !sendBtn.contains(e.target)) return;

      const editor = getEditorElement();
      if (!editor) return;

      const userInput = readEditorText(editor);
      handleOutgoingDpspLifecycle(userInput);

      if (!shouldInjectNow(userInput)) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      performInjectionAndSend(editor);
    },
    true
  );

  function ensureHudElement() {
    let dock = document.getElementById("psp-hud-dock");
    if (dock) return dock;

    dock = document.createElement("div");
    dock.id = "psp-hud-dock";
    dock.innerHTML = `
      <!-- DPSP Live Stopwatch Pill (Shown when DPSP Timer is enabled) -->
      <div id="psp-stopwatch-hud" class="psp-sw-hidden" data-sw-state="idle">
        <span class="psp-sw-pulse"></span>
        <span class="psp-sw-label" id="psp-sw-status">TIMER</span>
        <span class="psp-sw-clock" id="psp-sw-clock">00:00 / 01:00</span>
        <button type="button" id="psp-sw-start" class="psp-sw-btn" title="Start / Restart Stopwatch">▶</button>
        <button type="button" id="psp-sw-stop" class="psp-sw-btn" title="Reset Stopwatch">■</button>
        <button type="button" id="psp-sw-bell" class="psp-sw-btn" title="Test Chime Sound">🔔</button>
      </div>

      <!-- Main Protocol Floating HUD Pill -->
      <div id="psp-floating-hud">
        <button type="button" id="psp-hud-toggle" title="Turn Extension On/Off">
          <span class="psp-hud-dot"></span>
          <span id="psp-hud-mode">PSP</span>
        </button>
        <span id="psp-hud-detail">Extension Off</span>
        <button type="button" id="psp-hud-inject" title="Insert or wrap protocol directly in chat box">Apply Now</button>
        <button type="button" id="psp-hud-action">Turn On</button>
      </div>
    `;
    document.body.appendChild(dock);

    // Stopwatch Micro-Controls
    dock.querySelector("#psp-sw-start").addEventListener("click", () => {
      unlockAudioContext();
      stopwatch.dpspSessionActive = true;
      startStopwatchCounting(true);
    });

    dock.querySelector("#psp-sw-stop").addEventListener("click", () => {
      stopAndResetStopwatch(false);
    });

    dock.querySelector("#psp-sw-bell").addEventListener("click", () => {
      unlockAudioContext();
      playPleasantRingtone();
    });

    // Main HUD Controls
    dock.querySelector("#psp-hud-toggle").addEventListener("click", () => {
      const nextEnabled = !currentState.enabled;
      currentState.enabled = nextEnabled;
      if (nextEnabled) {
        currentState.armed = true;
        currentState.selectedAI = currentPlatform;
      } else {
        stopAndResetStopwatch(true);
      }
      chrome.storage.local.set({
        enabled: nextEnabled,
        armed: currentState.armed,
        selectedAI: currentState.selectedAI
      });
      updateFloatingHud();
    });

    dock.querySelector("#psp-hud-inject").addEventListener("click", () => {
      currentState.enabled = true;
      currentState.selectedAI = currentPlatform;
      chrome.storage.local.set({ enabled: true, selectedAI: currentPlatform });
      updateFloatingHud();
      applyProtocolDirectlyToBox();
    });

    dock.querySelector("#psp-hud-action").addEventListener("click", () => {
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

    return dock;
  }

  function updateStopwatchHud(swHud) {
    if (!swHud) return;

    if (!isTimedDpspConfigured()) {
      swHud.classList.add("psp-sw-hidden");
      return;
    }

    swHud.classList.remove("psp-sw-hidden");

    const statusEl = swHud.querySelector("#psp-sw-status");
    const clockEl = swHud.querySelector("#psp-sw-clock");
    const target = getTimeframeConfig(currentState.dpspSettings?.timeLimitSeconds).seconds;
    const elapsed = stopwatch.elapsedSeconds;

    clockEl.textContent = `${formatSecondsClock(elapsed)} / ${formatSecondsClock(target)}`;

    if (stopwatch.phase === "waiting_ai") {
      swHud.dataset.swState = "waiting";
      statusEl.textContent = "QUESTION...";
    } else if (stopwatch.phase === "overtime") {
      swHud.dataset.swState = "overtime";
      statusEl.textContent = "OVERTIME";
    } else if (stopwatch.phase === "running") {
      const ratio = target > 0 ? elapsed / target : 0;
      swHud.dataset.swState = ratio >= 0.75 ? "warning" : "running";
      statusEl.textContent = "LIVE";
    } else {
      swHud.dataset.swState = "idle";
      statusEl.textContent = "STANDBY";
    }
  }

  function updateFloatingHud() {
    if (!document.body) return;
    const dock = ensureHudElement();
    const swHud = dock.querySelector("#psp-stopwatch-hud");
    const hud = dock.querySelector("#psp-floating-hud");
    const modeSpan = hud.querySelector("#psp-hud-mode");
    const detailSpan = hud.querySelector("#psp-hud-detail");
    const injectBtn = hud.querySelector("#psp-hud-inject");
    const actionBtn = hud.querySelector("#psp-hud-action");

    updateStopwatchHud(swHud);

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

    const mods = currentState.modifiers || {};
    const modTags = [];
    if (mods.humorEnabled) modTags.push(`H:${clampPercentage(mods.humorLevel, 0)}%`);
    if (mods.dramaEnabled) modTags.push(`D:${clampPercentage(mods.dramaLevel, 0)}%`);
    const modSuffix = modTags.length > 0 ? ` • ${modTags.join(" ")}` : "";

    if (currentState.mode === "PSPS") {
      const count = currentState.pspsSettings.characters.length;
      const scenes = currentState.pspsSettings.scenarios || [];
      const baseText =
        scenes.length > 0
          ? `${count} Cast • ${scenes.length} Scene${scenes.length > 1 ? "s" : ""}`
          : `${count} Cast • ${currentState.pspsSettings.language || "English"}`;
      detailSpan.textContent = `${baseText}${modSuffix}`;
    } else if (currentState.mode === "DPSP") {
      const tfTag = currentState.dpspSettings?.timerEnabled
        ? ` • ${getTimeframeConfig(currentState.dpspSettings?.timeLimitSeconds).shortLabel}`
        : "";
      detailSpan.textContent = `${currentState.dpspSettings.persona || "Aizen"}${tfTag}${modSuffix}`;
    } else {
      detailSpan.textContent = `${currentState.pspSettings.persona || "Koro-sensei"}${modSuffix || ` • ${currentState.pspSettings.language || "English"}`}`;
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
    if (document.body && !document.getElementById("psp-hud-dock")) {
      updateFloatingHud();
    }
  }, 2000);
})();