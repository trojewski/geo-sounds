(() => {
  const TAB_KEYS = ["hover", "click", "ambient"];

  const uploadBtn = document.getElementById("uploadBtn");
  const uploadInput = document.getElementById("uploadInput");
  const ambientTabBtn = document.getElementById("ambientTabBtn");
  const clipsList = document.getElementById("clipsList");
  const clipsEmptyState = document.getElementById("clipsEmptyState");
  const buttonCluster = document.getElementById("buttonCluster");
  const playButtons = document.querySelectorAll(".play-btn");
  const tabButtons = document.querySelectorAll(".tab-btn");
  const clickSubtabs = document.getElementById("clickSubtabs");
  const clickSubtabButtons = document.querySelectorAll(".click-subtab-btn");
  const volumeSlider = document.getElementById("volumeSlider");
  const volumeValueLabel = document.getElementById("volumeValueLabel");
  const volumeTabLabel = document.getElementById("volumeTabLabel");
  const uiButton = document.getElementById("uiButton");
  const flipCard = document.getElementById("flipCard");
  const flipCardInner = document.getElementById("flipCardInner");

  /** @type {{ [k: string]: { clips: {id: string; name: string; blob: any; url: string; duration?: number}[]; selectedClipId: string | null; volume: number } }} */
  const tabState = {
    hover: { clips: [], selectedClipId: null, volume: 0.8 },
    click: {
      clips: [],
      selectedClipId: null, // legacy (not used)
      volume: 0.8,
      selectedByType: { uiButton: null, tabOn: null, tabOff: null, flip: null },
    },
    ambient: { clips: [], selectedClipId: null, volume: 0.6 },
  };

  let activeTabKey = "click";
  let activeClickSubtabKey = "uiButton";

  // One-shot interaction sounds (hover / click)
  let interactionAudioEl = null;
  let lastInteractionTabKey = null;
  // Continuous ambient loop
  let ambientAudioEl = null;
  let ambientEnabled = false;

  function setStatus(_text) {
    // Status messages disabled in this experience.
  }

  function getTabClips(tabKey) {
    return tabState[tabKey].clips;
  }

  function getClipById(tabKey, id) {
    return tabState[tabKey].clips.find((c) => c.id === id) || null;
  }

  function getClickSelectionId(clickTypeKey) {
    const clickState = tabState.click;
    return clickState.selectedByType?.[clickTypeKey] || null;
  }

  function setClickSelectionId(clickTypeKey, idOrNull) {
    tabState.click.selectedByType[clickTypeKey] = idOrNull;
  }

  function updateEmptyState() {
    const { clips } = tabState[activeTabKey];
    const hasClips = clips.length > 0;
    clipsEmptyState.style.display = hasClips ? "none" : "block";
  }

  function updateCentralButtonState() {
    const hoverSelection = tabState.hover.selectedClipId
      ? getClipById("hover", tabState.hover.selectedClipId)
      : null;
    const clickUi = getClickSelectionId("uiButton");
    const clickOn = getClickSelectionId("tabOn");
    const clickOff = getClickSelectionId("tabOff");
    const clickFlip = getClickSelectionId("flip");
    const hasInteractSound =
      !!hoverSelection ||
      !!clickUi ||
      !!clickOn ||
      !!clickOff ||
      !!clickFlip;

    playButtons.forEach((btn) => {
      btn.disabled = !hasInteractSound;
    });
    if (uiButton) {
      uiButton.disabled = !hasInteractSound;
    }
  }

  function setVolumeUIFromState() {
    const vol = tabState[activeTabKey].volume;
    volumeSlider.value = String(Math.round(vol * 100));
    volumeValueLabel.textContent = `${Math.round(vol * 100)}%`;
    volumeTabLabel.textContent =
      activeTabKey === "hover"
        ? "Hover"
        : activeTabKey === "click"
          ? "Click"
          : "Ambient";
  }

  function setTabVolume(tabKey, volume) {
    tabState[tabKey].volume = Math.max(0, Math.min(1, volume));

    // Live update currently playing audio, if relevant.
    if (tabKey === "ambient" && ambientAudioEl) {
      ambientAudioEl.volume = tabState.ambient.volume;
    }
    if (
      (tabKey === "hover" || tabKey === "click") &&
      interactionAudioEl &&
      lastInteractionTabKey === tabKey
    ) {
      interactionAudioEl.volume = tabState[tabKey].volume;
    }
  }

  function stopInteractionAudio() {
    if (interactionAudioEl) {
      try {
        interactionAudioEl.pause();
        interactionAudioEl.currentTime = 0;
      } catch (e) {
        // ignore
      }
      interactionAudioEl = null;
    }
    lastInteractionTabKey = null;
  }

  function stopAmbientAudio() {
    if (ambientAudioEl) {
      try {
        ambientAudioEl.pause();
      } catch (e) {
        // ignore
      }
      ambientAudioEl = null;
    }
    ambientEnabled = false;
    if (ambientTabBtn) {
      ambientTabBtn.textContent = "Play Ambient";
    }
  }

  function renderClipsList() {
    const state = tabState[activeTabKey];
    const clips = state.clips;
    const selectedClipId =
      activeTabKey === "click"
        ? getClickSelectionId(activeClickSubtabKey)
        : state.selectedClipId;
    clipsList.innerHTML = "";

    // "None" option (always present) to disable sound for the active tab.
    {
      const li = document.createElement("li");
      li.className = "clip-item";
      li.dataset.clipId = "__none__";

      const isNoneSelected = !selectedClipId;
      if (isNoneSelected) li.classList.add("selected");

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "selectedClip";
      radio.className = "clip-radio";
      radio.checked = isNoneSelected;
      radio.setAttribute(
        "aria-label",
        `Use no sound for ${activeTabKey} action`
      );

      radio.addEventListener("change", () => {
        if (!radio.checked) return;

        if (activeTabKey === "click") {
          setClickSelectionId(activeClickSubtabKey, null);
        } else {
          tabState[activeTabKey].selectedClipId = null;
        }

        if (activeTabKey === "ambient") {
          stopAmbientAudio();
        } else {
          stopInteractionAudio();
          updateCentralButtonState();
        }

        renderClipsList();
        setStatus(`Set ${activeTabKey} to None.`);
      });

      const main = document.createElement("div");
      main.className = "clip-main";
      const title = document.createElement("div");
      title.className = "clip-name";
      title.textContent = "None";

      const meta = document.createElement("div");
      meta.className = "clip-meta";
      meta.textContent = "Plays no audio";

      main.appendChild(title);
      main.appendChild(meta);

      li.appendChild(radio);
      li.appendChild(main);

      clipsList.appendChild(li);
    }

    clips.forEach((clip) => {
      const li = document.createElement("li");
      li.className = "clip-item";
      li.dataset.clipId = clip.id;

      if (clip.id === selectedClipId) {
        li.classList.add("selected");
      }

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "selectedClip";
      radio.className = "clip-radio";
      radio.checked = clip.id === selectedClipId;
      radio.setAttribute("aria-label", `Use sound ${clip.name} for ${activeTabKey}`);

      radio.addEventListener("change", () => {
        if (!radio.checked) return;

        if (activeTabKey === "click") {
          setClickSelectionId(activeClickSubtabKey, clip.id);
        } else {
          tabState[activeTabKey].selectedClipId = clip.id;
        }

        if (activeTabKey === "ambient") {
          // Change which ambient clip will play next; only restart playback
          // automatically if ambient is already running.
          if (ambientEnabled) {
            startAmbientFromSelection();
          }
        } else {
          updateCentralButtonState();
        }
        renderClipsList();
      });

      const main = document.createElement("div");
      main.className = "clip-main";
      const title = document.createElement("div");
      title.className = "clip-name";
      title.textContent = clip.name;

      const meta = document.createElement("div");
      meta.className = "clip-meta";
      meta.textContent = clip.duration
        ? `~${clip.duration.toFixed(1)}s`
        : "Length unknown";

      main.appendChild(title);
      main.appendChild(meta);

      li.appendChild(radio);
      li.appendChild(main);

      // Only user-created clips (recorded or uploaded) have a Blob attached.
      // Built‑in folder sounds have blob === null and cannot be deleted.
      if (clip.blob) {
        const delBtn = document.createElement("button");
        delBtn.className = "clip-delete";
        delBtn.type = "button";
        delBtn.textContent = "Delete";
        delBtn.addEventListener("click", () => {
          deleteClip(activeTabKey, clip.id);
        });
        li.appendChild(delBtn);
      }

      clipsList.appendChild(li);
    });

    updateEmptyState();
  }

  function deleteClip(tabKey, id) {
    const state = tabState[tabKey];
    const idx = state.clips.findIndex((c) => c.id === id);
    if (idx === -1) return;

    const [removed] = state.clips.splice(idx, 1);
    if (removed && removed.url && removed.blob) {
      URL.revokeObjectURL(removed.url);
    }
    if (tabKey === "click") {
      ["uiButton", "tabOn", "tabOff", "flip"].forEach((k) => {
        if (getClickSelectionId(k) === id) {
          setClickSelectionId(k, null);
        }
      });
      stopInteractionAudio();
      updateCentralButtonState();
    } else if (state.selectedClipId === id) {
      if (tabKey === "ambient") {
        stopAmbientAudio();
      } else {
        stopInteractionAudio();
      }
      state.selectedClipId = null;
      updateCentralButtonState();
    }
    renderClipsList();
    setStatus("Deleted sound.");
  }

  function clearAllClips() {
    TAB_KEYS.forEach((key) => {
      const state = tabState[key];
      state.clips.forEach((clip) => {
        if (clip.blob && clip.url) URL.revokeObjectURL(clip.url);
      });
      state.clips.length = 0;
      state.selectedClipId = null;
    });
    tabState.click.selectedByType = {
      uiButton: null,
      tabOn: null,
      tabOff: null,
      flip: null,
    };
    stopInteractionAudio();
    stopAmbientAudio();
    renderClipsList();
    updateCentralButtonState();
    setStatus("Cleared all sounds.");
  }

  function estimateDurationFromUrl(url, onDone) {
    const audio = document.createElement("audio");
    audio.src = url;
    audio.addEventListener("loadedmetadata", () => {
      const duration = audio.duration;
      onDone(isFinite(duration) ? duration : undefined);
    });
    audio.addEventListener("error", () => {
      onDone(undefined);
    });
  }

  function estimateDurationFromBlob(blob, onDone) {
    const url = URL.createObjectURL(blob);
    estimateDurationFromUrl(url, (duration) => {
      URL.revokeObjectURL(url);
      onDone(duration);
    });
  }

  function addClipToActiveTab(blob, suggestedName) {
    const url = URL.createObjectURL(blob);
    const id = `clip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const baseName = suggestedName || "Untitled";
    const name =
      baseName.length > 32 ? baseName.slice(0, 29).trimEnd() + "…" : baseName;

    const clip = { id, name, blob, url };
    const state = tabState[activeTabKey];
    state.clips.push(clip);

    estimateDurationFromBlob(blob, (duration) => {
      clip.duration = duration;
      renderClipsList();
    });

    if (activeTabKey === "click") {
      if (!getClickSelectionId(activeClickSubtabKey)) {
        setClickSelectionId(activeClickSubtabKey, id);
        updateCentralButtonState();
      }
    } else if (!state.selectedClipId) {
      state.selectedClipId = id;
      if (activeTabKey !== "ambient") {
        updateCentralButtonState();
      } else if (ambientEnabled) {
        startAmbientFromSelection();
      }
    }

    renderClipsList();
    setStatus(`Added sound to ${activeTabKey} tab: ${name}`);
  }

  function removeBundledUiClips() {
    ["hover", "click"].forEach((tabKey) => {
      tabState[tabKey].clips = tabState[tabKey].clips.filter((c) => !c.bundledUi);
    });
    if (
      tabState.hover.selectedClipId &&
      !getClipById("hover", tabState.hover.selectedClipId)
    ) {
      tabState.hover.selectedClipId = null;
      stopInteractionAudio();
    }
    ["uiButton", "tabOn", "tabOff", "flip"].forEach((k) => {
      const sid = getClickSelectionId(k);
      if (sid && !getClipById("click", sid)) {
        setClickSelectionId(k, null);
      }
    });
  }

  // Load sounds from Geo Sounds/sounds/ui into Hover and Click tabs (via server).
  async function preloadFolderSounds() {
    try {
      removeBundledUiClips();

      const uiResp = await fetch("/api/sounds/ui");
      if (!uiResp.ok) return;

      const uiData = await uiResp.json();
      if (!Array.isArray(uiData.files)) return;

      uiData.files.forEach((fileName) => {
        const url = `/sounds/ui/${encodeURIComponent(fileName)}`;
        const display =
          fileName.length > 32
            ? fileName.slice(0, 29).trimEnd() + "…"
            : fileName;

        ["hover", "click"].forEach((tabKey) => {
          const id = `pre_${tabKey}_${fileName}`;
          const clip = {
            id,
            name: display,
            blob: null,
            url,
            bundledUi: true,
          };
          tabState[tabKey].clips.push(clip);
          estimateDurationFromUrl(url, (duration) => {
            clip.duration = duration;
            if (activeTabKey === tabKey) renderClipsList();
          });
        });
      });

      renderClipsList();
      updateCentralButtonState();
    } catch (err) {
      console.error("Failed to preload folder sounds", err);
    }
  }

  function handleUploadFiles(fileList) {
    if (!fileList || !fileList.length) return;

    Array.from(fileList)
      .filter((file) => file.type.startsWith("audio/"))
      .forEach((file) => {
        addClipToActiveTab(file, file.name);
      });

    uploadInput.value = "";
  }

  function playInteractionFromTab(tabKey) {
    const state = tabState[tabKey];
    if (!state.selectedClipId) return;

    const clip = getClipById(tabKey, state.selectedClipId);
    if (!clip) return;

    stopInteractionAudio();

    const audio = new Audio(clip.url);
    audio.volume = tabState[tabKey].volume;
    interactionAudioEl = audio;
    lastInteractionTabKey = tabKey;
    audio.addEventListener("ended", () => {
      if (interactionAudioEl === audio) {
        interactionAudioEl = null;
        lastInteractionTabKey = null;
      }
    });
    audio.play().catch((err) => {
      console.error(err);
      setStatus("Unable to play audio. See console for details.");
    });
  }

  function playClickSound(clickTypeKey) {
    const selectedId = getClickSelectionId(clickTypeKey);
    if (!selectedId) return;
    const clip = getClipById("click", selectedId);
    if (!clip) return;

    stopInteractionAudio();

    const audio = new Audio(clip.url);
    audio.volume = tabState.click.volume;
    interactionAudioEl = audio;
    lastInteractionTabKey = "click";
    audio.addEventListener("ended", () => {
      if (interactionAudioEl === audio) {
        interactionAudioEl = null;
        lastInteractionTabKey = null;
      }
    });
    audio.play().catch((err) => {
      console.error(err);
      setStatus("Unable to play audio. See console for details.");
    });
  }

  function startAmbientFromSelection() {
    const state = tabState.ambient;
    if (!state.selectedClipId) {
      stopAmbientAudio();
      return;
    }

    const clip = getClipById("ambient", state.selectedClipId);
    if (!clip) {
      stopAmbientAudio();
      return;
    }

    stopAmbientAudio();

    const audio = new Audio(clip.url);
    audio.loop = true;
    audio.volume = tabState.ambient.volume;
    ambientAudioEl = audio;
    audio
      .play()
      .then(() => {
        ambientEnabled = true;
        if (ambientTabBtn) {
          ambientTabBtn.textContent = "Stop Ambient";
        }
      })
      .catch((err) => {
        console.error(err);
        ambientEnabled = false;
        if (ambientTabBtn) {
          ambientTabBtn.textContent = "Play Ambient";
        }
        setStatus(
          "Ambient audio was blocked. Try clicking Play Ambient again after interacting with the page."
        );
      });
  }

  function handleTabSwitch(nextKey) {
    if (nextKey === activeTabKey) return;

    activeTabKey = nextKey;

    tabButtons.forEach((btn) => {
      const key = btn.getAttribute("data-tab");
      const isActive = key === activeTabKey;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    // Show ambient control only on Ambient tab
    const ambientControls = document.querySelector(".ambient-controls");
    if (ambientControls) {
      ambientControls.style.display = activeTabKey === "ambient" ? "block" : "none";
    }

    // Show click subtabs only on Click tab
    if (clickSubtabs) {
      clickSubtabs.style.display = activeTabKey === "click" ? "grid" : "none";
    }

    setVolumeUIFromState();
    renderClipsList();
  }

  function wireEvents() {
    tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-tab");
        if (key && TAB_KEYS.includes(key)) {
          handleTabSwitch(key);
        }
      });
    });

    uploadBtn.addEventListener("click", () => {
      uploadInput.click();
    });

    uploadInput.addEventListener("change", () => {
      handleUploadFiles(uploadInput.files);
    });

    if (ambientTabBtn) {
      ambientTabBtn.addEventListener("click", () => {
        if (ambientEnabled) {
          stopAmbientAudio();
          setStatus("Ambient audio stopped.");
          ambientTabBtn.textContent = "Play Ambient";
          return;
        }

        if (!tabState.ambient.selectedClipId) {
          setStatus("Select an ambient sound first.");
          return;
        }

        startAmbientFromSelection();
      });
    }

    clickSubtabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-click-subtab");
        if (!key) return;
        activeClickSubtabKey = key;
        clickSubtabButtons.forEach((b) => {
          b.classList.toggle(
            "active",
            b.getAttribute("data-click-subtab") === activeClickSubtabKey
          );
        });
        renderClipsList();
      });
    });

    volumeSlider.addEventListener("input", () => {
      const value = Number(volumeSlider.value);
      const vol = isFinite(value) ? value / 100 : 0.8;
      setTabVolume(activeTabKey, vol);
      volumeValueLabel.textContent = `${Math.round(tabState[activeTabKey].volume * 100)}%`;
    });

    playButtons.forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        if (btn.disabled) return;
        playInteractionFromTab("hover");
      });

      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        const willBeOn = !btn.classList.contains("on");
        btn.classList.toggle("on", willBeOn);
        playClickSound(willBeOn ? "tabOn" : "tabOff");
      });
    });

    if (uiButton) {
      uiButton.addEventListener("mouseenter", () => {
        if (uiButton.disabled) return;
        playInteractionFromTab("hover");
      });
      uiButton.addEventListener("click", () => {
        if (uiButton.disabled) return;
        playClickSound("uiButton");
      });
    }

    function toggleFlipCard() {
      if (!flipCardInner || !flipCard) return;
      flipCardInner.classList.toggle("is-flipped");
      flipCard.setAttribute(
        "aria-pressed",
        String(flipCardInner.classList.contains("is-flipped"))
      );
      playClickSound("flip");
    }

    if (flipCard && flipCardInner) {
      flipCard.addEventListener("click", () => {
        toggleFlipCard();
      });
      flipCard.addEventListener("mouseenter", () => {
        playInteractionFromTab("hover");
      });
    }
  }

  function init() {
    updateEmptyState();
    updateCentralButtonState();
    setVolumeUIFromState();
    setStatus("Ready. Use tabs to assign hover, click, and ambient sounds.");
    preloadFolderSounds();
    wireEvents();

    tabButtons.forEach((btn) => {
      const key = btn.getAttribute("data-tab");
      const isActive = key === activeTabKey;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });

    const ambientControls = document.querySelector(".ambient-controls");
    if (ambientControls) {
      ambientControls.style.display = activeTabKey === "ambient" ? "block" : "none";
    }
    if (clickSubtabs) {
      clickSubtabs.style.display = activeTabKey === "click" ? "grid" : "none";
    }
    renderClipsList();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

