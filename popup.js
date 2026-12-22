document.addEventListener("DOMContentLoaded", () => {
  const {
    PLATFORMS,
    DEFAULT_STATE,
    DEFAULT_PSPS_CHARACTERS,
    MODIFIER_PRESETS,
    getTimeframeConfig,
    clampPercentage,
    describeHumorTier,
    describeDramaTier,
    findMatchingPreset,
    detectPlatformFromHostname,
    mergeWithDefaults,
    generateActivePrompt
  } = window.ProtocolPromptEngine;

  let state = mergeWithDefaults(DEFAULT_STATE);
  let activeTabId = null;
  let activeTabPlatform = null;

  // Header & Power Controls
  const statusDot = document.getElementById("statusDot");
  const statusText = document.getElementById("statusText");
  const headerPowerOffBtn = document.getElementById("headerPowerOffBtn");
  const offlineDeck = document.getElementById("offlineDeck");
  const igniteBtn = document.getElementById("igniteBtn");
  const onlineWorkspace = document.getElementById("onlineWorkspace");

  // AI Platform Selector
  const aiCards = document.querySelectorAll(".ai-card");
  const currentTabHint = document.getElementById("currentTabHint");

  // Protocol Mode Selector
  const segButtons = document.querySelectorAll(".seg-btn");
  const modeTag = document.getElementById("modeTag");

  // Separated Panels
  const pspPanel = document.getElementById("pspPanel");
  const pspsPanel = document.getElementById("pspsPanel");
  const dpspPanel = document.getElementById("dpspPanel");

  // PSP Inputs
  const pspPersonaInput = document.getElementById("pspPersonaInput");
  const pspPersonaNoteInput = document.getElementById("pspPersonaNoteInput");
  const pspLanguageInput = document.getElementById("pspLanguageInput");
  const pspLanguagePreset = document.getElementById("pspLanguagePreset");
  const pspClarificationToggle = document.getElementById("pspClarificationToggle");

  // PSPS Scenario Inputs
  const storyModeBadge = document.getElementById("storyModeBadge");
  const newScenarioName = document.getElementById("newScenarioName");
  const newScenarioDesc = document.getElementById("newScenarioDesc");
  const addScenarioBtn = document.getElementById("addScenarioBtn");
  const quickScenarioChips = document.querySelectorAll(".quick-scene-chip");
  const scenarioList = document.getElementById("scenarioList");

  // PSPS Cast & Options Inputs
  const pspsLanguageInput = document.getElementById("pspsLanguageInput");
  const pspsLanguagePreset = document.getElementById("pspsLanguagePreset");
  const pspsClarificationToggle = document.getElementById("pspsClarificationToggle");
  const pspsEnableDpspToggle = document.getElementById("pspsEnableDpspToggle");
  const castCount = document.getElementById("castCount");
  const newCharName = document.getElementById("newCharName");
  const newCharHint = document.getElementById("newCharHint");
  const addCharBtn = document.getElementById("addCharBtn");
  const loadDefaultCastBtn = document.getElementById("loadDefaultCastBtn");
  const clearCastBtn = document.getElementById("clearCastBtn");
  const characterList = document.getElementById("characterList");

  // DPSP Inputs
  const dpspPersonaInput = document.getElementById("dpspPersonaInput");
  const dpspPersonaNoteInput = document.getElementById("dpspPersonaNoteInput");
  const dpspLanguageInput = document.getElementById("dpspLanguageInput");
  const dpspLanguagePreset = document.getElementById("dpspLanguagePreset");
  const dpspClarificationToggle = document.getElementById("dpspClarificationToggle");

  // DPSP Time Limit Controls
  const dpspTimerModule = document.getElementById("dpspTimerModule");
  const dpspTimerBadge = document.getElementById("dpspTimerBadge");
  const dpspTimerToggle = document.getElementById("dpspTimerToggle");
  const dpspTimerDrawer = document.getElementById("dpspTimerDrawer");
  const tfButtons = document.querySelectorAll(".tf-btn");
  const dpspTimeframeDesc = document.getElementById("dpspTimeframeDesc");

  // Telemetry Humor & Drama Modifier Controls
  const modifierSummaryBadge = document.getElementById("modifierSummaryBadge");
  const presetTiles = document.querySelectorAll(".preset-tile");

  const humorModule = document.getElementById("humorModule");
  const humorToggle = document.getElementById("humorToggle");
  const humorValuePill = document.getElementById("humorValuePill");
  const humorSliderDrawer = document.getElementById("humorSliderDrawer");
  const humorSlider = document.getElementById("humorSlider");
  const humorLedStrip = document.getElementById("humorLedStrip");
  const humorTierDesc = document.getElementById("humorTierDesc");

  const dramaModule = document.getElementById("dramaModule");
  const dramaToggle = document.getElementById("dramaToggle");
  const dramaValuePill = document.getElementById("dramaValuePill");
  const dramaSliderDrawer = document.getElementById("dramaSliderDrawer");
  const dramaSlider = document.getElementById("dramaSlider");
  const dramaLedStrip = document.getElementById("dramaLedStrip");
  const dramaTierDesc = document.getElementById("dramaTierDesc");

  // Direct Injection, Arming & Footer
  const armBadge = document.getElementById("armBadge");
  const armStatusText = document.getElementById("armStatusText");
  const rearmBtn = document.getElementById("rearmBtn");
  const injectNowBtn = document.getElementById("injectNowBtn");
  const copyPromptBtn = document.getElementById("copyPromptBtn");
  const togglePreviewBtn = document.getElementById("togglePreviewBtn");
  const promptPreview = document.getElementById("promptPreview");

  const MODE_TAGS = {
    PSP: "PSP v2.3",
    PSPS: "PSPS v2.3",
    DPSP: "DPSP v2.3"
  };

  const AVATAR_GRADIENTS = [
    "linear-gradient(135deg, #ec4899, #8b5cf6)",
    "linear-gradient(135deg, #06b6d4, #3b82f6)",
    "linear-gradient(135deg, #f59e0b, #ef4444)",
    "linear-gradient(135deg, #10b981, #059669)",
    "linear-gradient(135deg, #a855f7, #6366f1)"
  ];

  function saveState(updater, rearm = false) {
    const next = typeof updater === "function" ? updater(state) : { ...state, ...updater };
    state = mergeWithDefaults({
      ...next,
      ...(rearm ? { armed: true } : {})
    });
    chrome.storage.local.set(state);
    render();
  }

  function getInitials(name) {
    const parts = (name || "?").trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function renderScenarioList() {
    const scenarios = state.pspsSettings.scenarios || [];
    if (scenarios.length === 0) {
      storyModeBadge.textContent = "Default Crossover";
    } else if (scenarios.length === 1) {
      storyModeBadge.textContent = "Single Scene";
    } else {
      storyModeBadge.textContent = `Scripted Story (${scenarios.length} Scenes)`;
    }

    scenarioList.innerHTML = "";
    if (scenarios.length === 0) {
      const empty = document.createElement("div");
      empty.className = "char-hint";
      empty.style.padding = "4px 2px";
      empty.textContent = "No custom scenes added (uses default anime-crossover space). Add 2+ scenes for Scripted Story Mode.";
      scenarioList.appendChild(empty);
      return;
    }

    scenarios.forEach((scene, index) => {
      const item = document.createElement("div");
      item.className = "char-item";

      const badge = document.createElement("div");
      badge.className = "char-avatar scene-num";
      badge.textContent = `S${index + 1}`;

      const info = document.createElement("div");
      info.className = "char-info";

      const nameEl = document.createElement("div");
      nameEl.className = "char-name";
      nameEl.textContent = scene.name;

      const descEl = document.createElement("div");
      if (scene.description && scene.description.trim()) {
        descEl.className = "char-hint";
        descEl.title = scene.description;
        descEl.textContent = scene.description;
      } else {
        descEl.className = "char-hint auto";
        descEl.textContent = "Auto-scan environment, props & situational stakes";
      }

      info.appendChild(nameEl);
      info.appendChild(descEl);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "remove-char-btn";
      removeBtn.title = "Remove scenario";
      removeBtn.textContent = "✕";
      removeBtn.addEventListener("click", () => {
        saveState(
          (prev) => ({
            ...prev,
            pspsSettings: {
              ...prev.pspsSettings,
              scenarios: prev.pspsSettings.scenarios.filter((_, i) => i !== index)
            }
          }),
          true
        );
      });

      item.appendChild(badge);
      item.appendChild(info);
      item.appendChild(removeBtn);
      scenarioList.appendChild(item);
    });
  }

  function renderCharacterList() {
    const chars = state.pspsSettings.characters || [];
    castCount.textContent = `${chars.length} character${chars.length === 1 ? "" : "s"}`;
    characterList.innerHTML = "";

    if (chars.length === 0) {
      const empty = document.createElement("div");
      empty.className = "char-hint";
      empty.style.padding = "6px 2px";
      empty.textContent = "No characters added. Add any character above or click 'Reset 9'.";
      characterList.appendChild(empty);
      return;
    }

    chars.forEach((char, index) => {
      const item = document.createElement("div");
      item.className = "char-item";

      const avatar = document.createElement("div");
      avatar.className = "char-avatar";
      avatar.style.background = AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length];
      avatar.textContent = getInitials(char.name);

      const info = document.createElement("div");
      info.className = "char-info";

      const nameEl = document.createElement("div");
      nameEl.className = "char-name";
      nameEl.textContent = char.name;

      const hintEl = document.createElement("div");
      if (char.roleHint && char.roleHint.trim()) {
        hintEl.className = "char-hint";
        hintEl.title = char.roleHint;
        hintEl.textContent = char.roleHint;
      } else {
        hintEl.className = "char-hint auto";
        hintEl.textContent = "Auto-scan canonical traits & educational role";
      }

      info.appendChild(nameEl);
      info.appendChild(hintEl);

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "remove-char-btn";
      removeBtn.title = "Remove character";
      removeBtn.textContent = "✕";
      removeBtn.addEventListener("click", () => {
        saveState(
          (prev) => ({
            ...prev,
            pspsSettings: {
              ...prev.pspsSettings,
              characters: prev.pspsSettings.characters.filter((_, i) => i !== index)
            }
          }),
          true
        );
      });

      item.appendChild(avatar);
      item.appendChild(info);
      item.appendChild(removeBtn);
      characterList.appendChild(item);
    });
  }

  function renderDpspTimer() {
    const timerOn = !!state.dpspSettings?.timerEnabled;
    const tf = getTimeframeConfig(state.dpspSettings?.timeLimitSeconds);

    dpspTimerToggle.checked = timerOn;
    dpspTimerModule.classList.toggle("active-timer", timerOn);
    dpspTimerDrawer.classList.toggle("hidden", !timerOn);
    dpspTimerBadge.textContent = timerOn ? tf.shortLabel.toUpperCase() : "OFF";

    tfButtons.forEach((btn) => {
      btn.classList.toggle("active-tf", Number(btn.dataset.seconds) === tf.seconds);
    });

    dpspTimeframeDesc.textContent = tf.scopeGuidance;
  }

  function updateLedStrip(stripEl, pct) {
    const litCount = Math.round(clampPercentage(pct, 0) / 10);
    const segments = stripEl.querySelectorAll("span");
    segments.forEach((seg, idx) => {
      seg.classList.toggle("lit", idx < litCount);
    });
  }

  function renderModifiers() {
    const mods = state.modifiers || DEFAULT_STATE.modifiers;
    const hOn = !!mods.humorEnabled;
    const hVal = clampPercentage(mods.humorLevel, 0);
    const dOn = !!mods.dramaEnabled;
    const dVal = clampPercentage(mods.dramaLevel, 0);

    const matchedPreset = findMatchingPreset(mods);
    presetTiles.forEach((tile) => {
      tile.classList.toggle("active-preset", matchedPreset?.id === tile.dataset.preset);
    });

    if (!hOn && !dOn) {
      modifierSummaryBadge.textContent = "Original Baseline";
    } else {
      const parts = [];
      if (hOn) parts.push(`Humor ${hVal}%`);
      if (dOn) parts.push(`Drama ${dVal}%`);
      modifierSummaryBadge.textContent = parts.join(" • ");
    }

    humorToggle.checked = hOn;
    humorModule.classList.toggle("active-humor", hOn);
    humorSliderDrawer.classList.toggle("hidden", !hOn);
    humorValuePill.textContent = hOn ? `${hVal}%` : "OFF";
    humorSlider.style.setProperty("--fill-pct", `${hVal}%`);
    if (document.activeElement !== humorSlider) {
      humorSlider.value = String(hVal);
    }
    updateLedStrip(humorLedStrip, hOn ? hVal : 0);
    humorTierDesc.textContent = describeHumorTier(hVal);

    dramaToggle.checked = dOn;
    dramaModule.classList.toggle("active-drama", dOn);
    dramaSliderDrawer.classList.toggle("hidden", !dOn);
    dramaValuePill.textContent = dOn ? `${dVal}%` : "OFF";
    dramaSlider.style.setProperty("--fill-pct", `${dVal}%`);
    if (document.activeElement !== dramaSlider) {
      dramaSlider.value = String(dVal);
    }
    updateLedStrip(dramaLedStrip, dOn ? dVal : 0);
    dramaTierDesc.textContent = describeDramaTier(dVal);
  }

  function render() {
    document.body.dataset.theme = state.mode;
    document.body.dataset.power = state.enabled ? "on" : "off";

    const aiLabel = PLATFORMS[state.selectedAI]?.name || "Gemini";

    if (!state.enabled) {
      statusDot.classList.add("off");
      statusText.textContent = "Extension is Off";
      headerPowerOffBtn.classList.add("hidden");
      offlineDeck.classList.remove("hidden");
      onlineWorkspace.classList.add("hidden");
      return;
    }

    statusDot.classList.remove("off");
    statusText.textContent = `Active for ${aiLabel}`;
    headerPowerOffBtn.classList.remove("hidden");
    offlineDeck.classList.add("hidden");
    onlineWorkspace.classList.remove("hidden");

    aiCards.forEach((card) => {
      card.classList.toggle("active", card.dataset.ai === state.selectedAI);
    });

    if (activeTabPlatform) {
      const tabName = PLATFORMS[activeTabPlatform].name;
      currentTabHint.textContent =
        activeTabPlatform === state.selectedAI
          ? `● Open tab: ${tabName}`
          : `Open tab: ${tabName}`;
    } else {
      currentTabHint.textContent = "Runs only on selected AI";
    }

    segButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === state.mode);
    });
    modeTag.textContent = MODE_TAGS[state.mode] || "PSP v2.3";

    pspPanel.classList.toggle("hidden", state.mode !== "PSP");
    pspsPanel.classList.toggle("hidden", state.mode !== "PSPS");
    dpspPanel.classList.toggle("hidden", state.mode !== "DPSP");

    // PSP Values
    if (document.activeElement !== pspPersonaInput) {
      pspPersonaInput.value = state.pspSettings.persona || "";
    }
    if (document.activeElement !== pspPersonaNoteInput) {
      pspPersonaNoteInput.value = state.pspSettings.personaNote || "";
    }
    if (document.activeElement !== pspLanguageInput) {
      pspLanguageInput.value = state.pspSettings.language || "";
    }
    pspClarificationToggle.checked = state.pspSettings.includeClarification !== false;

    // PSPS Values
    if (document.activeElement !== pspsLanguageInput) {
      pspsLanguageInput.value = state.pspsSettings.language || "";
    }
    pspsClarificationToggle.checked = state.pspsSettings.includeClarification !== false;
    pspsEnableDpspToggle.checked = state.pspsSettings.enableDpsp !== false;

    // DPSP Values
    if (document.activeElement !== dpspPersonaInput) {
      dpspPersonaInput.value = state.dpspSettings.persona || "";
    }
    if (document.activeElement !== dpspPersonaNoteInput) {
      dpspPersonaNoteInput.value = state.dpspSettings.personaNote || "";
    }
    if (document.activeElement !== dpspLanguageInput) {
      dpspLanguageInput.value = state.dpspSettings.language || "";
    }
    dpspClarificationToggle.checked = state.dpspSettings.includeClarification !== false;

    if (state.mode === "PSPS") {
      renderScenarioList();
      renderCharacterList();
    }

    if (state.mode === "DPSP") {
      renderDpspTimer();
    }

    renderModifiers();

    injectNowBtn.textContent = `Apply ${state.mode} to ${aiLabel} Chat Box Now`;

    if (state.armed) {
      armBadge.textContent = "Ready";
      armBadge.className = "arm-pill";
      armStatusText.textContent = `Applies once on next send in ${aiLabel}`;
    } else {
      armBadge.textContent = "Active in Chat";
      armBadge.className = "arm-pill standby";
      armStatusText.textContent = "Follow-ups send normally (token-saver)";
    }

    if (!promptPreview.classList.contains("hidden")) {
      promptPreview.textContent = generateActivePrompt(state);
    }
  }

  // Detect active tab URL & ID
  if (chrome.tabs && chrome.tabs.query) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs?.[0];
      activeTabId = tab?.id || null;
      const url = tab?.url || "";
      try {
        const hostname = new URL(url).hostname;
        activeTabPlatform = detectPlatformFromHostname(hostname);
      } catch (_) {
        activeTabPlatform = null;
      }
      render();
    });
  }

  // Load saved state
  chrome.storage.local.get(null, (stored) => {
    state = mergeWithDefaults(stored);
    if (!stored || Object.keys(stored).length === 0 || stored.schemaVersion !== state.schemaVersion) {
      chrome.storage.local.set(state);
    }
    render();
  });

  // Large Power On Button
  igniteBtn.addEventListener("click", () => {
    const autoPlatform = activeTabPlatform || state.selectedAI;
    saveState({ enabled: true, armed: true, selectedAI: autoPlatform }, true);
  });

  // Compact Top-Right Power Off Button
  headerPowerOffBtn.addEventListener("click", () => {
    saveState({ enabled: false }, false);
  });

  // Exclusive AI Platform Click
  aiCards.forEach((card) => {
    card.addEventListener("click", () => {
      saveState({ selectedAI: card.dataset.ai, enabled: true }, true);
    });
  });

  // Protocol Mode Switcher
  segButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      saveState({ mode: btn.dataset.mode }, true);
    });
  });

  // Quick Persona Chips (for PSP & DPSP independently)
  document.querySelectorAll(".chip-row[data-target]").forEach((row) => {
    const targetId = row.dataset.target;
    row.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const val = chip.dataset.val;
        if (targetId === "pspPersonaInput") {
          pspPersonaInput.value = val;
          saveState((prev) => ({ ...prev, pspSettings: { ...prev.pspSettings, persona: val } }), true);
        } else if (targetId === "dpspPersonaInput") {
          dpspPersonaInput.value = val;
          saveState((prev) => ({ ...prev, dpspSettings: { ...prev.dpspSettings, persona: val } }), true);
        }
      });
    });
  });

  // PSP Inputs
  pspPersonaInput.addEventListener("input", () => {
    saveState(
      (prev) => ({ ...prev, pspSettings: { ...prev.pspSettings, persona: pspPersonaInput.value } }),
      true
    );
  });
  pspPersonaNoteInput.addEventListener("input", () => {
    saveState(
      (prev) => ({ ...prev, pspSettings: { ...prev.pspSettings, personaNote: pspPersonaNoteInput.value } }),
      true
    );
  });
  pspLanguageInput.addEventListener("input", () => {
    saveState(
      (prev) => ({ ...prev, pspSettings: { ...prev.pspSettings, language: pspLanguageInput.value } }),
      true
    );
  });
  pspLanguagePreset.addEventListener("change", () => {
    if (!pspLanguagePreset.value) return;
    const val = pspLanguagePreset.value;
    pspLanguageInput.value = val;
    pspLanguagePreset.value = "";
    saveState((prev) => ({ ...prev, pspSettings: { ...prev.pspSettings, language: val } }), true);
  });
  pspClarificationToggle.addEventListener("change", () => {
    saveState(
      (prev) => ({
        ...prev,
        pspSettings: { ...prev.pspSettings, includeClarification: pspClarificationToggle.checked }
      }),
      true
    );
  });

  // PSPS Scenario Builder
  function handleAddScenario(customName = null, customDesc = null) {
    const name = (customName !== null ? customName : newScenarioName.value).trim();
    const description = (customDesc !== null ? customDesc : newScenarioDesc.value).trim();
    if (!name) {
      newScenarioName.focus();
      return;
    }
    if (customName === null) {
      newScenarioName.value = "";
      newScenarioDesc.value = "";
    }
    saveState(
      (prev) => ({
        ...prev,
        pspsSettings: {
          ...prev.pspsSettings,
          scenarios: [...prev.pspsSettings.scenarios, { name, description }]
        }
      }),
      true
    );
  }

  addScenarioBtn.addEventListener("click", () => handleAddScenario());
  [newScenarioName, newScenarioDesc].forEach((input) => {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleAddScenario();
      }
    });
  });

  quickScenarioChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      handleAddScenario(chip.dataset.name, "");
    });
  });

  // PSPS Language, Toggles & Cast
  pspsLanguageInput.addEventListener("input", () => {
    saveState(
      (prev) => ({ ...prev, pspsSettings: { ...prev.pspsSettings, language: pspsLanguageInput.value } }),
      true
    );
  });
  pspsLanguagePreset.addEventListener("change", () => {
    if (!pspsLanguagePreset.value) return;
    const val = pspsLanguagePreset.value;
    pspsLanguageInput.value = val;
    pspsLanguagePreset.value = "";
    saveState((prev) => ({ ...prev, pspsSettings: { ...prev.pspsSettings, language: val } }), true);
  });
  pspsClarificationToggle.addEventListener("change", () => {
    saveState(
      (prev) => ({
        ...prev,
        pspsSettings: { ...prev.pspsSettings, includeClarification: pspsClarificationToggle.checked }
      }),
      true
    );
  });
  pspsEnableDpspToggle.addEventListener("change", () => {
    saveState(
      (prev) => ({
        ...prev,
        pspsSettings: { ...prev.pspsSettings, enableDpsp: pspsEnableDpspToggle.checked }
      }),
      true
    );
  });

  function handleAddCharacter() {
    const name = newCharName.value.trim();
    const roleHint = newCharHint.value.trim();
    if (!name) {
      newCharName.focus();
      return;
    }
    newCharName.value = "";
    newCharHint.value = "";
    saveState(
      (prev) => ({
        ...prev,
        pspsSettings: {
          ...prev.pspsSettings,
          characters: [...prev.pspsSettings.characters, { name, roleHint }]
        }
      }),
      true
    );
  }

  addCharBtn.addEventListener("click", handleAddCharacter);
  [newCharName, newCharHint].forEach((input) => {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleAddCharacter();
      }
    });
  });

  loadDefaultCastBtn.addEventListener("click", () => {
    saveState(
      (prev) => ({
        ...prev,
        pspsSettings: { ...prev.pspsSettings, characters: [...DEFAULT_PSPS_CHARACTERS] }
      }),
      true
    );
  });

  clearCastBtn.addEventListener("click", () => {
    saveState(
      (prev) => ({
        ...prev,
        pspsSettings: { ...prev.pspsSettings, characters: [] }
      }),
      true
    );
  });

  // DPSP Inputs
  dpspPersonaInput.addEventListener("input", () => {
    saveState(
      (prev) => ({ ...prev, dpspSettings: { ...prev.dpspSettings, persona: dpspPersonaInput.value } }),
      true
    );
  });
  dpspPersonaNoteInput.addEventListener("input", () => {
    saveState(
      (prev) => ({ ...prev, dpspSettings: { ...prev.dpspSettings, personaNote: dpspPersonaNoteInput.value } }),
      true
    );
  });
  dpspLanguageInput.addEventListener("input", () => {
    saveState(
      (prev) => ({ ...prev, dpspSettings: { ...prev.dpspSettings, language: dpspLanguageInput.value } }),
      true
    );
  });
  dpspLanguagePreset.addEventListener("change", () => {
    if (!dpspLanguagePreset.value) return;
    const val = dpspLanguagePreset.value;
    dpspLanguageInput.value = val;
    dpspLanguagePreset.value = "";
    saveState((prev) => ({ ...prev, dpspSettings: { ...prev.dpspSettings, language: val } }), true);
  });
  dpspClarificationToggle.addEventListener("change", () => {
    saveState(
      (prev) => ({
        ...prev,
        dpspSettings: { ...prev.dpspSettings, includeClarification: dpspClarificationToggle.checked }
      }),
      true
    );
  });

  // DPSP Time Limit Toggle & Timeframe Buttons
  dpspTimerToggle.addEventListener("change", () => {
    saveState(
      (prev) => ({
        ...prev,
        dpspSettings: { ...prev.dpspSettings, timerEnabled: dpspTimerToggle.checked }
      }),
      true
    );
  });

  tfButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const secs = Number(btn.dataset.seconds) || 60;
      saveState(
        (prev) => ({
          ...prev,
          dpspSettings: {
            ...prev.dpspSettings,
            timerEnabled: true,
            timeLimitSeconds: secs
          }
        }),
        true
      );
    });
  });

  // Preset Tiles
  presetTiles.forEach((tile) => {
    tile.addEventListener("click", () => {
      const preset = MODIFIER_PRESETS.find((p) => p.id === tile.dataset.preset);
      if (!preset) return;
      saveState(
        (prev) => ({
          ...prev,
          modifiers: {
            humorEnabled: preset.humorEnabled,
            humorLevel: preset.humorLevel,
            dramaEnabled: preset.dramaEnabled,
            dramaLevel: preset.dramaLevel
          }
        }),
        true
      );
    });
  });

  // Humor Toggle & Slider
  humorToggle.addEventListener("change", () => {
    const turningOn = humorToggle.checked;
    const nextLevel = turningOn && state.modifiers.humorLevel === 0 ? 50 : state.modifiers.humorLevel;
    saveState(
      (prev) => ({
        ...prev,
        modifiers: {
          ...prev.modifiers,
          humorEnabled: turningOn,
          humorLevel: nextLevel
        }
      }),
      true
    );
  });

  humorSlider.addEventListener("input", () => {
    const val = clampPercentage(humorSlider.value, 0);
    saveState(
      (prev) => ({
        ...prev,
        modifiers: {
          ...prev.modifiers,
          humorEnabled: true,
          humorLevel: val
        }
      }),
      true
    );
  });

  // Drama Toggle & Slider
  dramaToggle.addEventListener("change", () => {
    const turningOn = dramaToggle.checked;
    const nextLevel = turningOn && state.modifiers.dramaLevel === 0 ? 50 : state.modifiers.dramaLevel;
    saveState(
      (prev) => ({
        ...prev,
        modifiers: {
          ...prev.modifiers,
          dramaEnabled: turningOn,
          dramaLevel: nextLevel
        }
      }),
      true
    );
  });

  dramaSlider.addEventListener("input", () => {
    const val = clampPercentage(dramaSlider.value, 0);
    saveState(
      (prev) => ({
        ...prev,
        modifiers: {
          ...prev.modifiers,
          dramaEnabled: true,
          dramaLevel: val
        }
      }),
      true
    );
  });

  // Quick Percentage Buttons (25%, 50%, 75%, 100%)
  document.querySelectorAll(".quick-pct-row").forEach((row) => {
    const meter = row.dataset.meter;
    row.querySelectorAll(".pct-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = clampPercentage(btn.dataset.val, 50);
        if (meter === "humor") {
          saveState(
            (prev) => ({
              ...prev,
              modifiers: { ...prev.modifiers, humorEnabled: true, humorLevel: val }
            }),
            true
          );
        } else if (meter === "drama") {
          saveState(
            (prev) => ({
              ...prev,
              modifiers: { ...prev.modifiers, dramaEnabled: true, dramaLevel: val }
            }),
            true
          );
        }
      });
    });
  });

  // Direct Injection into Open AI Chat Box Now
  injectNowBtn.addEventListener("click", () => {
    const targetAI = state.selectedAI;
    const targetName = PLATFORMS[targetAI]?.name || "AI";

    if (!activeTabId || activeTabPlatform !== targetAI) {
      const orig = injectNowBtn.textContent;
      injectNowBtn.textContent = `Open ${targetName} in your active tab first!`;
      setTimeout(() => {
        injectNowBtn.textContent = orig;
      }, 2200);
      return;
    }

    chrome.tabs.sendMessage(activeTabId, { type: "APPLY_TO_CHAT" }, (response) => {
      const orig = injectNowBtn.textContent;
      if (chrome.runtime.lastError || !response?.ok) {
        injectNowBtn.textContent = "Refresh AI tab once (F5) & retry";
      } else {
        injectNowBtn.textContent = `✓ Applied to ${targetName} Chat Box!`;
      }
      setTimeout(() => {
        injectNowBtn.textContent = orig;
      }, 2000);
    });
  });

  // Re-arm Next Message
  rearmBtn.addEventListener("click", () => {
    saveState({ enabled: true, armed: true }, true);
  });

  copyPromptBtn.addEventListener("click", async () => {
    await navigator.clipboard.writeText(generateActivePrompt(state));
    const orig = copyPromptBtn.textContent;
    copyPromptBtn.textContent = "Copied!";
    setTimeout(() => {
      copyPromptBtn.textContent = orig;
    }, 1400);
  });

  togglePreviewBtn.addEventListener("click", () => {
    promptPreview.classList.toggle("hidden");
    if (!promptPreview.classList.contains("hidden")) {
      promptPreview.textContent = generateActivePrompt(state);
      togglePreviewBtn.textContent = "Hide Prompt";
    } else {
      togglePreviewBtn.textContent = "Preview Prompt";
    }
  });
});