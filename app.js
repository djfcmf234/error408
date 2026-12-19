(() => {
  "use strict";

  const FALLBACK_DURATION = 112.431;
  const STORAGE_PREFIX = "error408:";
  const QUALITIES = {
    "1080": {
      src: "assets/error408-1080.mp4",
      label: "1080P",
      resolution: "1920 × 1080"
    },
    "720": {
      src: "assets/error408-720.mp4",
      label: "720P",
      resolution: "1280 × 720"
    }
  };

  const chapters = [
    {
      time: 0,
      title: "开机欢迎",
      short: "蓝色桌面与第一声未知错误",
      description: "从蓝色桌面到第一声未知错误，一切看起来还很正常。"
    },
    {
      time: 7,
      title: "错误增殖",
      short: "弹窗复制追上了报错本身",
      description: "一个窗口接一个窗口，弹窗复制的速度追上了报错本身。"
    },
    {
      time: 22,
      title: "Something happened",
      short: "两个按钮都解决不了问题",
      description: "Something happened. 无论选择 Oh 还是 No，都解决不了问题。"
    },
    {
      time: 30,
      title: "故障街区",
      short: "报错占领整条街",
      description: "系统错误从屏幕里涌出来，接管街道、商店与每一块玻璃。"
    },
    {
      time: 44,
      title: "红色过载",
      short: "文字、隧道与终端一起失速",
      description: "红色文字、绿色隧道和失控终端轮番闪现，系统开始失速。"
    },
    {
      time: 58,
      title: "绿色警报",
      short: "防火墙与桌面组件轮番报警",
      description: "防火墙、日文提示和桌面组件同时出现，警报已经盖过桌面。"
    },
    {
      time: 68,
      title: "关机之后",
      short: "下一次异常正在启动",
      description: "关机画面不是结束，而是下一次异常的开始。"
    },
    {
      time: 78,
      title: "复古窗口",
      short: "Win98、XP 与远古软件接管屏幕",
      description: "Win98、Windows XP 和远古软件排队接管屏幕，旧错误从未离场。"
    },
    {
      time: 91,
      title: "深空终局",
      short: "图标、星海与纹样把进程推向终局",
      description: "图标矩阵、深空弹窗和黑白纹样交替旋转，把进程推向最后的静默。"
    }
  ];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const stage = $("#stage");
  const video = $("#video");
  const controls = $("#controls");
  const startLayer = $("#startLayer");
  const endLayer = $("#endLayer");
  const errorLayer = $("#errorLayer");
  const errorText = $("#errorText");
  const startButton = $("#startButton");
  const replayButton = $("#replayButton");
  const rewindButton = $("#rewindButton");
  const retryButton = $("#retryButton");
  const titleRestart = $("#titleRestart");
  const titleFullscreen = $("#titleFullscreen");
  const playButton = $("#playButton");
  const muteButton = $("#muteButton");
  const volumeIconUse = $("#volumeIcon use");
  const volumeSlider = $("#volumeSlider");
  const timeline = $("#timeline");
  const timelineWrap = $(".timeline-wrap");
  const timelineTip = $("#timelineTip");
  const currentTimeLabel = $("#currentTime");
  const durationLabel = $("#duration");
  const statusPill = $("#statusPill");
  const statusText = $("#statusText");
  const speedButton = $("#speedButton");
  const speedMenu = $("#speedMenu");
  const speedLabel = $("#speedLabel");
  const qualityButton = $("#qualityButton");
  const qualityMenu = $("#qualityMenu");
  const qualityLabel = $("#qualityLabel");
  const autoQualityHint = $("#autoQualityHint");
  const pipButton = $("#pipButton");
  const fullscreenButton = $("#fullscreenButton");
  const chapterList = $("#chapterList");
  const timelineMarkers = $("#timelineMarkers");
  const chapterNumber = $("#chapterNumber");
  const chapterTitle = $("#chapterTitle");
  const chapterDescription = $("#chapterDescription");
  const chapterProgressLabel = $("#chapterProgressLabel");
  const chapterRange = $("#chapterRange");
  const chapterProgressBar = $("#chapterProgressBar");
  const toast = $("#toast");

  let duration = FALLBACK_DURATION;
  let activeChapterIndex = -1;
  let sourceReady = false;
  let isSwitchingSource = false;
  let pendingRestore = null;
  let pendingSeek = null;
  let pendingQualityToast = false;
  let idleTimer = 0;
  let toastTimer = 0;
  let qualityPreference = readStorage("quality", "auto");
  let resolvedQuality = "";
  let preferredVolume = readStorage("volume", 0.8);
  let lastAudibleVolume = preferredVolume > 0.02 ? preferredVolume : 0.8;

  const menus = [
    { button: speedButton, menu: speedMenu },
    { button: qualityButton, menu: qualityMenu }
  ];

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    } catch {
      // Private browsing or blocked storage should never stop playback.
    }
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return "00:00";
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function showToast(message, timeout = 2200) {
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, timeout);
  }

  function showStatus(message) {
    statusText.textContent = message;
    statusPill.hidden = false;
  }

  function hideStatus() {
    statusPill.hidden = true;
  }

  function hasStarted() {
    return stage.classList.contains("has-started");
  }

  function chooseAutoQuality() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const slowNetwork = connection &&
      (connection.saveData || /(^|-)2g$/.test(connection.effectiveType || ""));
    const compactScreen = window.matchMedia("(max-width: 820px)").matches;
    const lowMemory = typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 2;
    return slowNetwork || compactScreen || lowMemory ? "720" : "1080";
  }

  function renderChapters() {
    const fragment = document.createDocumentFragment();

    chapters.forEach((chapter, index) => {
      const item = document.createElement("li");
      item.className = "chapter-item";
      item.dataset.index = String(index);

      const button = document.createElement("button");
      button.className = "chapter-item__btn";
      button.type = "button";
      button.setAttribute("aria-label", `跳转到第 ${index + 1} 段：${chapter.title}`);
      button.innerHTML = `
        <span class="chapter-item__time">${formatTime(chapter.time)}</span>
        <span class="chapter-item__dot" aria-hidden="true"></span>
        <span class="chapter-item__copy">
          <b>${chapter.title}</b>
          <small>${chapter.short}</small>
        </span>
      `;
      button.addEventListener("click", () => jumpToChapter(index));
      item.append(button);
      fragment.append(item);
    });

    chapterList.replaceChildren(fragment);

    const markerFragment = document.createDocumentFragment();
    chapters.slice(1).forEach((chapter) => {
      const marker = document.createElement("span");
      marker.className = "timeline-marker";
      marker.style.left = `${(chapter.time / FALLBACK_DURATION) * 100}%`;
      marker.dataset.time = String(chapter.time);
      markerFragment.append(marker);
    });
    timelineMarkers.replaceChildren(markerFragment);
  }

  function getChapterIndex(time) {
    for (let index = chapters.length - 1; index >= 0; index -= 1) {
      if (time + 0.04 >= chapters[index].time) return index;
    }
    return 0;
  }

  function setActiveChapter(index, { scroll = false } = {}) {
    if (index === activeChapterIndex) return;
    activeChapterIndex = index;
    const chapter = chapters[index];
    const nextTime = index < chapters.length - 1 ? chapters[index + 1].time : duration;
    const padded = String(index + 1).padStart(2, "0");

    chapterNumber.textContent = padded;
    chapterTitle.textContent = chapter.title;
    chapterDescription.textContent = chapter.description;
    chapterProgressLabel.textContent = `${padded} / ${String(chapters.length).padStart(2, "0")}`;
    chapterRange.textContent = `${formatTime(chapter.time)} — ${formatTime(nextTime)}`;

    $$(".chapter-item", chapterList).forEach((item, itemIndex) => {
      const active = itemIndex === index;
      item.classList.toggle("is-active", active);
      const button = $("button", item);
      if (active) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });

    $$(".timeline-marker", timelineMarkers).forEach((marker) => {
      const markerChapter = getChapterIndex(Number(marker.dataset.time));
      marker.classList.toggle("is-current", markerChapter === index);
    });

    if (scroll && chapterList.scrollHeight > chapterList.clientHeight + 2) {
      const activeButton = $$(".chapter-item__btn", chapterList)[index];
      const top = activeButton.offsetTop;
      const bottom = top + activeButton.offsetHeight;
      const viewTop = chapterList.scrollTop;
      const viewBottom = viewTop + chapterList.clientHeight;
      if (top < viewTop + 4 || bottom > viewBottom - 4) {
        chapterList.scrollTo({
          top: top - chapterList.clientHeight / 2 + activeButton.offsetHeight / 2,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
        });
      }
    }
  }

  function updateChapterProgress(time) {
    if (activeChapterIndex < 0) return;
    const start = chapters[activeChapterIndex].time;
    const end = activeChapterIndex < chapters.length - 1
      ? chapters[activeChapterIndex + 1].time
      : duration;
    const ratio = clamp((time - start) / Math.max(0.01, end - start), 0, 1);
    chapterProgressBar.style.width = `${ratio * 100}%`;
  }

  function updateBuffer() {
    const time = video.currentTime || 0;
    let bufferedEnd = 0;

    for (let index = 0; index < video.buffered.length; index += 1) {
      if (video.buffered.start(index) <= time + 0.25 && video.buffered.end(index) >= time) {
        bufferedEnd = video.buffered.end(index);
        break;
      }
      bufferedEnd = Math.max(bufferedEnd, video.buffered.end(index));
    }

    const percent = clamp((bufferedEnd / duration) * 100, 0, 100);
    timelineWrap.style.setProperty("--buffer", `${percent}%`);
  }

  function updateProgress(time = video.currentTime || 0) {
    const safeTime = clamp(time, 0, duration);
    const percent = duration > 0 ? (safeTime / duration) * 100 : 0;
    timeline.max = String(duration);
    timeline.value = String(safeTime);
    timelineWrap.style.setProperty("--progress", `${percent}%`);
    currentTimeLabel.textContent = formatTime(safeTime);
    durationLabel.textContent = formatTime(duration);
    setActiveChapter(getChapterIndex(safeTime), { scroll: hasStarted() && !video.paused });
    updateChapterProgress(safeTime);
  }

  function updateVolumeUI() {
    const muted = video.muted || video.volume === 0;
    const audible = muted ? 0 : video.volume;
    volumeSlider.value = String(audible);
    volumeIconUse.setAttribute("href", muted ? "#icon-volume-x" : audible < 0.55 ? "#icon-volume-1" : "#icon-volume-2");
    muteButton.setAttribute("aria-label", muted ? "取消静音" : "静音");
    muteButton.title = muted ? "取消静音 (M)" : "静音 (M)";
  }

  function updateSpeedUI() {
    const rate = video.playbackRate || 1;
    speedLabel.textContent = `${Number.isInteger(rate) ? rate.toFixed(1) : String(rate)}×`;
    $$("button[data-rate]", speedMenu).forEach((button) => {
      button.setAttribute("aria-checked", String(Number(button.dataset.rate) === rate));
    });
  }

  function updateQualityUI() {
    $$("button[data-quality]", qualityMenu).forEach((button) => {
      button.setAttribute("aria-checked", String(button.dataset.quality === qualityPreference));
    });
    qualityLabel.textContent = resolvedQuality ? QUALITIES[resolvedQuality].label : "自动";
    if (qualityPreference === "auto" && resolvedQuality) {
      autoQualityHint.textContent = `当前使用 ${QUALITIES[resolvedQuality].label}`;
    } else {
      autoQualityHint.textContent = "按屏幕与网络选择";
    }
  }

  function closeMenus({ restoreFocus = false } = {}) {
    let focusedButton = null;
    menus.forEach(({ button, menu }) => {
      if (!menu.hidden && button === document.activeElement) focusedButton = button;
      menu.hidden = true;
      button.setAttribute("aria-expanded", "false");
    });
    if (restoreFocus && focusedButton) focusedButton.focus();
    if (!video.paused) scheduleIdle();
  }

  function toggleMenu(button, menu) {
    const willOpen = menu.hidden;
    closeMenus();
    if (!willOpen) return;
    menu.hidden = false;
    button.setAttribute("aria-expanded", "true");
    stage.classList.remove("is-idle");
    clearIdleTimer();
    const firstItem = $("button", menu);
    if (firstItem) firstItem.focus({ preventScroll: true });
  }

  function anyMenuOpen() {
    return menus.some(({ menu }) => !menu.hidden);
  }

  function clearIdleTimer() {
    window.clearTimeout(idleTimer);
    idleTimer = 0;
  }

  function showControls() {
    stage.classList.remove("is-idle");
    clearIdleTimer();
    if (!video.paused && !anyMenuOpen()) {
      idleTimer = window.setTimeout(() => {
        if (!video.paused && !anyMenuOpen()) stage.classList.add("is-idle");
      }, 2400);
    }
  }

  function scheduleIdle() {
    showControls();
  }

  async function safePlay() {
    try {
      await video.play();
      return true;
    } catch (error) {
      if (error && error.name === "NotAllowedError") {
        showToast("浏览器阻止了自动播放，请再点一次播放按钮");
      } else if (error && error.name !== "AbortError") {
        showToast("播放没有成功，请重试");
      }
      return false;
    }
  }

  function seekTo(time) {
    const target = clamp(Number(time) || 0, 0, duration);
    if (!sourceReady) {
      pendingSeek = target;
      if (pendingRestore) pendingRestore.time = target;
    }
    if (sourceReady && Number.isFinite(video.duration)) {
      video.currentTime = target;
    }
    if (endLayer.hidden === false) endLayer.hidden = true;
    if (stage.dataset.state === "ended" && target < duration - 0.1) {
      stage.dataset.state = "paused";
    }
    updateProgress(target);
  }

  function jumpToChapter(index) {
    const chapter = chapters[index];
    if (!chapter) return;
    seekTo(chapter.time);
    setActiveChapter(index);
    showControls();
    safePlay();
  }

  function restartPlayback({ play = true } = {}) {
    endLayer.hidden = true;
    errorLayer.hidden = true;
    seekTo(0);
    if (play) {
      safePlay();
    } else {
      controls.removeAttribute("inert");
      controls.removeAttribute("aria-hidden");
    }
  }

  function togglePlayback() {
    if (video.ended) {
      restartPlayback();
      return;
    }
    if (video.paused) safePlay();
    else video.pause();
  }

  function toggleMute() {
    if (video.muted || video.volume === 0) {
      video.muted = false;
      if (video.volume === 0) video.volume = lastAudibleVolume || 0.8;
    } else {
      lastAudibleVolume = video.volume;
      video.muted = true;
    }
    updateVolumeUI();
    showControls();
  }

  function changeVolume(value) {
    const next = clamp(Number(value) || 0, 0, 1);
    video.muted = next === 0;
    video.volume = next;
    if (next > 0.02) lastAudibleVolume = next;
    preferredVolume = next;
    writeStorage("volume", next);
    updateVolumeUI();
    showControls();
  }

  function setPlaybackRate(rate) {
    const next = clamp(Number(rate) || 1, 0.25, 4);
    video.playbackRate = next;
    updateSpeedUI();
    closeMenus();
    showToast(`播放速度 ${next}×`);
    showControls();
  }

  function applyQualityPreference(preference, { userInitiated = false } = {}) {
    const validPreference = preference === "auto" || preference === "1080" || preference === "720"
      ? preference
      : "auto";
    qualityPreference = validPreference;
    writeStorage("quality", validPreference);

    const targetQuality = validPreference === "auto" ? chooseAutoQuality() : validPreference;
    updateQualityUI();

    if (targetQuality === resolvedQuality && sourceReady) {
      if (userInitiated) showToast(`当前已是 ${QUALITIES[targetQuality].label}`);
      return;
    }

    const wasPlaying = !video.paused && !video.ended;
    const currentRate = video.playbackRate || 1;
    const restoreTime = sourceReady ? video.currentTime : pendingRestore?.time ?? null;
    pendingRestore = restoreTime !== null ? { time: restoreTime, play: wasPlaying, rate: currentRate } : null;
    pendingQualityToast = userInitiated;
    isSwitchingSource = true;
    sourceReady = false;
    resolvedQuality = targetQuality;
    updateQualityUI();

    stage.dataset.state = "loading";
    showStatus(hasStarted() ? "正在切换画质" : "正在载入故障现场");
    video.src = QUALITIES[targetQuality].src;
    video.load();
  }

  function handleLoadedMetadata() {
    if (Number.isFinite(video.duration) && video.duration > 0) duration = video.duration;
    timeline.max = String(duration);
    durationLabel.textContent = formatTime(duration);

    $$(".timeline-marker", timelineMarkers).forEach((marker) => {
      marker.style.left = `${(Number(marker.dataset.time) / duration) * 100}%`;
    });

    sourceReady = true;
    const restore = pendingRestore;
    pendingRestore = null;

    if (restore) {
      video.currentTime = clamp(restore.time, 0, Math.max(0, duration - 0.05));
      if (restore.rate) {
        video.playbackRate = restore.rate;
        updateSpeedUI();
      }
    } else if (pendingSeek !== null) {
      video.currentTime = clamp(pendingSeek, 0, Math.max(0, duration - 0.05));
    }
    pendingSeek = null;

    isSwitchingSource = false;
    hideStatus();

    if (!hasStarted()) {
      stage.dataset.state = "ready";
    } else if (restore?.play || !video.paused) {
      safePlay();
    } else if (stage.dataset.state === "loading") {
      stage.dataset.state = "paused";
    }

    updateProgress(video.currentTime);
    updateBuffer();

    if (pendingQualityToast) {
      pendingQualityToast = false;
      showToast(`已切换至 ${QUALITIES[resolvedQuality].label}，进度已保留`);
    }
  }

  function handleVideoError() {
    if (isSwitchingSource) return;
    sourceReady = false;
    hideStatus();
    controls.setAttribute("inert", "");
    controls.setAttribute("aria-hidden", "true");
    errorLayer.hidden = false;
    stage.dataset.state = "error";
    errorText.textContent = navigator.onLine === false
      ? "当前没有网络连接，恢复后即可继续。"
      : "资源可能未完整上传，或浏览器不支持当前编码。";
  }

  async function toggleFullscreen() {
    const active = document.fullscreenElement || document.webkitFullscreenElement;
    try {
      if (active) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else if (stage.requestFullscreen) {
        await stage.requestFullscreen();
      } else if (stage.webkitRequestFullscreen) {
        stage.webkitRequestFullscreen();
      } else if (video.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      } else {
        showToast("当前浏览器不支持网页全屏");
      }
    } catch {
      showToast("无法进入全屏，请检查浏览器权限");
    }
  }

  function syncFullscreenUI() {
    const fullscreen = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    [titleFullscreen, fullscreenButton].forEach((button) => {
      button.classList.toggle("is-fullscreen", fullscreen);
      button.setAttribute("aria-label", fullscreen ? "退出全屏" : "进入全屏");
      button.title = fullscreen ? "退出全屏 (F)" : "全屏 (F)";
    });

    if (fullscreen) {
      showControls();
    } else {
      stage.classList.remove("is-idle");
      clearIdleTimer();
    }
  }

  async function togglePictureInPicture() {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
      }
    } catch {
      showToast("当前视频状态不支持画中画");
    }
  }

  function setupMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const artwork = new URL("assets/poster.webp", window.location.href).href;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: "ERROR 408",
        artist: "故障放映室",
        album: "error408.sb3 · Web Edition",
        artwork: [
          { src: artwork, sizes: "1280x720", type: "image/webp" }
        ]
      });
      navigator.mediaSession.setActionHandler("play", () => safePlay());
      navigator.mediaSession.setActionHandler("pause", () => video.pause());
      navigator.mediaSession.setActionHandler("seekbackward", (details) => seekTo(video.currentTime - (details.seekOffset || 10)));
      navigator.mediaSession.setActionHandler("seekforward", (details) => seekTo(video.currentTime + (details.seekOffset || 10)));
      navigator.mediaSession.setActionHandler("seekto", (details) => {
        if (Number.isFinite(details.seekTime)) seekTo(details.seekTime);
      });
    } catch {
      // Media Session support is optional and varies by browser.
    }
  }

  function setupTimelinePreview() {
    const updateTip = (event) => {
      const rect = timeline.getBoundingClientRect();
      const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
      const tipPercent = clamp(ratio * 100, 3.5, 96.5);
      timelineWrap.style.setProperty("--tip-x", `${tipPercent}%`);
      timelineTip.textContent = formatTime(ratio * duration);
      timelineTip.classList.add("is-visible");
    };

    timeline.addEventListener("pointermove", updateTip);
    timeline.addEventListener("pointerdown", updateTip);
    timeline.addEventListener("pointerleave", () => timelineTip.classList.remove("is-visible"));
    timeline.addEventListener("pointercancel", () => timelineTip.classList.remove("is-visible"));
    timeline.addEventListener("input", () => seekTo(timeline.value));
    timeline.addEventListener("change", () => timelineTip.classList.remove("is-visible"));
    timeline.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
        event.preventDefault();
        event.stopPropagation();
        seekTo(video.currentTime - 1);
      } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        seekTo(video.currentTime + 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        seekTo(0);
      } else if (event.key === "End") {
        event.preventDefault();
        seekTo(Math.max(0, duration - 0.1));
      }
    });
  }

  function setupMenus() {
    menus.forEach(({ button, menu }) => {
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleMenu(button, menu);
      });

      menu.addEventListener("click", (event) => {
        event.stopPropagation();
      });

      menu.addEventListener("keydown", (event) => {
        const items = $$("button", menu);
        const currentIndex = items.indexOf(document.activeElement);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const step = event.key === "ArrowDown" ? 1 : -1;
          const nextIndex = (currentIndex + step + items.length) % items.length;
          items[nextIndex].focus();
        } else if (event.key === "Home") {
          event.preventDefault();
          items[0].focus();
        } else if (event.key === "End") {
          event.preventDefault();
          items[items.length - 1].focus();
        } else if (event.key === "Escape") {
          event.preventDefault();
          closeMenus({ restoreFocus: true });
        } else if (event.key === "Tab") {
          closeMenus();
        }
      });
    });

    document.addEventListener("click", (event) => {
      if (!event.target.closest(".menu-anchor")) closeMenus();
    });

    $$("button[data-rate]", speedMenu).forEach((button) => {
      button.addEventListener("click", () => setPlaybackRate(button.dataset.rate));
    });

    $$("button[data-quality]", qualityMenu).forEach((button) => {
      button.addEventListener("click", () => {
        applyQualityPreference(button.dataset.quality, { userInitiated: true });
        closeMenus();
      });
    });
  }

  function setupKeyboard() {
    document.addEventListener("keydown", (event) => {
      const target = event.target;
      const tag = target.tagName;
      const textEntry = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;

      if (event.key === "Escape") {
        if (anyMenuOpen()) {
          closeMenus({ restoreFocus: true });
          return;
        }
      }

      if (event.ctrlKey || event.metaKey || event.altKey || textEntry) return;
      if (tag === "BUTTON" && (event.code === "Space" || event.code === "Enter")) return;

      let handled = true;
      if (event.code === "Space" || event.code === "KeyK") {
        togglePlayback();
      } else if (event.code === "ArrowLeft") {
        seekTo(video.currentTime - 5);
      } else if (event.code === "ArrowRight") {
        seekTo(video.currentTime + 5);
      } else if (event.code === "KeyJ") {
        seekTo(video.currentTime - 10);
      } else if (event.code === "KeyL") {
        seekTo(video.currentTime + 10);
      } else if (event.code === "KeyM") {
        toggleMute();
      } else if (event.code === "KeyF") {
        toggleFullscreen();
      } else if (event.code === "KeyR") {
        restartPlayback();
      } else if (event.code === "ArrowUp") {
        changeVolume(video.volume + 0.05);
      } else if (event.code === "ArrowDown") {
        changeVolume(video.volume - 0.05);
      } else if (/^Digit[0-9]$/.test(event.code)) {
        const digit = Number(event.code.slice(-1));
        seekTo(duration * (digit === 0 ? 0 : digit / 10));
      } else {
        handled = false;
      }

      if (handled) {
        event.preventDefault();
        showControls();
      }
    });
  }

  function initializePlayer() {
    const initialVolume = typeof preferredVolume === "number" ? clamp(preferredVolume, 0, 1) : 0.8;
    video.volume = initialVolume;
    video.muted = initialVolume === 0;
    volumeSlider.value = String(initialVolume);
    updateVolumeUI();
    updateSpeedUI();

    if (!document.pictureInPictureEnabled || typeof video.requestPictureInPicture !== "function") {
      pipButton.hidden = true;
    }

    renderChapters();
    setActiveChapter(0);
    updateProgress(0);
    setupTimelinePreview();
    setupMenus();
    setupKeyboard();
    setupMediaSession();

    startButton.addEventListener("click", () => {
      if (pendingSeek === null && video.currentTime > duration - 1) video.currentTime = 0;
      safePlay();
    });
    playButton.addEventListener("click", togglePlayback);
    video.addEventListener("click", togglePlayback);
    video.addEventListener("dblclick", toggleFullscreen);
    replayButton.addEventListener("click", () => restartPlayback());
    rewindButton.addEventListener("click", () => restartPlayback({ play: false }));
    retryButton.addEventListener("click", () => {
      errorLayer.hidden = true;
      applyQualityPreference(qualityPreference, { userInitiated: false });
      safePlay();
    });
    titleRestart.addEventListener("click", () => restartPlayback());
    titleFullscreen.addEventListener("click", toggleFullscreen);
    fullscreenButton.addEventListener("click", toggleFullscreen);
    pipButton.addEventListener("click", togglePictureInPicture);
    muteButton.addEventListener("click", toggleMute);
    volumeSlider.addEventListener("input", () => changeVolume(volumeSlider.value));
    timeline.addEventListener("pointerup", () => showControls());

    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("durationchange", () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        duration = video.duration;
        updateProgress(video.currentTime);
      }
    });
    video.addEventListener("timeupdate", () => {
      updateProgress(video.currentTime);
      if (!video.paused) updateBuffer();
    });
    video.addEventListener("progress", updateBuffer);
    video.addEventListener("seeking", () => updateProgress(video.currentTime));
    video.addEventListener("seeked", () => {
      updateProgress(video.currentTime);
      updateBuffer();
    });
    video.addEventListener("waiting", () => {
      if (hasStarted()) showStatus("正在缓冲…");
    });
    video.addEventListener("playing", () => {
      stage.classList.add("has-started");
      stage.dataset.state = "playing";
      controls.removeAttribute("inert");
      controls.removeAttribute("aria-hidden");
      endLayer.hidden = true;
      errorLayer.hidden = true;
      hideStatus();
      updateProgress(video.currentTime);
      scheduleIdle();
    });
    video.addEventListener("canplay", () => {
      if (!isSwitchingSource) hideStatus();
    });
    video.addEventListener("pause", () => {
      if (isSwitchingSource || video.ended) return;
      if (hasStarted()) stage.dataset.state = "paused";
      clearIdleTimer();
      stage.classList.remove("is-idle");
    });
    video.addEventListener("ended", () => {
      stage.dataset.state = "ended";
      controls.setAttribute("inert", "");
      controls.setAttribute("aria-hidden", "true");
      endLayer.hidden = false;
      clearIdleTimer();
      stage.classList.remove("is-idle");
      updateProgress(duration);
    });
    video.addEventListener("ratechange", updateSpeedUI);
    video.addEventListener("volumechange", updateVolumeUI);
    video.addEventListener("error", handleVideoError);
    video.addEventListener("webkitbeginfullscreen", () => {
      [titleFullscreen, fullscreenButton].forEach((button) => button.classList.add("is-fullscreen"));
    });
    video.addEventListener("webkitendfullscreen", syncFullscreenUI);

    document.addEventListener("fullscreenchange", syncFullscreenUI);
    document.addEventListener("webkitfullscreenchange", syncFullscreenUI);

    stage.addEventListener("pointermove", showControls);
    stage.addEventListener("pointerdown", showControls);
    stage.addEventListener("pointerleave", () => {
      if (!video.paused) scheduleIdle();
    });

    controls.addEventListener("click", () => showControls());

    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (connection && typeof connection.addEventListener === "function") {
      connection.addEventListener("change", () => {
        if (qualityPreference === "auto" && !isSwitchingSource) {
          const target = chooseAutoQuality();
          if (target !== resolvedQuality) applyQualityPreference("auto");
        }
      });
    }

    applyQualityPreference(qualityPreference, { userInitiated: false });
  }

  initializePlayer();
})();
