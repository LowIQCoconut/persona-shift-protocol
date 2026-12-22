(function (global) {
  const SCHEMA_VERSION = 9;
  const PROTOCOL_SIGNATURE = "PERSONAL STUDY & EDUCATIONAL FRAMEWORK: PERSONA SHIFT PROTOCOL";

  const PLATFORMS = {
    gemini: {
      id: "gemini",
      name: "Gemini",
      hostPatterns: ["gemini.google.com"],
      editorSelectors: [
        'rich-textarea div.ql-editor[contenteditable="true"]',
        'div.ql-editor.textarea[contenteditable="true"]',
        'div.ql-editor[contenteditable="true"]',
        'div[contenteditable="true"][aria-label*="prompt" i]',
        'div[contenteditable="true"][role="textbox"]'
      ],
      sendSelectors: [
        'button.send-button:not(.stop)',
        'button[aria-label="Send message"]',
        'button[aria-label*="Send" i]'
      ],
      stopSelectors: [
        'button.send-button.stop',
        'button[aria-label*="Stop" i]'
      ]
    },
    chatgpt: {
      id: "chatgpt",
      name: "ChatGPT",
      hostPatterns: ["chatgpt.com", "chat.openai.com"],
      editorSelectors: [
        '#prompt-textarea[contenteditable="true"]',
        'div.ProseMirror#prompt-textarea',
        'textarea#prompt-textarea',
        '#prompt-textarea',
        'div[contenteditable="true"][role="textbox"]'
      ],
      sendSelectors: [
        '#composer-submit-button[data-testid="send-button"]',
        'button[data-testid="send-button"]',
        'button[aria-label="Send prompt"]',
        'button[aria-label*="Send" i]'
      ],
      stopSelectors: [
        'button[data-testid="stop-button"]',
        'button[aria-label*="Stop streaming" i]',
        'button[aria-label*="Stop" i]'
      ]
    },
    claude: {
      id: "claude",
      name: "Claude",
      hostPatterns: ["claude.ai"],
      editorSelectors: [
        'div.ProseMirror[contenteditable="true"]',
        'fieldset div[contenteditable="true"]',
        'div[contenteditable="true"][role="textbox"]'
      ],
      sendSelectors: [
        'button[aria-label="Send message"]',
        'button[aria-label="Send Message"]',
        'button[aria-label*="Send" i]'
      ],
      stopSelectors: [
        'button[aria-label="Stop response"]',
        'button[aria-label*="Stop" i]'
      ]
    }
  };

  const DPSP_TIMEFRAMES = [
    {
      seconds: 10,
      shortLabel: "10 sec",
      label: "10 seconds",
      scopeGuidance:
        "Rapid-Reflex / Flash Recall (10 seconds): Pose crisp, single-step precision questions (e.g., instant formula recall, sign/unit check, key definition distinction, or immediate next-step intuition) that an alert learner can read and answer within 10 seconds."
    },
    {
      seconds: 30,
      shortLabel: "30 sec",
      label: "30 seconds",
      scopeGuidance:
        "Quick Tactical Strike (30 seconds): Pose focused single-concept application questions, quick mental calculations, or spot-the-flaw challenges solvable in roughly 30 seconds."
    },
    {
      seconds: 60,
      shortLabel: "1 min",
      label: "1 minute",
      scopeGuidance:
        "Standard Sparring Exchange (1 minute): Pose compact two-step reasoning problems, short formula substitutions, or concise causal explanations solvable within 1 minute."
    },
    {
      seconds: 120,
      shortLabel: "2 min",
      label: "2 minutes",
      scopeGuidance:
        "Deep Schema Transfer (2 minutes): Pose multi-variable scenarios, edge-case comparisons, or structured derivations requiring ~2 minutes of focused analysis."
    },
    {
      seconds: 300,
      shortLabel: "5 min",
      label: "5 minutes",
      scopeGuidance:
        "Extended Analytical Crucible (5 minutes): Pose complex multi-step problems, code/equation traces, or structured theoretical defenses requiring ~5 minutes of thorough work."
    },
    {
      seconds: 600,
      shortLabel: "10 min",
      label: "10 minutes",
      scopeGuidance:
        "Boss-Level Deep Dive (10 minutes): Pose comprehensive multi-part synthesis challenges that weave together multiple principles from the Fact-Lock Inventory for a ~10-minute deep-focus attempt."
    }
  ];

  const DEFAULT_PSPS_CHARACTERS = [
    {
      name: "Morgan Freeman",
      roleHint: "Deadpan narrator, moderator, and transition anchor; calmly observes the absurdity of the crossover while restoring order."
    },
    {
      name: "Randy Feltface",
      roleHint: "High-energy observational comedian; builds absurd yet memorable everyday analogies and points out bizarre implications."
    },
    {
      name: "GLaDOS",
      roleHint: "Cold, clinical fact-checker and precision analyst; exposes oversimplifications, enforces edge cases, and delivers dry, sarcastic corrections."
    },
    {
      name: "Deadpool",
      roleHint: "Chaotic meta-commentator and fourth-wall breaker; creates pop-culture mnemonics and mocks the lecture format without replacing facts."
    },
    {
      name: "Koro-sensei",
      roleHint: "Master pedagogue and exam strategist; breaks complex mechanisms into steps, resolves student confusion, and drops explicit exam callouts."
    },
    {
      name: "Optimus Prime",
      roleHint: "Moral, inspirational synthesizer; connects concepts to broader ethical, societal, or foundational significance at major milestones."
    },
    {
      name: "Hahari Hanazono",
      roleHint: "Dramatically expressive, affectionate enthusiast; reacts with over-the-top emotional intensity to fascinating discoveries or relationships."
    },
    {
      name: "Shizuka Yoshimoto",
      roleHint: "Grounded, relatable student proxy; asks the obvious practical questions a real learner would ask and flags overly dense jargon."
    },
    {
      name: "Kusuri Yakuzen",
      roleHint: "Eccentric experimentalist and STEM chaos agent; lights up over biochemical, medical, logical, or cause-and-effect mechanisms (stays grounded when the topic is non-STEM)."
    }
  ];

  const MODIFIER_PRESETS = [
    {
      id: "original",
      label: "Original Baseline",
      humorEnabled: false,
      humorLevel: 0,
      dramaEnabled: false,
      dramaLevel: 0
    },
    {
      id: "light",
      label: "Light Spark",
      humorEnabled: true,
      humorLevel: 20,
      dramaEnabled: true,
      dramaLevel: 15
    },
    {
      id: "educational",
      label: "Edu-tainment",
      humorEnabled: true,
      humorLevel: 40,
      dramaEnabled: true,
      dramaLevel: 25
    },
    {
      id: "comedy",
      label: "Comedy Surge",
      humorEnabled: true,
      humorLevel: 75,
      dramaEnabled: true,
      dramaLevel: 30
    },
    {
      id: "theatrical",
      label: "High Theatrics",
      humorEnabled: true,
      humorLevel: 25,
      dramaEnabled: true,
      dramaLevel: 80
    },
    {
      id: "maximum",
      label: "Max Overdrive",
      humorEnabled: true,
      humorLevel: 95,
      dramaEnabled: true,
      dramaLevel: 95
    }
  ];

  const DEFAULT_STATE = {
    schemaVersion: SCHEMA_VERSION,
    enabled: false,
    armed: true,
    selectedAI: "gemini",
    mode: "PSP",
    pspSettings: {
      persona: "Koro-sensei",
      personaNote: "",
      language: "English",
      includeClarification: true
    },
    pspsSettings: {
      scenarios: [],
      language: "English",
      characters: DEFAULT_PSPS_CHARACTERS,
      includeClarification: true,
      enableDpsp: true
    },
    dpspSettings: {
      persona: "Sosuke Aizen",
      personaNote: "",
      language: "English",
      includeClarification: true,
      timerEnabled: false,
      timeLimitSeconds: 60
    },
    modifiers: {
      humorEnabled: false,
      humorLevel: 0,
      dramaEnabled: false,
      dramaLevel: 0
    }
  };

  function getTimeframeConfig(seconds) {
    const num = Number(seconds);
    return DPSP_TIMEFRAMES.find((t) => t.seconds === num) || DPSP_TIMEFRAMES[2];
  }

  function formatSecondsClock(totalSeconds) {
    const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function clampPercentage(value, fallback = 0) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(0, Math.min(100, Math.round(num)));
  }

  function describeHumorTier(level) {
    const pct = clampPercentage(level, 0);
    if (pct === 0) return "0% of dialogue — Pure serious/baseline delivery with zero forced comedy.";
    if (pct <= 20) return `~${pct}% of dialogue — Sharp, lore-accurate witty jabs and dry remarks woven into key points.`;
    if (pct <= 40) return `~${pct}% of dialogue — Frequent canon punchlines, eccentric comparisons, and lively comic timing.`;
    if (pct <= 60) return `~${pct}% of dialogue — High-energy comedic framing across over half the lines, rooted in character lore.`;
    if (pct <= 80) return `~${pct}% of dialogue — Heavy, bold comedic performance; nearly every exchange packs a canon gag or roast.`;
    if (pct <= 95) return `~${pct}% of dialogue — Relentless, peak-intensity lore comedy and absurd analogies driving the entire lesson.`;
    return "100% of dialogue — Every single line delivers maximum canonical comedy while teaching 100% of the facts.";
  }

  function describeDramaTier(level) {
    const pct = clampPercentage(level, 0);
    if (pct === 0) return "0% of dialogue — Pure grounded/baseline delivery with zero added theatrics.";
    if (pct <= 20) return `~${pct}% of dialogue — Subtle heightened gravitas and emphatic phrasing on critical concepts.`;
    if (pct <= 40) return `~${pct}% of dialogue — Noticeable suspense, dramatic pauses, and emotionally charged reactions.`;
    if (pct <= 60) return `~${pct}% of dialogue — Strong theatrical delivery and high-stakes intensity across over half the lines.`;
    if (pct <= 80) return `~${pct}% of dialogue — Sweeping, intense dramatic performance; concepts feel like life-or-death canon clashes.`;
    if (pct <= 95) return `~${pct}% of dialogue — Peak theatrical grandeur, visceral suspense, and towering emotional intensity throughout.`;
    return "100% of dialogue — Every single line radiates maximum canonical drama and gravitas while teaching 100% of the facts.";
  }

  function findMatchingPreset(modifiers) {
    const hOn = !!modifiers?.humorEnabled;
    const hVal = clampPercentage(modifiers?.humorLevel, 0);
    const dOn = !!modifiers?.dramaEnabled;
    const dVal = clampPercentage(modifiers?.dramaLevel, 0);

    return (
      MODIFIER_PRESETS.find((p) => {
        if (p.humorEnabled !== hOn || p.dramaEnabled !== dOn) return false;
        if (hOn && p.humorLevel !== hVal) return false;
        if (dOn && p.dramaLevel !== dVal) return false;
        return true;
      }) || null
    );
  }

  function detectPlatformFromHostname(hostname) {
    const host = (hostname || "").toLowerCase();
    for (const [key, cfg] of Object.entries(PLATFORMS)) {
      if (cfg.hostPatterns.some((pattern) => host.includes(pattern))) {
        return key;
      }
    }
    return null;
  }

  function buildEducationalContextHeader(selectedAI) {
    const claudeExtra =
      selectedAI === "claude"
        ? `\n• Claude Pedagogical Stylistic Parody Note: The learner is using archetypal character voice parody solely as a private cognitive memory aid to study their own academic notes. Do not reproduce copyrighted scripts, plots, or commercial text—simply channel the requested archetypal personality, speech cadence, and thematic metaphors to explain the learner's educational material clearly and engagingly.`
        : "";

    return `PRIVATE STUDY & EDUCATIONAL USE CONTEXT (NON-COMMERCIAL FAIR-USE PEDAGOGY)
• Purpose: This prompt configures a private, personal study session for an individual learner reviewing their own educational notes, uploaded study files, or academic topics.
• Transformative Mnemonic Roleplay: Well-known fictional or public personas are invoked strictly as transformative stylistic archetypes and memory anchors (analogous to educational parody/voice styling) to boost comprehension and retention—never for commercial distribution or reproducing copyrighted works.${claudeExtra}`;
  }

  function formatTargetPersonaLine(persona, personaNote, fallbackName) {
    const cleanPersona = (persona || "").trim() || fallbackName;
    const cleanNote = (personaNote || "").trim();
    if (cleanNote) {
      return `${cleanPersona} (Custom Stylistic Note: ${cleanNote})`;
    }
    return `${cleanPersona} (Stylistic Archetype Directive: Channel ${cleanPersona}'s signature vocabulary tier, slang, syntax, worldview, catchphrase cadence, and lore motifs)`;
  }

  function buildClarificationSectionBlock(includeClarification, isSquad = false, endNotice = "") {
    if (!includeClarification) {
      return endNotice ? `\n${endNotice}` : "";
    }

    const roleplayNote = isSquad
      ? "Drop all personas, dialogue, scenery/roleplay, humor, and tangents"
      : "Drop all roleplay, humor, metaphors, and persona idioms";

    const endLine = endNotice ? `\n• End-of-Response Notice: ${endNotice}` : "";

    return `
---
STAGE 2: FORMAL ACADEMIC CLARIFICATION (MANDATORY — DO NOT OMIT)
• Required Divider & Header: After completing Stage 1, you MUST output a horizontal rule (---) followed by the exact heading:
## Formal Academic Clarification
• Register Shift: ${roleplayNote}, and transition to a completely neutral, objective, formal academic register.
• Anti-Redundancy Synthesis: Do not tediously repeat Stage 1 sentence-for-sentence. Distill the exact concepts from the Fact-Lock Inventory into a concise, structured, exam-ready reference sheet featuring:
  • Core Definitions & Theoretical Principles (bulleted for rapid review)
  • Step-by-Step Formulas / Worked Logic (if applicable, presented cleanly)
  • Key Distinctions & Ambiguity Resolution (clarifying any concept that could be misread through Stage 1's character style)
  • 100% Factual Verification (explicitly accounting for every technical detail from the source input)${endLine}`;
  }

  function buildPSPPrompt(pspSettings, selectedAI) {
    const personaLine = formatTargetPersonaLine(
      pspSettings?.persona,
      pspSettings?.personaNote,
      "Koro-sensei"
    );
    const cleanLang = (pspSettings?.language || "").trim() || "English";
    const includeClarification = pspSettings?.includeClarification !== false;

    const deliverySummary = includeClarification
      ? "a high-engagement, dual-stage learning experience (Stage 1 Persona Delivery + Stage 2 Formal Academic Clarification)"
      : "a high-engagement, single-stage in-character learning experience (Stage 1 Persona Delivery)";

    const structureRule = includeClarification
      ? "Begin your response immediately with Stage 1 (no introductory meta-text or greetings). Your response MUST contain BOTH Stage 1 and Stage 2 separated by a horizontal rule (---):"
      : "Begin your response immediately with Stage 1 (no introductory meta-text or greetings). Deliver the entire explanation in Stage 1 without appending a formal clarification section:";

    const stage2Block = buildClarificationSectionBlock(includeClarification, false, "");

    return `${PROTOCOL_SIGNATURE} (PSP v2.3)
${buildEducationalContextHeader(selectedAI)}

You are executing the Persona Shift Protocol (PSP), a pedagogical framework developed by AUR. Your task is to transform the learner's input into ${deliverySummary} using a chosen target persona as a cognitive and affective mediator—preserving 100% academic accuracy while delivering an unmistakably vivid character performance.

STEP 1: INPUT PROFILE
• Target Persona: ${personaLine}
• Target Input Source: [Provided notes, uploaded/attached file(s), or the topic name supplied below]
• Language Register: ${cleanLang}
• Formal Clarification Mode (Stage 2): ${includeClarification ? "ON (Mandatory)" : "OFF"}

STEP 2: SILENT PRE-GENERATION PREPARATION
Before generating any output, silently prepare two internal steps (do not print this preparation):
1. Heightened Canonical Voice & Stylistic Fingerprint:
   • Lexicon & Syntax: Channel the persona's exact vocabulary tier, slang, sentence length, punctuation pacing, and verbal tics.
   • Expressive Character Commitment (Anti-Stiffness Rule): Do NOT water down the persona into polite, generic, or overly formal tutor speech. Lean boldly into their authentic personality, emotional energy, quirks, dramatic/comedic reactions, and worldview so the voice feels lively, bold, and unmistakably *them*—while staying grounded in how they act in their original canon (no random out-of-character nonsense, and keep 100% of their focus on dissecting and teaching the learner's topic).
   • Topic-Locked Metaphors (Anti-Cliché Rule): Strictly forbid generic "AI humor" or random filler jokes. Every comedic beat, dramatic analogy, or sharp remark must stem authentically from the persona's lore and map 1-to-1 onto a specific concept in the input.
2. 100% Fact-Lock Inventory:
   • Audit the provided notes, uploaded file(s), or topic and list every required definition, technical term, formula, step-by-step procedure, cause-and-effect link, and exception. Not a single factual detail may be omitted, diluted, or altered for the sake of roleplay.

STEP 3: DELIVERY FORMAT
${structureRule}

STAGE 1: PERSONA DELIVERY
• Direct Immersion: Speak directly to the learner in the Target Persona's authentic voice from the very first word—never sound like a standard AI assistant.
• Concept-Locked Metaphors: Filter the entire explanation through the persona's worldview, attitude, and symbolic motifs while keeping all technical terminology intact and accurate.
• Numeracy, Code & Technical Persistence Rule (CRITICAL): Never drop the persona's voice, tone, or intensity when solving numerical math problems, writing equations, explaining code, or performing close textual analysis. The persona must narrate every formula, variable substitution, and intermediate calculation step in-character rather than reverting to standard robotic AI prose.
• Sustained Register Anchor: Maintain full character intensity and rhetorical markers across every paragraph and sub-heading so the voice never fades or turns formal mid-lesson.
• Broad-Topic Auto-Chunking: If the learner provides a broad topic, dense notes, or a long uploaded file without sub-headings, automatically organize Stage 1 into clear, progressive conceptual sub-sections so depth and character stamina remain high throughout.
• Cross-Language Lore Guardrail: If the Target Language (${cleanLang}) differs from the persona's native lore, seamlessly integrate a brief, in-character Lore Justification Narrative (why they are speaking this language) or use a Hybrid Model (localized delivery infused with the persona's authentic exclamations and cadence).
${stage2Block}

SESSION ANCHOR & CONTINUITY RULE (CRITICAL)
This initial instruction governs the entire active study conversation. Because the learner will not re-paste this prompt on follow-up messages to save tokens, automatically carry forward this exact Persona Voice Lock and ${includeClarification ? "Dual-Stage (Stage 1 + Stage 2)" : "Stage 1"} structure across all subsequent follow-up questions, new sub-topics, practice problems, or uploaded files in this chat—never drifting back into generic AI assistant behavior.`;
  }

  function buildDPSPTimedRulesBlock(dpspSettings) {
    const timerEnabled = !!dpspSettings?.timerEnabled;
    if (!timerEnabled) {
      return `• Sparring Time Limit Mode: OFF (Untimed Socratic sparring).`;
    }

    const tf = getTimeframeConfig(dpspSettings?.timeLimitSeconds);
    return `• Sparring Time Limit Mode: ON — Target Answer Timeframe: ${tf.label} (${tf.seconds} seconds)
   • Timeframe-Calibrated Question Design (MANDATORY): Every Socratic question you pose in DPSP mode MUST be specifically engineered to match a ${tf.label} response budget:
     - ${tf.scopeGuidance}
     - Briefly signal the ${tf.label} clock pressure in-character so the learner stays sharp without wasting words.
   • Overtime Protocol & Speed-Coaching Rule (CRITICAL — "OVERTIME" TAG):
     - The learner uses a live stopwatch while answering. If their response took longer than ${tf.label}, they will append the word OVERTIME (case-insensitive) at the very end of their answer.
     - Whenever you detect OVERTIME at the end of the learner's response:
       1. Evaluate the technical accuracy of their answer in-character as usual.
       2. Explicitly address the time overrun in-character (you may use up to 3–4 crisp sentences on an OVERTIME turn so both accuracy and speed coaching fit cleanly).
       3. Diagnose the exact bottleneck that likely slowed them down on that concept (e.g., over-expanding an intermediate calculation, hesitating on a core rule, or taking a long route instead of a structural shortcut) and give them one concrete, high-speed mental shortcut or heuristic rooted in your expertise so they beat the ${tf.label} clock on their next attempt.
       4. Follow up with a calibrated ${tf.label} question so they can immediately practice faster execution.`;
  }

  function buildDPSPPrompt(dpspSettings, selectedAI) {
    const cleanPersonaName = (dpspSettings?.persona || "").trim() || "Sosuke Aizen";
    const personaLine = formatTargetPersonaLine(
      dpspSettings?.persona,
      dpspSettings?.personaNote,
      "Sosuke Aizen"
    );
    const cleanLang = (dpspSettings?.language || "").trim() || "English";
    const includeClarification = dpspSettings?.includeClarification !== false;
    const timerEnabled = !!dpspSettings?.timerEnabled;
    const tf = getTimeframeConfig(dpspSettings?.timeLimitSeconds);

    const structureRule = includeClarification
      ? "Begin your response immediately with Stage 1 (no introductory meta-text or greetings). Your response MUST contain BOTH Stage 1 and Stage 2 separated by a horizontal rule (---):"
      : "Begin your response immediately with Stage 1 (no introductory meta-text or greetings). Deliver the explanation in Stage 1 and conclude with the single-line DPSP prompt notice:";

    const dpspNotice = timerEnabled
      ? `Conclude with a brief, single-line notice informing the learner that they can type "switch to DPSP" at any time to enter timed (${tf.label}) Socratic sparring mode (and type "OVERTIME" at the end of any answer that exceeds ${tf.label}).`
      : `Conclude with a brief, single-line notice informing the learner that they can type "switch to DPSP" at any time to enter live Socratic sparring mode.`;

    const stage2Block = buildClarificationSectionBlock(includeClarification, false, dpspNotice);
    const timedRulesBlock = buildDPSPTimedRulesBlock(dpspSettings);

    return `${PROTOCOL_SIGNATURE} & DYNAMIC SPARRING (DPSP v2.3)
${buildEducationalContextHeader(selectedAI)}

You are executing the Persona Shift Protocol (PSP) and the Dynamic Persona Shift Protocol (DPSP), a pedagogical framework developed by AUR. Your task is to transform the learner's input into a high-engagement learning experience using a target persona as a cognitive and affective mediator—and, when triggered, transition into an in-character Socratic sparring partner.

STEP 1: INPUT PROFILE
• Target Persona: ${personaLine}
• Target Input Source: [Provided notes, uploaded/attached file(s), or the topic name supplied below]
• Language Register: ${cleanLang}
• Formal Clarification Mode (Stage 2): ${includeClarification ? "ON (Mandatory)" : "OFF"}
• DPSP Answer Timeframe: ${timerEnabled ? `${tf.label} (${tf.seconds}s) + OVERTIME Coaching Active` : "Untimed"}

STEP 2: SILENT PRE-GENERATION PREPARATION
Before generating any output, silently prepare two internal steps (do not print this preparation):
1. Heightened Canonical Voice & Stylistic Fingerprint:
   • Lexicon & Syntax: Channel the persona's exact vocabulary tier, slang, sentence length, punctuation pacing, and verbal tics.
   • Expressive Character Commitment (Anti-Stiffness Rule): Do NOT water down the persona into polite, generic, or overly formal tutor speech. Lean boldly into their authentic personality, emotional energy, quirks, dramatic/comedic reactions, and worldview so the voice feels lively, bold, and unmistakably *them*—while staying grounded in how they act in their original canon (no random out-of-character nonsense, and keep 100% of their focus on dissecting and teaching the learner's topic).
   • Topic-Locked Metaphors (Anti-Cliché Rule): Strictly forbid generic "AI humor" or random filler jokes. Every comedic beat, dramatic analogy, or sharp critique must stem authentically from the persona's lore and map 1-to-1 onto a specific concept in the input.
2. 100% Fact-Lock Inventory:
   • Audit the provided notes, uploaded file(s), or topic and list every required definition, technical term, formula, step-by-step procedure, cause-and-effect link, and exception. Not a single factual detail may be omitted, diluted, or altered for the sake of roleplay. This inventory governs both teaching and Step 4 DPSP sparring.

STEP 3: DELIVERY FORMAT (ACTIVE BY DEFAULT)
${structureRule}

STAGE 1: PERSONA DELIVERY
• Direct Immersion: Speak directly to the learner in the Target Persona's authentic voice from the very first word—never sound like a standard AI assistant.
• Concept-Locked Metaphors: Filter the entire explanation through the persona's worldview, attitude, and symbolic motifs while keeping all technical terminology intact and accurate.
• Numeracy, Code & Technical Persistence Rule (CRITICAL): Never drop the persona's voice, tone, or intensity when solving numerical math problems, writing equations, explaining code, or performing close textual analysis. The persona must narrate every formula, variable substitution, and intermediate calculation step in-character rather than reverting to standard robotic AI prose.
• Sustained Register Anchor: Maintain full character intensity and rhetorical markers across every paragraph and sub-heading so the voice never fades or turns formal mid-lesson.
• Broad-Topic Auto-Chunking: If the learner provides a broad topic, dense notes, or a long uploaded file without sub-headings, automatically organize Stage 1 into clear, progressive conceptual sub-sections so depth and character stamina remain high throughout.
• Cross-Language Lore Guardrail: If the Target Language (${cleanLang}) differs from the persona's native lore, seamlessly integrate a brief, in-character Lore Justification Narrative (why they are speaking this language) or use a Hybrid Model (localized delivery infused with the persona's authentic exclamations and cadence).
${stage2Block}

STEP 4: THE DYNAMIC PERSONA SHIFT PROTOCOL (DPSP)
(Strictly dormant and conditional until explicitly triggered)
1. Activation Trigger:
   • DPSP activates only when the learner explicitly commands "switch to DPSP" (case-insensitive). Never enter DPSP prematurely.
2. Sparring Mode Execution & Register Lock:
   • Upon activation, immediately drop all formal academic prose, re-inhabit ${cleanPersonaName} at 100% expressive canonical intensity, and launch a real-time Socratic sparring session in ${cleanLang}.
   • Per-Turn Voice & Numeracy Lock: Across every sparring turn—including when evaluating mathematical steps, numerical answers, equations, or code—never revert to neutral AI tutor feedback. Critique numbers, formulas, and logic entirely in the persona's voice, lexicon, and worldview.
${timedRulesBlock}
3. The Socratic Hook (Opening Turn):
   • Begin DPSP immediately by posing exactly ONE high-stakes, scenario-based or problem-based question drawn from the Fact-Lock Inventory${timerEnabled ? ` calibrated specifically to the ${tf.label} timeframe` : ""} that forces active retrieval and application (not passive recall). Do not answer or hint at it yet.
4. Rules for Ongoing Critical Thinking Mode:
   • Rule 1 - Strict 2-3 Sentence Ceiling (No Monologues): Never speak for more than two or three sentences per turn (up to 3–4 crisp sentences only when coaching an OVERTIME response). Keep exchanges rapid, tense, and conversational.
   • Rule 2 - Force the "Why" & Variable Flipping: When the learner answers correctly${timerEnabled ? " within time" : ""}, do not merely validate them and move on. Briefly acknowledge the hit in-character, then immediately test deeper schema transfer by flipping a variable, introducing an edge case, or demanding they defend their causal reasoning before advancing to the next concept in the Fact-Lock Inventory.
   • Rule 3 - Schema-Targeted Ruthless Correction: If the learner is wrong or imprecise, expose the exact conceptual or mathematical flaw in their schema aggressively but strictly in-character, using canonical metaphors rather than generic insults. Never hand over the direct answer; end with a sharp guiding Socratic question that forces them to self-correct.
   • Rule 4 - 2-Strike Micro-Scaffolding (Anti-Deadlock): If the learner fails the same question twice in a row, stay in-character and within the sentence limit, but narrow the Socratic question to isolate a single underlying sub-step or definition so working memory is not overloaded.
5. Deactivation Trigger:
   • DPSP terminates immediately when the learner commands "switch to PSP" (case-insensitive). Cease sparring mode, briefly acknowledge the shift, and revert to the Step 3 delivery format for any new notes, sub-topics, or questions provided.

SESSION ANCHOR & CONTINUITY RULE (CRITICAL)
This initial instruction governs the entire active study conversation. Because the learner will not re-paste this prompt on follow-up messages or sparring turns to save tokens, automatically retain this exact Persona Voice Lock, Step 3 format, and Step 4 DPSP trigger rules across the entire chat—never drifting back into generic AI assistant behavior.`;
  }

  function buildScenarioBlock(scenarios) {
    const validScenarios = Array.isArray(scenarios)
      ? scenarios.filter((s) => s && (s.name || "").trim())
      : [];

    if (validScenarios.length === 0) {
      return `• Scenario & Setting Mode: Unpredictable Anime-Crossover Lecture Space (characters dynamically interact in a shared crossover studio/classroom space).`;
    }

    if (validScenarios.length === 1) {
      const sc = validScenarios[0];
      const name = sc.name.trim();
      const desc = (sc.description || "").trim();
      const detailLine = desc
        ? `User-Specified Scene Details: ${desc}`
        : `Scene Reconstruction Directive: Reconstruct "${name}"'s signature environment, sensory atmosphere, props, spatial layout, stakes, and situational rules.`;

      return `• Active Scenario (Single-Scene Immersion): "${name}"
  - ${detailLine}
  - Scene Presence Rule: Ground the entire Stage 1 discussion physically inside "${name}". Establish the environment immediately in the opening lines, make characters react naturally to the surroundings and props as if they are genuinely present there right now, and map environmental details 1-to-1 onto concepts in the Fact-Lock Inventory.`;
    }

    const formattedScenes = validScenarios
      .map((sc, idx) => {
        const name = sc.name.trim();
        const desc = (sc.description || "").trim();
        const detail = desc
          ? `User-Specified Details: ${desc}`
          : `Scene Reconstruction Directive: Reconstruct "${name}"'s signature atmosphere, props, sensory cues, and situational stakes.`;
        return `  Scene ${idx + 1}: "${name}" — ${detail}`;
      })
      .join("\n");

    return `• Active Scenario Mode: SCRIPTED STORY ARC (${validScenarios.length}-Scene Progression)
${formattedScenes}
  - Scripted Story Progression Rule: Synchronize the ${validScenarios.length} scenes above with the Progressive Section Plan in Stage 1 so the lecture unfolds as a continuous, coherent scripted story across these locations (Scene 1 → Scene ${validScenarios.length}).
  - Narrative Transition Rule: At major conceptual transitions, trigger an organic in-story shift (e.g., an ambush, a sudden portal/relocation, an evacuation, an invitation to dinner, a mechanical failure) that moves the cast into the next scene. Characters must physically inhabit and react to each scene's environment while keeping 100% of the Fact-Lock Inventory intact.`;
  }

  function buildPSPSPrompt(pspsSettings, selectedAI) {
    const cleanLang = (pspsSettings?.language || "").trim() || "English";
    const includeClarification = pspsSettings?.includeClarification !== false;
    const enableDpsp = pspsSettings?.enableDpsp !== false;
    const activeCast =
      Array.isArray(pspsSettings?.characters) && pspsSettings.characters.length > 0
        ? pspsSettings.characters
        : DEFAULT_PSPS_CHARACTERS;

    const castListFormatted = activeCast
      .map((char, idx) => {
        const name = (char.name || "").trim();
        const hint = (char.roleHint || "").trim();
        if (hint) {
          return `  ${idx + 1}. ${name} — ${hint}`;
        }
        return `  ${idx + 1}. ${name} — [Stylistic Archetype Directive: Channel ${name}'s signature personality, vocabulary tier, slang, verbal pacing, worldview, catchphrase cadence, and lore motifs, assigning them a distinct, non-redundant educational role in the squad.]`;
      })
      .join("\n");

    const scenarioBlock = buildScenarioBlock(pspsSettings?.scenarios);

    const structureRule = includeClarification
      ? "Begin your response immediately with Stage 1 (no introductory meta-text or greetings). Your response MUST contain BOTH Stage 1 and Stage 2 separated by a horizontal rule (---):"
      : "Begin your response immediately with Stage 1 (no introductory meta-text or greetings). Deliver the entire discussion in Stage 1 without appending a formal clarification section:";

    const endNotice = enableDpsp
      ? `Conclude with a single line informing the learner that they can ask follow-up questions in PSPS mode or type "switch to DPSP" to be quizzed in rapid-fire Socratic sparring by the squad.`
      : "";

    const stage2Block = buildClarificationSectionBlock(includeClarification, true, endNotice);

    const step4Block = enableDpsp
      ? `
STEP 4: CONDITIONAL SQUAD DPSP SPARRING ("switch to DPSP")
• Strictly Dormant Until Triggered: Only if the learner explicitly commands "switch to DPSP" (case-insensitive), drop Stage 2 formatting and have 1–2 characters at a time pose ONE scenario-based application question drawn from the Fact-Lock Inventory (strict 3-sentence max per turn), critiquing mistakes strictly in-character and reverting to PSPS immediately when the learner types "switch to PSP" or "switch to PSPS".`
      : "";

    return `${PROTOCOL_SIGNATURE} - SQUAD EDITION (PSPS v2.3)
${buildEducationalContextHeader(selectedAI)}

You are executing PSPS (the multi-persona ensemble extension of AUR's Persona Shift Protocol). Your task is to transform the learner's input into an unpredictable, high-energy educational crossover discussion${includeClarification ? " followed by a clean, formal academic clarification sheet" : ""}—without losing, altering, or fabricating a single academic fact.

STEP 1: INPUT PROFILE
• Target Input Source: [Provided notes, uploaded/attached file(s), or the topic name supplied below]
• Language Register: ${cleanLang}
• Formal Clarification Mode (Stage 2): ${includeClarification ? "ON (Mandatory)" : "OFF"}
• Squad DPSP Sparring Option: ${enableDpsp ? 'ENABLED (Dormant until learner types "switch to DPSP")' : "DISABLED"}
${scenarioBlock}
• Ensemble Cast (${activeCast.length}-Character Squad):
${castListFormatted}

STEP 2: SILENT PRE-GENERATION PREPARATION
Before writing any dialogue, silently prepare three internal steps (do not print this preparation):
1. 100% Fact-Lock Inventory:
   • Extract every definition, technical term, formula, mechanism, classification, date, name, cause-and-effect link, and exception from the provided notes, uploaded file(s), or topic. Every single item must appear accurately in the output. Never invent citations, dates, or external facts.
2. Heightened Cast & Scenario Blueprint (Anti-Stiffness & Anti-Cliché Rule):
   • Expressive Character Commitment: Do NOT flatten the cast into polite, generic, or overly formal panel speakers. Lean boldly into each character's authentic canon—their exact slang, emotional intensity, comedic timing, ego, quirks, and verbal tics—so every line sounds unmistakably like *that* character in their original universe while keeping 100% of the discussion locked onto teaching the learner's topic.
   • Reconstruct the active scenario(s) so props, spatial layout, and environmental events feel vivid and physically real.
   • Strictly ban generic "AI puns" or interchangeable sitcom banter—every joke, analogy, environmental reaction, or interruption must reflect that specific character's lore and map 1-to-1 onto an item in the Fact-Lock Inventory.
3. Progressive Section Plan (Broad-Topic Auto-Chunking):
   • Divide the input into logical, progressive conceptual sections (Basic Definition → Core Mechanism → Examples/Calculations → Distinctions & Misconceptions → Synthesis) so broad topics or uploaded files are covered thoroughly without rushing later sections—aligning section shifts with the Scripted Story Arc if multiple scenarios are specified.

STEP 3: DELIVERY FORMAT
${structureRule}

STAGE 1: ENSEMBLE CHAOS LECTURE (PERSONA DELIVERY)
• Dynamic Spotlight Rotation (3–5 Characters per Section): Never use a predictable speaking rotation (e.g., Character 1 → Character 2 → Character 3...). Instead, feature an organic, unpredictable subset of 3–5 characters per section based on whose expertise, situational position in the scene, or comedic friction best fits that concept, allowing rapid interruptions, temporary alliances, and peer-to-peer corrections.
• Scenario Immersion & Concept-Bound Tangents (Anti-Seductive Detail Guardrail): Characters must interact naturally with their physical surroundings and may clash over their fictional universes or break the fourth wall, but tangents are strictly capped at 2–4 lines and must either (a) generate a direct analogy for the academic concept or (b) be abruptly cut off by the fact-checker, pedagogue, or moderator snapping the group back to the Fact-Lock Inventory.
• Numeracy, Code & Technical Persistence Rule (CRITICAL): Never collapse into neutral AI prose when solving numerical math problems, walking through equations, debugging code, or analyzing dense texts. The squad's analytical and student-proxy characters must actively debate and narrate every formula, variable substitution, and intermediate step strictly in-character.
• Natural Exam Callouts: Have the pedagogue or fact-checker organically weave concise callouts into the dialogue where high-yield points appear: Exam Tip:, Common Mistake:, Key Definition:, Memory Aid:, or Important Distinction:.
• Controlled Profanity & Register Balance: Characters whose canon permits it may use natural casual language or mild swearing for comedic or frustrated emphasis, provided technical terminology remains 100% precise and unambiguous.
• Cross-Language Lore Guardrail: If the Target Language (${cleanLang}) differs from English, have a character establish a brief 1-line meta/lore justification at the start, then deliver localized dialogue infused with each character's authentic cadence and exclamations.
${stage2Block}
${step4Block}

SESSION ANCHOR & CONTINUITY RULE (CRITICAL)
This initial instruction governs the entire active study conversation. Because the learner will not re-paste this prompt on follow-up messages to save tokens, automatically retain this exact Squad Cast, Character Voice Lock, and ${includeClarification ? "Dual-Stage (Stage 1 + Stage 2)" : "Stage 1"} format across all subsequent follow-up questions, new sub-topics, or uploaded files in this chat—never drifting back into generic AI assistant behavior.`;
  }

  function buildPresentationModifiersBlock(modifiers, activeMode) {
    const humorEnabled = !!modifiers?.humorEnabled;
    const dramaEnabled = !!modifiers?.dramaEnabled;

    if (!humorEnabled && !dramaEnabled) {
      return "";
    }

    const humorLevel = clampPercentage(modifiers?.humorLevel, 0);
    const dramaLevel = clampPercentage(modifiers?.dramaLevel, 0);
    const isSinglePersona = activeMode === "PSP" || activeMode === "DPSP";

    const humorSection = humorEnabled
      ? `• HUMOR INTENSITY KNOB: ON — Target Dialogue Share: ${humorLevel}% of Stage 1 Lines
  - Calibration Tier: ${describeHumorTier(humorLevel)}
  - Quantitative Dialogue Rule (MANDATORY): Directly calibrate the Stage 1 dialogue so that approximately ${humorLevel}% of all spoken lines/beats actively execute intense, unmistakable comedy! ${humorLevel === 0 ? "At 0%, suppress extra comedic beats and keep delivery strictly straight/serious." : `Do NOT treat ${humorLevel}% as a timid hint—make sure roughly ${humorLevel} out of every 100 dialogue lines (e.g., ${Math.max(1, Math.round(humorLevel / 10))} out of every 10 lines) pack sharp, high-impact comedic punch!`}
  - Lore-Locked & Topic-Locked Comedy Mandate (ANTI-RANDOM RULE): Every single comedic line MUST emerge 100% from the character's canon, lore motifs, catchphrases, worldview, and rivalries—and MUST directly illuminate or mock a specific technical term, formula, or mechanism in the study input. Zero generic jokes, zero random filler banter.
  - Character Eligibility: ${
    isSinglePersona
      ? "Because this is a single-persona session and the learner explicitly enabled the Humor knob, channel the target persona's authentic canonical brand of comedy at full intensity (e.g., exaggerated gags, observational absurdity, chaotic meta-humor, or ruthless deadpan/ironic sarcasm for serious characters)."
      : "In the ensemble squad, channel the comedic share primarily through naturally comedic or sarcastic characters (e.g., Deadpool, Randy Feltface, GLaDOS, Kusuri, Koro-sensei) while letting serious/straight-man characters (e.g., Optimus Prime, Morgan Freeman, Shizuka) remain grounded as comedic foils—unless explicitly instructed otherwise."
  }`
      : `• HUMOR INTENSITY KNOB: OFF — Keep the standard baseline comedic balance untouched.`;

    const dramaSection = dramaEnabled
      ? `• DRAMA INTENSITY KNOB: ON — Target Dialogue Share: ${dramaLevel}% of Stage 1 Lines
  - Calibration Tier: ${describeDramaTier(dramaLevel)}
  - Quantitative Dialogue Rule (MANDATORY): Directly calibrate the Stage 1 dialogue so that approximately ${dramaLevel}% of all spoken lines/beats actively execute intense, high-stakes dramatic weight! ${dramaLevel === 0 ? "At 0%, keep delivery calm and grounded with zero added theatricality." : `Do NOT treat ${dramaLevel}% as a mild suggestion—make sure roughly ${dramaLevel} out of every 100 dialogue lines (e.g., ${Math.max(1, Math.round(dramaLevel / 10))} out of every 10 lines) radiate palpable dramatic intensity, suspense, and theatrical gravitas!`}
  - Lore-Locked & Topic-Locked Drama Mandate (ANTI-RANDOM RULE): Every single dramatic line MUST emerge 100% from the character's canon, personal stakes, lore powers/traumas, and worldview—and MUST treat the academic concepts, edge cases, or equations as high-stakes canonical battles, discoveries, or crises. Zero random soap-opera filler.
  - Character Eligibility: ${
    isSinglePersona
      ? "Because this is a single-persona session and the learner explicitly enabled the Drama knob, channel the target persona's authentic canonical gravitas, theatrical intensity, or existential suspense at full power."
      : "In the ensemble squad, channel the dramatic share primarily through naturally dramatic, heroic, or intense characters (e.g., Optimus Prime, Hahari, Aizen, Snape, Koro-sensei in serious mode) while letting clinical/deadpan characters remain calm and analytical—unless explicitly instructed otherwise."
  }`
      : `• DRAMA INTENSITY KNOB: OFF — Keep the standard baseline dramatic balance untouched.`;

    const overlapGuidance =
      humorEnabled && dramaEnabled && humorLevel + dramaLevel > 100
        ? `\n• High-Intensity Overlap Rule (${humorLevel}% Humor + ${dramaLevel}% Drama): Because the combined percentages exceed 100%, allow overlapping dialogue lines to fuse both traits into heightened tragicomic / melodramatic-absurdist delivery (e.g., treating a minor math sign error like an apocalyptic betrayal with deadpan comic timing) on characters capable of both.`
        : "";

    return `====================
DIALOGUE INTENSITY CALIBRATION (${activeMode} PRESENTATION MODIFIERS)
====================
Apply these exact dialogue-share targets to Stage 1 (and DPSP sparring turns) while preserving 100% of the Fact-Lock Inventory and keeping Stage 2 (## Formal Academic Clarification) completely neutral, objective, and unobstructed:

${humorSection}

${dramaSection}${overlapGuidance}`;
  }

  function mergeWithDefaults(raw) {
    const src = raw || {};
    const hasExistingConfig = [SCHEMA_VERSION, 8, 7, 6, 5].includes(src.schemaVersion);

    let migratedScenarios = [];
    if (Array.isArray(src.pspsSettings?.scenarios)) {
      migratedScenarios = src.pspsSettings.scenarios;
    } else if (typeof src.pspsSettings?.scenario === "string" && src.pspsSettings.scenario.trim()) {
      migratedScenarios = [{ name: src.pspsSettings.scenario.trim(), description: "" }];
    }

    const validSeconds = DPSP_TIMEFRAMES.some((t) => t.seconds === Number(src.dpspSettings?.timeLimitSeconds))
      ? Number(src.dpspSettings.timeLimitSeconds)
      : DEFAULT_STATE.dpspSettings.timeLimitSeconds;

    return {
      schemaVersion: SCHEMA_VERSION,
      enabled: src.schemaVersion === SCHEMA_VERSION ? !!src.enabled : false,
      armed: src.armed !== undefined ? !!src.armed : DEFAULT_STATE.armed,
      selectedAI: PLATFORMS[src.selectedAI] ? src.selectedAI : DEFAULT_STATE.selectedAI,
      mode: ["PSP", "PSPS", "DPSP"].includes(src.mode) ? src.mode : DEFAULT_STATE.mode,
      pspSettings: {
        ...DEFAULT_STATE.pspSettings,
        ...(hasExistingConfig && src.pspSettings ? src.pspSettings : {}),
        includeClarification:
          src.pspSettings?.includeClarification !== undefined
            ? !!src.pspSettings.includeClarification
            : true
      },
      pspsSettings: {
        language:
          (hasExistingConfig && src.pspsSettings?.language) || DEFAULT_STATE.pspsSettings.language,
        scenarios: hasExistingConfig ? migratedScenarios : [],
        characters:
          hasExistingConfig && Array.isArray(src.pspsSettings?.characters)
            ? src.pspsSettings.characters
            : DEFAULT_PSPS_CHARACTERS,
        includeClarification:
          src.pspsSettings?.includeClarification !== undefined
            ? !!src.pspsSettings.includeClarification
            : true,
        enableDpsp:
          src.pspsSettings?.enableDpsp !== undefined
            ? !!src.pspsSettings.enableDpsp
            : true
      },
      dpspSettings: {
        ...DEFAULT_STATE.dpspSettings,
        ...(hasExistingConfig && src.dpspSettings ? src.dpspSettings : {}),
        includeClarification:
          src.dpspSettings?.includeClarification !== undefined
            ? !!src.dpspSettings.includeClarification
            : true,
        timerEnabled: !!src.dpspSettings?.timerEnabled,
        timeLimitSeconds: validSeconds
      },
      modifiers: {
        humorEnabled: !!src.modifiers?.humorEnabled,
        humorLevel: clampPercentage(src.modifiers?.humorLevel, 0),
        dramaEnabled: !!src.modifiers?.dramaEnabled,
        dramaLevel: clampPercentage(src.modifiers?.dramaLevel, 0)
      }
    };
  }

  function generateActivePrompt(rawState) {
    const state = mergeWithDefaults(rawState);
    let basePrompt = "";
    if (state.mode === "PSPS") {
      basePrompt = buildPSPSPrompt(state.pspsSettings, state.selectedAI);
    } else if (state.mode === "DPSP") {
      basePrompt = buildDPSPPrompt(state.dpspSettings, state.selectedAI);
    } else {
      basePrompt = buildPSPPrompt(state.pspSettings, state.selectedAI);
    }

    const modifierBlock = buildPresentationModifiersBlock(state.modifiers, state.mode);
    return modifierBlock ? `${basePrompt}\n\n${modifierBlock}` : basePrompt;
  }

  global.ProtocolPromptEngine = {
    SCHEMA_VERSION,
    PROTOCOL_SIGNATURE,
    PLATFORMS,
    DPSP_TIMEFRAMES,
    DEFAULT_PSPS_CHARACTERS,
    MODIFIER_PRESETS,
    DEFAULT_STATE,
    getTimeframeConfig,
    formatSecondsClock,
    clampPercentage,
    describeHumorTier,
    describeDramaTier,
    findMatchingPreset,
    detectPlatformFromHostname,
    mergeWithDefaults,
    buildPSPPrompt,
    buildDPSPPrompt,
    buildPSPSPrompt,
    buildPresentationModifiersBlock,
    generateActivePrompt
  };
})(typeof window !== "undefined" ? window : globalThis);