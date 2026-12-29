document.addEventListener("DOMContentLoaded", function () {
  const sections = document.querySelectorAll("section");
  const navLinks = document.querySelectorAll(".floating-navbar a");

  //Nav bar scroll listener

  function getCurrentSectionId() {
    let scrollPos = window.scrollY + window.innerHeight / 3;

    for (let section of sections) {
      const top = section.offsetTop;
      const bottom = top + section.offsetHeight;

      if (scrollPos >= top && scrollPos < bottom) {
        return section.id;
      }
    }

    return null;
  }

  function onScroll() {
    const currentSectionId = getCurrentSectionId();

    navLinks.forEach(link => {
      const dataTargets = link.getAttribute("data-targets");

      // If data-targets is present, split and check
      if (dataTargets) {
        const targets = dataTargets.split(",");
        if (targets.includes(currentSectionId)) {
          link.classList.add("active");
        } else {
          link.classList.remove("active");
        }
      }
      else {
        // Fallback to href-based matching
        const href = link.getAttribute("href");
        const targetId = href.startsWith("#") ? href.slice(1) : null;

        if (targetId === currentSectionId) {
          link.classList.add("active");
        }
        else {
          link.classList.remove("active");
        }
      }
    });
  }

  window.addEventListener("scroll", onScroll);
  onScroll(); // run on page load

  // AI chat glow

  const glow = document.querySelector('.home-chat-border-wrapper .chat-bar-glow');

  // Intro glow: the chat bubble's reply reveal (see revealReply and settleGlow below), played
  // once behind the input, with the bubble's colors in every browser. Like a reply, it fades in
  // rotating (the spin starts fast and the ring's gap fills in) and swells to full strength and
  // its widest spread 18% into the bubble's 1.4s reveal, while the spin slows to rest. Unlike
  // the bubble, which settles and keeps glowing, it fades out slowly from the peak to nothing;
  // the glow is switched off after.
  const CHAT_BAR_GLOW_FADE_MS = 1600; // slow fade out after the peak

  // Its crisp 1px edge line (.chat-bar-core) is an unblurred copy that runs the same spin
  // and fade, started in the same frame so the two stay in step.
  const glowCore = document.querySelector('.home-chat-border-wrapper .chat-bar-core');

  // Plays the intro on a glow (a .chat-bar-glow) and its crisp edge line (a .chat-bar-core, if
  // any), then switches them off. Shared by the chat bar and the "Ask AI Raffy" button, which
  // passes a smaller spread (blurPeakPx). Returns how long it runs, in ms.
  function playIntroGlow(glowEl, coreEl, blurPeakPx) {
    const clip = glowEl.querySelector('.chat-glow-clip');
    const layers = coreEl ? [glowEl, coreEl] : [glowEl];
    // Restartable (the button replays it on every hover): drop a run still in progress
    clearTimeout(glowEl.introDoneTimer);
    layers.forEach((layer) => {
      layer.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      layer.classList.remove('done');
    });
    // Each spin is started here, from script, in the same moment for both layers: the bubble's
    // 6s-per-lap rotation at its fast loading speed, which settleGlow eases to rest below.
    layers.forEach((layer) => {
      const spin = layer.querySelector('.chat-glow-spin').animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        { duration: GLOW_REST_MS, iterations: Infinity }
      );
      spin.playbackRate = GLOW_LOADING_RATE;
      layer.classList.add('visible');
    });

    // Computed here, not at the top level: the bubble's constants are declared further down
    const peakMs = 0.18 * GLOW_REPLY_FLASH_MS; // the bubble's peak, ~250ms in
    const total = peakMs + CHAT_BAR_GLOW_FADE_MS;
    const fade = [
      { opacity: 0, easing: 'ease-out' },
      { opacity: GLOW_REPLY_PEAK, offset: peakMs / total, easing: 'ease-in-out' },
      { opacity: 0 },
    ];
    clip.animate(fade, { duration: total, fill: 'forwards' });
    if (coreEl) coreEl.animate(fade, { duration: total, fill: 'forwards' });

    // The bubble's spread: the steady blur widening to blurPeakPx at the peak, back by the end
    // of the reveal (7px to 12px on the chat bar)
    const steadyBlur = getComputedStyle(glowEl).filter;
    glowEl.animate(
      [
        { filter: steadyBlur, easing: 'ease-out' },
        { filter: `blur(${blurPeakPx}px)`, offset: 0.18, easing: 'ease-in-out' },
        { filter: steadyBlur },
      ],
      { duration: GLOW_REPLY_FLASH_MS }
    );

    layers.forEach((layer) => settleGlow(layer)); // the bubble's spin slowdown to rest

    glowEl.introDoneTimer = setTimeout(() => layers.forEach((layer) => layer.classList.add('done')), total + 100);
    return total;
  }

  function playChatBarGlow() {
    playIntroGlow(glow, glowCore, GLOW_REPLY_BLUR_PEAK_PX);
  }

  // Starts the intro 500ms after the page is actually on screen. The page can load, and even
  // render, while hidden: Safari preloads a site you've visited as a "Top Hit" while you're
  // still typing in the address bar (and Chrome can prerender it), and swaps it in only when
  // you press Return. Started from load alone, the short intro could be half over, or done,
  // by the time you saw it. So while the page is hidden (or prerendering) this waits for it to
  // become visible, and it checks again when the 500ms pause ends.
  let chatBarGlowStarted = false;

  function pageIsShown() {
    return document.visibilityState === 'visible' && !document.prerendering;
  }

  function startChatBarGlowWhenShown() {
    if (chatBarGlowStarted) return;
    if (!pageIsShown()) {
      const onShown = () => {
        if (!pageIsShown()) return;
        document.removeEventListener('visibilitychange', onShown);
        document.removeEventListener('prerenderingchange', onShown);
        startChatBarGlowWhenShown();
      };
      document.addEventListener('visibilitychange', onShown);
      document.addEventListener('prerenderingchange', onShown);
      return;
    }
    setTimeout(() => {
      if (chatBarGlowStarted) return;
      if (!pageIsShown()) return startChatBarGlowWhenShown(); // hidden again during the pause
      chatBarGlowStarted = true;
      playChatBarGlow();
      document.dispatchEvent(new Event('chatbarglowstart')); // the placeholder types in with it
    }, 500); // a short pause after the page appears
  }

  if (glow) {
    const target = document.querySelector('.home-chat-border-wrapper');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            
            startChatBarGlowWhenShown(); // the intro glow, once the page is on screen

            observer.unobserve(entry.target); // optional: only trigger once
          }
        });
      },
      {
        root: null, // use viewport as root
        threshold: 0, // we’ll rely on rootMargin instead
        rootMargin: '-30% 0px -30% 0px'
        // top and bottom margins shrink the "trigger zone" to the center 10% of the screen
      }
    );
    observer.observe(target);
  }

  // Setup AI chat response UI

  const inputWrapper = document.querySelector('.home-chat-border-wrapper');

  // create overlay container if not exists
  let overlayContainer = inputWrapper.querySelector('#chat-overlay-container');
  if (!overlayContainer) {
    overlayContainer = document.createElement('div');
    overlayContainer.id = 'chat-overlay-container';
    inputWrapper.appendChild(overlayContainer);
  }

  // ChatGPT integration
  // Elements
  const userInput = document.getElementById("user-input");
  const sendBtn = document.getElementById("send-btn");

  // Notification sound played when a text reply (not the loading dots) appears.
  // Played through Web Audio rather than an <audio> element: the file is decoded into memory
  // up front, so it starts right away at the exact offset. An <audio> element has to wake up
  // and seek after the wait for a reply, which made the sound land late in Safari and choke
  // on phones.
  const REPLY_SOUND_URL = "audio/ai-raffy-notification.mp3";

  // The file opens with 0.3s of silence before a sharp hit (at 0.30s). Skip it so the hit comes
  // right as the sound starts (0 and 0.1s also tried).
  const REPLY_SOUND_START_S = 0.29;

  // The ding lands once the reply bubble has fully floated up: .chat-overlay.reply-in's
  // fadeUpNew is 0.35s in styles/index.css. Scheduled on the audio clock, so it's exact.
  const REPLY_SOUND_DELAY_S = 0.35;

  // How long a reply waits for a paused audio context to wake before skipping its sound
  const REPLY_SOUND_WAKE_LIMIT_MS = 300;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = AudioCtx ? new AudioCtx() : null;
  let replySoundBuffer = null;
  let replySoundSource = null;

  if (audioCtx) {
    fetch(REPLY_SOUND_URL)
      .then((res) => res.arrayBuffer())
      // Callback form of decodeAudioData for older Safari, which has no promise version
      .then((data) => new Promise((resolve, reject) => audioCtx.decodeAudioData(data, resolve, reject)))
      .then((buffer) => { replySoundBuffer = buffer; })
      .catch(() => {});
  }

  // delayS: how long from now until the hit should land
  function startReplySound(delayS) {
    // Restart rather than overlap if a previous reply's sound is still playing
    if (replySoundSource) replySoundSource.stop();
    replySoundSource = audioCtx.createBufferSource();
    replySoundSource.buffer = replySoundBuffer;
    replySoundSource.connect(audioCtx.destination);
    replySoundSource.start(audioCtx.currentTime + Math.max(0, delayS), REPLY_SOUND_START_S);
  }

  function playReplySound() {
    if (!audioCtx || !replySoundBuffer) return;
    if (audioCtx.state === "running") {
      startReplySound(REPLY_SOUND_DELAY_S);
      return;
    }

    // Never start a sound on a paused context: Safari holds it until the context next resumes
    // (the next send), so it played late, back to back with the next reply's sound. Try to wake
    // the context instead, and skip the sound if that doesn't happen quickly. Outside a user
    // gesture, resume() can stay pending until the next one, so the time check matters.
    const requestedAt = performance.now();
    audioCtx.resume()
      .then(() => {
        const wokeAfterMs = performance.now() - requestedAt;
        if (audioCtx.state === "running" && wokeAfterMs <= REPLY_SOUND_WAKE_LIMIT_MS) {
          // Count the wake time against the delay, so the hit still lands at the end of the float-up
          startReplySound(REPLY_SOUND_DELAY_S - wokeAfterMs / 1000);
        }
      })
      .catch(() => {});
  }

  // Browsers keep an AudioContext suspended until a user gesture resumes it. Resume it here,
  // inside the send click/keydown, so the reply sound can play whenever the response arrives.
  // Doing it on every send also recovers a context Safari suspended or interrupted in between.
  // The silent one-sample buffer is for older iOS Safari, which also wants a sound started
  // during the gesture before it will play any later.
  function unlockReplySound() {
    if (!audioCtx) return;
    if (audioCtx.state !== "running") audioCtx.resume().catch(() => {});
    const silent = audioCtx.createBufferSource();
    silent.buffer = audioCtx.createBuffer(1, 1, audioCtx.sampleRate);
    silent.connect(audioCtx.destination);
    silent.start(0);
  }

  // Hero overlay switches to a frosted dark layer while a chat bubble is showing
  const heroOverlay = inputWrapper.closest('.home-overlay');

  function setHeroChatActive(active) {
    if (heroOverlay) heroOverlay.classList.toggle('chat-active', active);
    // Freezes the hero's aurora while the chat has the focus (see the aurora code below)
    document.dispatchEvent(new CustomEvent('herochatchange', { detail: { active } }));
  }

  // Fade a bubble down and out and drop the frosted layer behind it. Shared by the close
  // button (on a reply) and the stop button (while loading), so both leave the same way.
  function hideBubble(bubble) {
    // Only the hero's chat has the frosted layer (the "Ask AI Raffy" bubbles have none)
    if (overlayContainer.contains(bubble)) setHeroChatActive(false);
    bubble.classList.remove("reply-in"); // let a still-running reply fade-up yield to the fade-down
    bubble.classList.add("hide");

    // Remove once the bubble's own fade-down finishes. transitionend also bubbles up from
    // the glow's ring fade-in (0.9s after a reply), which would otherwise cut the fade short
    // if the bubble is closed soon after the reply lands. The timeout covers a slide that
    // never runs.
    const onEnd = (e) => {
      if (e.target !== bubble) return;
      bubble.removeEventListener("transitionend", onEnd);
      bubble.remove();
    };
    bubble.addEventListener("transitionend", onEnd);
    setTimeout(() => bubble.remove(), 450);
  }

  // Glow spin. The CSS animation rests at 6s per rotation (.chat-glow-spin in styles/index.css).
  // While loading it runs faster through playbackRate and eases back to rest when the reply
  // lands. Changing playbackRate, unlike changing animation-duration, keeps the glow at its
  // current angle, so it never snaps.
  const GLOW_REST_MS = 6000;   // .chat-glow-spin animation-duration in styles/index.css
  const DOTS_CYCLE_MS = 1400;  // .typing .dot blink duration in styles/index.css

  // Loading pace: two glow laps per dot cycle (0.7s per lap). A whole-number ratio keeps the
  // two locked together instead of drifting. The loading bubble is a circle, so the glow moves
  // at an even speed all the way around. The two laps in a cycle meet the dots at different
  // moments (one as they ripple, one as they rest), so the glow also breathes with the dots
  // (see .chat-glow-clip in styles/index.css) to make each pass look intended. (One lap per
  // cycle, 1.4s, and one per two cycles, 2.8s, were tried too.)
  const GLOW_LOADING_MS = DOTS_CYCLE_MS / 2;
  const GLOW_LOADING_RATE = GLOW_REST_MS / GLOW_LOADING_MS;
  const GLOW_SETTLE_MS = 900;

  // Opening swell when a reply lands: the glow rises to GLOW_REPLY_PEAK about 18% of the way in
  // (1 is full opacity, the most there is: 25% above the steady 0.8), then fades back down to
  // steady over the rest. It starts from wherever the loading breathing is, so nothing snaps.
  const GLOW_REPLY_PEAK = 1;
  const GLOW_REPLY_FLASH_MS = 1400;
  // The swell also spreads the glow outward: its blur grows from the steady 7px to this at the
  // same moment, then back, so the halo reaches further as it brightens. The blur always
  // starts and ends at the constant steady value, so this is smooth wherever loading stopped.
  // The glow's transparent margin (.chat-glow in styles/index.css) is sized to 2x this, so
  // the wider blur still fades out inside its own box.
  const GLOW_REPLY_BLUR_PEAK_PX = 12;

  // Phase lock with the typing dots. Both animations start together. The dots sit centered in
  // the bubble and ripple left to right, and along the top edge the glow also moves left to
  // right, so start the spin at the angle that puts the arc's white peak straight above the
  // dots (12 o'clock) at the ripple's peak: the brightest part of the glow passes over them in
  // the same direction as the ripple, on every lap (so twice per dot cycle).
  // The ripple's peak is when the three dots are brightest together (the sum of their
  // opacities), 630ms into the cycle. That's earlier than the middle dot's own peak (760ms)
  // because the blink's default `ease` curve rises fast. Aiming at the middle dot's peak put the
  // white ~70deg past the dots by the time the ripple peaked.
  const GLOW_WHITE_DEG = 0.69 * 360; // white stop (69%) in .chat-glow-arc
  const DOTS_ABOVE_DEG = 0;          // 12 o'clock, straight above the centered dots
  const RIPPLE_PEAK_MS = 630;        // keep in step with the 45% peak of chat-glow-breathe in styles/index.css
  const GLOW_LOADING_PHASE =
    ((((DOTS_ABOVE_DEG - GLOW_WHITE_DEG - (360 * RIPPLE_PEAK_MS) / GLOW_LOADING_MS) % 360) + 360) % 360) / 360;

  function getGlowSpin(bubble) {
    const spin = bubble.querySelector(".chat-glow-spin");
    return spin && spin.getAnimations ? spin.getAnimations()[0] : null;
  }

  // Waits for the spin to actually be running first (its ready promise). This changes the speed
  // every frame, and in Chromium each change made while a just-started animation is still
  // pending restarts its wait, so a spin started right before this (the chat bar intro)
  // could stay frozen at 0 through the whole slowdown.
  function settleGlow(bubble) {
    const anim = getGlowSpin(bubble);
    if (!anim) return;
    anim.ready.then(() => {
      const from = anim.playbackRate;
      const start = performance.now();
      function step(now) {
        const t = Math.min(1, (now - start) / GLOW_SETTLE_MS);
        const eased = 1 - Math.pow(1 - t, 3);
        anim.playbackRate = from + (1 - from) * eased;
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  // Opening swell of a glow (a reply landing, or the skills modal opening): from fromOpacity up
  // to GLOW_REPLY_PEAK, then back down to steady, with the blur spreading and narrowing in step.
  // When it ends the clip is back on its CSS opacity, which equals the last keyframe, so there's
  // no jump.
  function swellGlow(container, fromOpacity) {
    const glowClip = container.querySelector(".chat-glow-clip");
    if (!glowClip || !glowClip.animate) return;
    const steady = getComputedStyle(glowClip).opacity; // the CSS value (any breathing must be gone)
    glowClip.animate(
      [
        { opacity: fromOpacity, easing: "ease-out" },
        { opacity: GLOW_REPLY_PEAK, offset: 0.18, easing: "ease-in-out" },
        { opacity: steady },
      ],
      { duration: GLOW_REPLY_FLASH_MS }
    );

    // Spread: the same shape and timing on the blur radius, so the halo widens as it brightens.
    // Loading never changes the blur, so this always starts from the same steady value.
    const glowWrapper = container.querySelector(".chat-glow");
    if (glowWrapper) {
      const steadyBlur = getComputedStyle(glowWrapper).filter; // e.g. "blur(7px)"
      glowWrapper.animate(
        [
          { filter: steadyBlur, easing: "ease-out" },
          { filter: `blur(${GLOW_REPLY_BLUR_PEAK_PX}px)`, offset: 0.18, easing: "ease-in-out" },
          { filter: steadyBlur },
        ],
        { duration: GLOW_REPLY_FLASH_MS }
      );
    }
  }

  // Function to add AI message bubble
  // container: where the bubble goes, the hero's chat by default, or the "Ask AI Raffy"
  // layer under the navbar (askContainer), which has no frosted layer
  function addAIBubble(message, isLoading = false, container = overlayContainer) {
    if (!container) return null; // return null if no container
    container.innerHTML = "";
    if (container === overlayContainer) setHeroChatActive(true);

    const bubble = document.createElement("div");
    bubble.className = "chat-overlay" + (isLoading ? " loading" : "");

    // Animated glow behind the bubble (see the .chat-glow comment in styles/index.css)
    const glow = document.createElement("div");
    glow.className = "chat-glow";
    glow.setAttribute("aria-hidden", "true");
    glow.innerHTML =
      '<div class="chat-glow-clip"><div class="chat-glow-spin"><div class="chat-glow-arc"></div><div class="chat-glow-color"></div></div></div>';
    bubble.appendChild(glow);

    // Create message container
    const textElem = document.createElement("div");
    textElem.className = "chat-text";

    if (isLoading) {
      // typing animation
      textElem.innerHTML = `<span class="typing">
        <span class="dot"></span>
        <span class="dot"></span>
        <span class="dot"></span>
      </span>`;
    } else {
      textElem.textContent = message;
    }
    bubble.appendChild(textElem);

    // Close button. The label gives screen readers "Close" instead of "times" for the ×.
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "chat-close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "×";
    bubble.appendChild(closeBtn);

    // Close fade-out. The button disappears with the bubble, so a keyboard user's focus goes
    // back to the chat input. Mouse and touch closes leave focus alone, so a tap doesn't pop
    // up the phone keyboard.
    closeBtn.addEventListener("click", () => {
      const fromKeyboard = closeBtn.matches(":focus-visible");
      hideBubble(bubble);
      if (fromKeyboard) userInput.focus();
    });

    container.appendChild(bubble);

    if (isLoading) {
      const spinAnim = getGlowSpin(bubble);
      if (spinAnim) {
        spinAnim.playbackRate = GLOW_LOADING_RATE;
        spinAnim.currentTime = GLOW_LOADING_PHASE * GLOW_REST_MS;
      }
    }

    // Trigger fade-in
    requestAnimationFrame(() => bubble.classList.add("show"));

    return bubble;
  }

  // Render the ✦ "AI Raffy" header followed by the message text (the ✦ was the memoji)
  function setAIMessageContent(textElem, message, fromAI) {
    textElem.innerHTML = "";

    const header = document.createElement("div");
    header.className = "chat-header";

    const mark = document.createElement("h3");
    mark.className = "chat-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "✦";

    const name = document.createElement("span");
    name.className = "chat-name";
    name.textContent = "AI Raffy";

    header.appendChild(mark);
    header.appendChild(name);

    textElem.appendChild(header);
    textElem.appendChild(document.createTextNode(message));

    const actions = replyActions(message);
    if (actions.length) {
      const row = document.createElement("div");
      row.className = "chat-actions";
      // Where the copy buttons tell screen readers "Copied" (outside the buttons, so it
      // doesn't become part of their names)
      const status = document.createElement("span");
      status.className = "visually-hidden";
      status.setAttribute("role", "status");
      actions.forEach(({ label, href, copy }) => {
        if (copy) {
          row.appendChild(copyButton(label, copy, status));
          return;
        }
        const link = document.createElement("a");
        link.className = "chat-action";
        link.href = href;
        link.textContent = label;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        row.appendChild(link);
      });
      row.appendChild(status);
      textElem.appendChild(row);
    }

    // Not under the site's own "can't connect" message
    if (fromAI) {
      const note = document.createElement("p");
      note.className = "chat-note";
      note.textContent = "AI Raffy can make mistakes. Check info with human Raffy.";
      textElem.appendChild(note);
    }
  }

  // iOS Safari only shows :active (the reply actions' and ×'s pressed state) on a page that
  // listens for touchstart
  document.addEventListener("touchstart", () => {}, { passive: true });

  // A reply action that copies contact details to the clipboard. Its label crossfades to
  // "Copied" for a moment, then back. Both labels sit in the same spot (.chat-action-copy in
  // styles/index.css), so the button keeps the longer label's size throughout. Screen readers
  // keep the button's name ("Copy number") and hear "Copied" from a hidden status message.
  const COPIED_LABEL_MS = 1600;

  function copyButton(label, value, status) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chat-action chat-action-copy";

    const idle = document.createElement("span");
    idle.textContent = label;
    const done = document.createElement("span");
    done.className = "chat-action-copied";
    done.textContent = "Copied";
    done.setAttribute("aria-hidden", "true");
    btn.append(idle, done);

    let resetTimer = null;
    const setCopied = (copied) => {
      btn.classList.toggle("is-copied", copied);
      status.textContent = copied ? "Copied" : "";
    };
    btn.addEventListener("click", async () => {
      if (!(await copyText(value))) return;
      setCopied(true);
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => setCopied(false), COPIED_LABEL_MS);
    });
    return btn;
  }

  // The Clipboard API needs a secure page (https or localhost); on a LAN address while testing
  // on a phone, fall back to the older copy command.
  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      const field = document.createElement("textarea");
      field.value = value;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      const ok = document.execCommand("copy");
      field.remove();
      return ok;
    }
  }

  // Up to two buttons under a reply, picked from what the reply talks about. Only actions that
  // do something (open a project or LinkedIn, copy an email or a phone number), never a scroll
  // within the page, and only when the reply points the reader there: a project the reply is
  // about (one or two of them, not an overview naming several), contact details it gives, or
  // LinkedIn when it brings it up. Links come from the page itself (the project cards and the
  // Contact section), so a button always matches the card. In order of first mention in the
  // reply.
  const MAX_REPLY_ACTIONS = 2;
  const MAX_PROJECTS_FOR_ACTIONS = 2; // an overview names more than this: no project buttons

  // Button labels and the short names a reply might use, by project card title. Never a
  // bare "Globe" (the company), "Xbox" or "Twitch": those come up outside the studies.
  const PROJECT_ACTIONS = {
    "Manrattan": { label: "See Manrattan" },
    "Globe Design Study": { label: "See Globe Study", aliases: ["Globe study"] },
    "NYU Jobs Portal Prototype": { label: "See NYU Portal", aliases: ["NYU Jobs Portal", "NYU Jobs", "NYU portal", "jobs portal"] },
    "Xbox Design Study": { label: "See Xbox Study", aliases: ["Xbox study"] },
    "Twitch Design Study": { label: "See Twitch Study", aliases: ["Twitch study"] },
    "My Job Board": { label: "See Job Board", aliases: ["job board"] },
  };

  // A phone number as AI Raffy writes it: always "+1 (XXX) XXX-XXXX" (its reference file allows
  // only Raffy's number, in exactly this format). Matching the format keeps year ranges
  // ("2019-2023") from getting a button without putting the number in the page's code.
  // (Any long run of digits, then the number itself stored here, were tried.)
  //const PHONE_FORMAT = /\+1 \(\d{3}\) \d{3}-\d{4}/;

  // A reply that talks about booking a call or meeting gets a button to the calendar link.
  const BOOKING_URL = "https://calendar.app.google/d1XBb6AurgZmydEG9";
  const BOOKING_INTENT = /\b(book(ing)?|schedule|scheduling)\b.{0,20}\b(call|meeting|time|chat)\b|\b(call|meeting|chat)\b.{0,20}\b(with raffy|with me)\b|\bcalendar\b|\bintro call\b/i;

  //Email
  const CONTACT_EMAIL = "rao@raffyorbe.com";

  function replyActions(message) {
    if (!message) return [];
    const text = message.toLowerCase();
    const found = []; // { at, label, href } or { at, label, copy }

    // Projects, by card title or a short name for it
    const projects = [];
    document.querySelectorAll(".project-card .card-link").forEach((link) => {
      const title = link.textContent.trim();
      const { label = `See ${title}`, aliases = [] } = PROJECT_ACTIONS[title] || {};
      const names = [title, ...aliases].map((n) => n.toLowerCase());
      const at = Math.min(...names.map((n) => text.indexOf(n)).filter((i) => i >= 0));
      if (Number.isFinite(at)) projects.push({ at, label, href: link.href });
    });
    if (projects.length <= MAX_PROJECTS_FOR_ACTIONS) found.push(...projects);

    // Contact details the reply gives: the email address (the Contact section's) and the
    // phone number (PHONE_FORMAT) are copied, and a LinkedIn mention opens LinkedIn.
    // (Write email, a mailto:, was the first email action.)
    const contact = document.querySelector("#contact");
    const emailAt = text.indexOf(CONTACT_EMAIL.toLowerCase());
    if (emailAt >= 0) found.push({ at: emailAt, label: "Copy email", copy: CONTACT_EMAIL });
    // const phone = message.match(PHONE_FORMAT);
    // if (phone) found.push({ at: phone.index, label: "Copy number", copy: phone[0] });

    const bookingAt = message.search(BOOKING_INTENT);
    if (bookingAt >= 0) found.push({ at: bookingAt, label: "Book a call", href: BOOKING_URL });

    const linkedin = contact?.querySelector('a[href*="linkedin.com"]');
    const linkedinAt = text.indexOf("linkedin");
    if (linkedin && linkedinAt >= 0) found.push({ at: linkedinAt, label: "Connect on LinkedIn", href: linkedin.href });

    return found.sort((a, b) => a.at - b.at).slice(0, MAX_REPLY_ACTIONS);
  }

  // Swap the loading dots for the reply: the whole bubble, text included, fades up as one.
  // The glow keeps going, with its ring fading in and its speed easing down (settleGlow).
  function revealReply(bubble, message, { fromAI = true } = {}) {
    const textElem = bubble.querySelector(".chat-text");

    // While loading, the glow breathes (its clip's opacity is animated). Note where it is now,
    // so the opening swell below starts from there instead of snapping when that ends.
    const glowClip = bubble.querySelector(".chat-glow-clip");
    const breathingOpacity = glowClip ? getComputedStyle(glowClip).opacity : null;

    if (textElem) setAIMessageContent(textElem, message, fromAI);

    // Whole-bubble fade-up (.chat-overlay.reply-in in styles/index.css). animationend also
    // bubbles up from the glow's own animations, so only react to the bubble's.
    bubble.classList.add("reply-in");
    bubble.addEventListener("animationend", function onEnd(e) {
      if (e.target !== bubble) return;
      bubble.removeEventListener("animationend", onEnd);
      bubble.classList.remove("reply-in");
    });

    bubble.classList.remove("loading");

    // Opening swell: from where the breathing was, up to a bit brighter than steady, then back
    // down to steady, alongside the ring fading in and the speed easing down.
    if (glowClip) swellGlow(bubble, breathingOpacity);

    settleGlow(bubble);
  }

  // Remove loading bubble
  function removeLoadingBubble() {
    const loading = overlayContainer.querySelector(".chat-overlay.loading");
    if (loading) {
      loading.remove();
      setHeroChatActive(false);
    }
  }

  // The chat request currently in flight, if any ({ controller, bubble }). While it exists the
  // send button acts as a stop button.
  let pendingRequest = null;

  const starterPrompts = document.querySelectorAll(".starter-prompt");

  function setSendButtonMode(isStop) {
    sendBtn.classList.toggle("is-stop", isStop);
    sendBtn.setAttribute("aria-label", isStop ? "Stop" : "Send");
    starterPrompts.forEach((btn) => { btn.disabled = isStop; }); // one question at a time
  }

  // Stop button: cancel the API request and fade the loading bubble out like a close. Nothing
  // is shown in reply (sendMessage's catch sees the abort and stays quiet).
  function stopRequest() {
    if (!pendingRequest) return;
    const { controller, bubble } = pendingRequest;
    controller.abort();
    hideBubble(bubble);
  }

  // Only one chat shows at a time: an "Ask AI Raffy" question (askAI) closes the hero's chat,
  // stopping a reply that's still loading or fading out one that's showing. The stopped
  // message stays in the input, but focus stays put rather than jumping back to the hero.
  function closeHeroChat() {
    if (pendingRequest) {
      pendingRequest.handedOff = true;
      stopRequest();
    }
    const reply = overlayContainer.querySelector(".chat-overlay:not(.hide)");
    if (reply) hideBubble(reply);
  }

  // Send message. A starter prompt passes refocus: false on touch screens, where focusing the
  // input afterwards could open the keyboard over the reply.
  async function sendMessage({ refocus = true } = {}) {
    if (pendingRequest) return;

    const message = userInput.value.trim();
    if (!message) return;

    closeAskChat(); // one chat at a time

    // The input locks while the reply loads; the send button stays live as the stop button
    userInput.disabled = true;

    // Unlock audio playback now, while still inside the user gesture
    unlockReplySound();

    // Show loading bubble
    const bubble = addAIBubble("", true);
    const controller = new AbortController();
    pendingRequest = { controller, bubble };
    setSendButtonMode(true);

    // Bring the chat back front and center: on mobile the keyboard often scrolls the page down,
    // and disabling the input above dismisses it, so glide back to the top as the bubble appears
    window.scrollTo({ top: 0, behavior: "smooth" });

    let stopped = false;

    try {
      const response = await fetch("https://raffyorbe-github-io.onrender.com/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
        signal: controller.signal,
      });

      const data = await response.json();
      const aiMessage = data.choices?.[0]?.message?.content || "I'm having trouble answering right now. Try again in a bit.";

      revealReply(bubble, aiMessage);
      playReplySound();
    }

    catch (error) {
      if (error.name === "AbortError") {
        // Stopped by the user: no reply, no error message, no sound
        stopped = true;
      } else {
        revealReply(bubble, "I can't connect to the server right now. Try again in a bit.", { fromAI: false });
        playReplySound();

        console.error(error);
      }
    }

    finally {
      const handedOff = pendingRequest.handedOff; // stopped by an "Ask AI Raffy" question
      pendingRequest = null;
      setSendButtonMode(false);
      userInput.disabled = false;
      // A stopped message stays in the input so it can be edited and sent again
      if (!stopped) userInput.value = "";
      // Focus stays in the input (moving it to the reply's × on arrival was tried and dropped
      // as distracting). Esc closes the reply, and Tab reaches its ×.
      if (!handedOff && refocus) userInput.focus();
      else showPlaceholder(); // nothing focused: bring the placeholder back if the input is empty
    }

  }

  // Placeholder change
  const input = document.getElementById("user-input");
  const placeholderEl = document.getElementById("placeholder");

  const placeholders = [
    "Hello, world!",
    "Ask me anything",
    "Ask me how I manage IT systems",
    "Ask me what I've automated",
    "Ask me about my work's impact",
    "Ask me about my projects",
    "Ask me what managers say about me"
  ];

  // Each line types out: one span per letter, each flashing in with the chat glow's colors and
  // cooling to the placeholder gray (placeholder-letter in styles/index.css), started TYPE_MS
  // after the one before. A line holds once typed, fades out, and the next one types in. The
  // first line types in with the chat bar's intro glow.
  const TYPE_MS = 35;       // ms between letters
  const LETTER_GLOW = 700;  // ms of each letter's flash, keep in step with .placeholder span
  const HOLD_MS = 1800;     // ms a fully typed line stays before fading out
  const FADE_MS = 400;      // .placeholder's opacity transition

  let index = 0;

  function typePlaceholder(text) {
    placeholderEl.replaceChildren(...[...text].map((ch, i) => {
      const letter = document.createElement("span");
      letter.textContent = ch;
      letter.style.animationDelay = `${i * TYPE_MS}ms`;
      return letter;
    }));
    setTimeout(rotatePlaceholder, text.length * TYPE_MS + LETTER_GLOW + HOLD_MS);
  }

  function hidePlaceholder() {
    placeholderEl.classList.add("hidden");
  }

  function showPlaceholder() {
    if (input.value === "") {
      placeholderEl.classList.remove("hidden");
    }
  }

  input.addEventListener("focus", hidePlaceholder);
  input.addEventListener("blur", showPlaceholder);

  // Phones: leaving the chat bar (the keyboard closes) glides back to the top, as sending a
  // message does, since the keyboard often leaves the page scrolled down. Except when the bar
  // was left for the nav bar: that's deliberate navigation, so its own jump always wins. A
  // touch on the nav bar is noted as it lands, before the input's blur.
  if (window.matchMedia("(hover: none)").matches) {
    let navTouchedAt = 0;
    const navBar = document.querySelector(".floating-navbar");
    const noteNav = () => { navTouchedAt = performance.now(); };
    if (navBar) {
      navBar.addEventListener("touchstart", noteNav, { passive: true });
      navBar.addEventListener("click", noteNav);
    }
    input.addEventListener("blur", () => {
      setTimeout(() => {
        if (performance.now() - navTouchedAt < 800) return;
        window.scrollTo({ top: 0, behavior: "smooth" });
      }, 150);
    });
  }

  // Hold the current line while something is typed in the input, and while the chat bar is
  // off screen or the tab is hidden, so the glowing type-out doesn't keep restyling unseen
  // letters while you read further down
  let placeholderOnScreen = true;
  new IntersectionObserver((entries) => {
    placeholderOnScreen = entries[0].isIntersecting;
  }).observe(placeholderEl);

  function rotatePlaceholder() {
    if (input.value !== "" || !placeholderOnScreen || document.hidden) {
      setTimeout(rotatePlaceholder, 1000);
      return;
    }
    placeholderEl.classList.add("hidden");
    setTimeout(() => {
      index = (index + 1) % placeholders.length;
      typePlaceholder(placeholders[index]);
      if (input !== document.activeElement && input.value === "") placeholderEl.classList.remove("hidden");
    }, FADE_MS);
  }

  if (chatBarGlowStarted || !glow) {
    typePlaceholder(placeholders[index]);
  } else {
    document.addEventListener("chatbarglowstart", () => typePlaceholder(placeholders[index]), { once: true });
  }

  // The input's cursor glows like a placeholder letter at its brightest. Browsers can only
  // recolor the native caret, so it's hidden (caret-color: transparent) and a glowing bar is
  // drawn at its place instead: the width of the text before the caret, measured by a hidden
  // copy of it in the input's font (canvas measureText came out a few px short in Safari),
  // less however far long text has scrolled. While the input is focused, a frame
  // loop checks for changes (typing, arrow keys, taps, and the script's own value changes,
  // which fire no events) and moves it. It holds steady while it moves and starts blinking
  // after a pause, like a native caret, and hides while text is selected.
  const inputCursor = document.createElement("span");
  inputCursor.className = "input-cursor";
  inputCursor.setAttribute("aria-hidden", "true");
  input.after(inputCursor);
  input.classList.add("custom-caret");
  const measurer = document.createElement("span");
  measurer.setAttribute("aria-hidden", "true");
  measurer.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;pointer-events:none";
  document.body.appendChild(measurer);
  let cursorRaf = null;
  let cursorKey = "";
  let cursorBlinkTimer = null;

  function placeInputCursor() {
    cursorRaf = requestAnimationFrame(placeInputCursor);
    const show = !input.disabled && input.selectionStart === input.selectionEnd;
    const key = `${show}|${input.value}|${input.selectionStart}|${input.scrollLeft}|${input.offsetWidth}`;
    if (key === cursorKey) return;
    cursorKey = key;
    inputCursor.classList.toggle("visible", show);
    if (!show) return;
    const cs = getComputedStyle(input);
    ["fontFamily", "fontSize", "fontWeight", "fontStretch", "fontVariationSettings", "letterSpacing", "wordSpacing", "textTransform"]
      .forEach((prop) => { measurer.style[prop] = cs[prop]; });
    measurer.textContent = input.value.slice(0, input.selectionStart);
    const textW = measurer.getBoundingClientRect().width;
    const left = input.offsetLeft + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    const right = input.offsetLeft + input.offsetWidth - parseFloat(cs.paddingRight);
    const x = Math.min(left + textW - input.scrollLeft, right);
    inputCursor.style.transform = `translate(${x - 1}px, -50%)`;
    inputCursor.classList.remove("blink");
    clearTimeout(cursorBlinkTimer);
    cursorBlinkTimer = setTimeout(() => inputCursor.classList.add("blink"), 500);
  }

  input.addEventListener("focus", () => {
    cursorKey = "";
    if (cursorRaf === null) placeInputCursor();
  });
  input.addEventListener("blur", () => {
    cancelAnimationFrame(cursorRaf);
    cursorRaf = null;
    clearTimeout(cursorBlinkTimer);
    inputCursor.classList.remove("visible", "blink");
  });

  // Talent model modal (#skills-dialog, opened by "View talent model"). It fades up like the chat
  // bubble, and its glow opens the way a landing reply's does: spinning at the loading pace and
  // easing down (settleGlow), the ring fading in, and the swell (swellGlow).
  //
  // Opened with show(), not showModal(): with a modal dialog open, iOS Safari paints its status
  // bar and bottom toolbar solid black instead of showing the (frosted) page under them, even
  // with no dim and the dialog clear of the screen edges (checked in the iOS 26.4 simulator).
  // So what showModal() did for free is done here: the rest of the page is made inert (no
  // clicks, and Tab stays in the modal), Esc closes it, focus moves into it and goes back to
  // the link afterwards, and it sits above the navbar (z-index in styles/index.css).
  // A fixed layer reaching the screen's edge does the same, so the dim and blur are a separate
  // in-page layer (#skills-scrim), placed over the visible area when the modal opens.
  const skillsDialog = document.getElementById("skills-dialog");
  const skillsScrim = document.getElementById("skills-scrim");
  const skillsPanel = skillsDialog.querySelector(".skills-modal");
  const skillsBody = skillsDialog.querySelector(".skills-body");
  let skillsClosing = false;
  let skillsReturnFocus = null;

  // Keeps the scrim over the visible area (200px margin above and below the view), in case the
  // page still moves while the modal is open (a scroll in progress, or a rubber-band bounce)
  function placeSkillsScrim() {
    skillsScrim.style.top = `${window.scrollY - 200}px`;
  }

  function setPageInert(inert) {
    for (const el of document.body.children) {
      if (el !== skillsDialog && el !== skillsScrim && el.tagName !== "SCRIPT") el.inert = inert;
    }
  }

  function openSkills() {
    if (skillsDialog.open) return;
    skillsReturnFocus = document.activeElement;
    skillsPanel.classList.add("glow-intro");
    placeSkillsScrim();
    window.addEventListener("scroll", placeSkillsScrim, { passive: true });
    skillsScrim.classList.add("open");
    skillsDialog.show();
    setPageInert(true);
    document.documentElement.classList.add("skills-open");
    // Focus the content (no ring) rather than the ×, which Tab reaches
    skillsBody.focus({ preventScroll: true });

    const spinAnim = getGlowSpin(skillsPanel);
    if (spinAnim) spinAnim.playbackRate = GLOW_LOADING_RATE;

    skillsPanel.getBoundingClientRect(); // lay out the hidden state first so the fade-up runs
    skillsDialog.classList.add("show");
    skillsScrim.classList.add("show");
    skillsPanel.classList.remove("glow-intro");
    swellGlow(skillsPanel, 0);
    settleGlow(skillsPanel);
  }

  function closeSkills() {
    if (!skillsDialog.open || skillsClosing) return;
    skillsClosing = true;
    skillsDialog.classList.remove("show");
    skillsScrim.classList.remove("show");

    // Close once the panel has slid down (its parts fade alongside). transitionend also
    // bubbles up from those parts, so only react to the panel's own; the timeout covers a
    // transition that never runs.
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      skillsPanel.removeEventListener("transitionend", onEnd);
      skillsDialog.close();
      skillsScrim.classList.remove("open");
      window.removeEventListener("scroll", placeSkillsScrim);
      setPageInert(false);
      document.documentElement.classList.remove("skills-open");
      skillsClosing = false;
      if (skillsReturnFocus && skillsReturnFocus.focus) skillsReturnFocus.focus({ preventScroll: true });
      skillsReturnFocus = null;
    };
    const onEnd = (e) => {
      if (e.target === skillsPanel && e.propertyName === "transform") finish();
    };
    skillsPanel.addEventListener("transitionend", onEnd);
    setTimeout(finish, 500);
  }

  document.getElementById("skills-open").addEventListener("click", openSkills);
  skillsDialog.querySelector(".skills-close").addEventListener("click", closeSkills);

  // Esc closes it (a non-modal dialog gets no "cancel" event). Tab (and Safari's Option-Tab)
  // wraps around inside the modal instead of leaving the page: the page behind is inert, so
  // otherwise each press past the last control went out to the browser, which Safari shows as a
  // highlight around the whole page (and the first press from the content, which comes after
  // the × in the markup, did that before reaching the ×).
  document.addEventListener("keydown", (e) => {
    if (!skillsDialog.open) return;
    if (e.key === "Escape") {
      closeSkills();
      return;
    }
    if (e.key !== "Tab") return;
    const stops = [...skillsDialog.querySelectorAll("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])")]
      .filter((el) => !el.disabled);
    if (!stops.length) return;
    e.preventDefault();
    const i = stops.indexOf(document.activeElement);
    const next = e.shiftKey
      ? stops[i <= 0 ? stops.length - 1 : i - 1]
      : stops[i === -1 || i === stops.length - 1 ? 0 : i + 1];
    next.focus();
  });

  // A click on the dimmed area around the panel (the dialog itself, or the scrim past its
  // edges) closes it too
  skillsDialog.addEventListener("click", (e) => {
    if (e.target === skillsDialog) closeSkills();
  });
  skillsScrim.addEventListener("click", closeSkills);






  // Event listeners
  sendBtn.addEventListener("click", () => (pendingRequest ? stopRequest() : sendMessage()));

  // Starter prompts under the chat bar: the question goes into the input and sends, exactly as
  // if it had been typed
  starterPrompts.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (pendingRequest) return;
      userInput.value = btn.textContent.trim();
      hidePlaceholder();
      sendMessage({ refocus: !window.matchMedia("(hover: none)").matches });
    });
  });

  // Esc closes a reply bubble (like its × button) and puts focus back in the chat input.
  // While loading there's no ×; the send button's stop handles that.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (skillsDialog.open) return; // that Esc closes the skills modal instead
    // An "Ask AI Raffy" reply first: it floats over everything (one still loading can't be
    // stopped, see askAI)
    const asked = askContainer.querySelector(".chat-overlay.show:not(.loading):not(.hide)");
    if (asked) {
      hideBubble(asked);
      return;
    }
    const reply = overlayContainer.querySelector(".chat-overlay.show:not(.loading):not(.hide)");
    if (!reply) return;
    hideBubble(reply);
    userInput.focus();
  });

  // "Ask AI Raffy" buttons (under the Skills and Projects links). Each sends its question
  // (data-question) to AI Raffy without leaving the section: the loading dots and the reply
  // fade in just under the navbar, with no frosted layer. Separate from the hero's chat: its
  // own request. No stop button while a reply loads (like asking Siri): the question was
  // asked on purpose, and the page can be scrolled and used meanwhile. The reply's × closes it.
  // Only one chat shows at a time, though: another question replaces it, even mid-load, and
  // sending from the hero's chat closes it (closeAskChat).
  const askContainer = document.createElement("div");
  askContainer.className = "ask-ai-chat";
  document.body.appendChild(askContainer);
  const navWrapper = document.querySelector(".home-border-wrapper");
  let askPending = null; // the AbortController of the reply while it loads

  function closeAskChat() {
    if (askPending) {
      askPending.abort();
      askPending = null;
    }
    const asked = askContainer.querySelector(".chat-overlay:not(.hide)");
    if (asked) hideBubble(asked);
  }

  // Sits 12px under the navbar, whose height changes with the screen size, and as wide as
  // the hero's chat bubbles (the chat bar's width). Measured again whenever either changes
  // size, so a bubble that's open while the window resizes or a phone rotates keeps fitting
  // the screen.
  function placeAskContainer() {
    if (navWrapper) askContainer.style.top = `${navWrapper.getBoundingClientRect().bottom + 12}px`;
    askContainer.style.width = `${overlayContainer.getBoundingClientRect().width}px`;
  }
  const askPlacer = new ResizeObserver(placeAskContainer);
  askPlacer.observe(overlayContainer);
  if (navWrapper) askPlacer.observe(navWrapper);

  async function askAI(question) {
    // One chat at a time: drop a previous question's reply that's still loading (its bubble
    // is replaced below) and close the hero's chat
    if (askPending) askPending.abort();
    closeHeroChat();

    placeAskContainer();

    // Unlock audio playback now, while still inside the click
    unlockReplySound();

    const bubble = addAIBubble("", true, askContainer);
    const controller = new AbortController();
    askPending = controller;

    try {
      const response = await fetch("https://raffyorbe-github-io.onrender.com/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question }),
        signal: controller.signal,
      });

      const data = await response.json();
      const aiMessage = data.choices?.[0]?.message?.content || "I'm having trouble answering right now. Try again in a bit.";

      revealReply(bubble, aiMessage);
      playReplySound();
    }

    catch (error) {
      if (error.name === "AbortError") return; // replaced by another chat: nothing to show
      revealReply(bubble, "I can't connect to the server right now. Try again in a bit.", { fromAI: false });
      playReplySound();
      console.error(error);
    }

    finally {
      if (askPending === controller) askPending = null;
    }
  }

  document.querySelectorAll(".ask-ai").forEach((wrap) => {
    const btn = wrap.querySelector("button");
    const askGlow = wrap.querySelector(".chat-bar-glow");
    const askCore = wrap.querySelector(".chat-bar-core");

    btn.addEventListener("click", () => askAI(btn.dataset.question));

    // The chat bar's intro glow, sized for the button (8px peak spread, the bar's is 12px),
    // replayed on each hover and on keyboard focus
    const playGlow = () => playIntroGlow(askGlow, askCore, 8);
    btn.addEventListener("mouseenter", playGlow);
    btn.addEventListener("focus", () => {
      if (btn.matches(":focus-visible")) playGlow();
    });
  });

  userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sendMessage();
    }
  });

  // Egg
  // const egg = document.getElementById("egg");
  // const eggmsg = egg.querySelector(".eggmsg");
  // const eggIcon = document.getElementById("eggIcon");

  // egg.addEventListener("click", () => {
  //   eggIcon.textContent = "🦖";
  //   eggmsg.classList.add("show");

  //   setTimeout(() => {
  //     eggmsg.classList.remove("show");
  //     eggIcon.textContent = "🥚";
  //   }, 3000);
  // });

  // Hero aurora: slow curtains of northern lights across the black hero, drawn by a WebGL
  // shader. Three curtains hang in the sky as wandering, folding lines (seen from below)
  // extruded upward, so folds, rays and perspective come out as they do in the real thing:
  // green along the lower edge, cooling into violet higher up.
  // Every page load picks a new sky: where the curtains hang, how they fold, which way and how
  // fast they drift, how bright each one is and the color balance, so no two visits match.
  // It's drawn small and scaled up (an aurora is soft anyway) at 30fps, only while the hero is
  // on screen and the tab is visible. A chat bubble freezes it under the frosted layer. Under
  // prefers-reduced-motion it's a single still frame; without WebGL the hero is plain black.
  const heroCell = document.querySelector(".home-cell");
  const auroraCanvas = heroCell && heroCell.querySelector(".home-aurora");
  const gl = auroraCanvas && auroraCanvas.getContext("webgl", { alpha: false, antialias: false, depth: false });

  if (gl) {
    const MAX_PIXELS = 100000;    // drawn size of the canvas, whatever the screen's
    const FRAME_MS = 1000 / 30;
    const rand = (min, max) => min + Math.random() * (max - min);

    // This visit's sky
    const pace = rand(0.8, 1.25);
    const sky = {
      seed: [rand(0, 200), rand(0, 200)],
      drift: (Math.random() < 0.5 ? -1 : 1) * rand(0.6, 1.2), // sideways: left or right
      hue: Math.random(),                                     // 0: mostly green, 1: more violet
      tilt: rand(-0.35, 0.35),                                // the curtains' slant
      // How far away each curtain hangs (nearer is higher on screen), and how bright it is
      place: [rand(0.62, 0.8), rand(0.95, 1.2), rand(1.5, 2)],
      strength: [rand(0.55, 1), rand(0.7, 1), rand(0.4, 0.8)]
    };

    const VERTEX = "attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }";
    const FRAGMENT = `
      precision highp float;
      uniform vec2 size;
      uniform float time;
      uniform vec2 seed;
      uniform float drift;
      uniform float hue;
      uniform float tilt;
      uniform vec3 place;
      uniform vec3 strength;

      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }

      // Smooth noise, -1 to 1
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = p - i;
        f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y) * 2.0 - 1.0;
      }

      // How much light one curtain gives at a point (x: across the view, y: distance away)
      float curtain(vec2 p, float at, float id) {
        vec2 s = seed + id * 19.7;
        float x = p.x + time * drift * 0.022;
        // Folds: the curtain is pushed back and forth, and sideways so it can double back
        p.x += 0.30 * noise(vec2(p.y * 2.6 + time * 0.05, x * 1.7) + s);
        float path = at + tilt * p.x
                   + 0.34 * noise(vec2(p.x * 1.25 - time * drift * 0.030, time * 0.050) + s)
                   + 0.12 * noise(vec2(p.x * 3.60 + time * drift * 0.045, time * 0.090) + s + 7.0);
        float away = p.y - path;
        float line = exp(-abs(away) * 17.0) + 0.16 * exp(-abs(away) * 4.0);
        if (line < 0.02) return 0.0;                     // nothing to see: skip the rest
        // Some stretches glow while others fade out
        float glow = 0.18 + 0.82 * smoothstep(-0.55, 0.50, noise(vec2(x * 1.10, time * 0.070) + s + 40.0));
        // Rays: fine streaks standing along the curtain
        float rays = 0.70 + 0.24 * noise(vec2(p.x * 13.0 + time * 0.20, time * 0.30) + s)
                          + 0.16 * noise(vec2(p.x * 31.0 - time * 0.30, time * 0.45) + s);
        return line * glow * rays;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / size;
        float x = (uv.x - 0.5) * max(size.x / size.y, 0.85);
        // Looking up: the top of the hero is overhead, the bottom is near the horizon
        vec2 ray = vec2(x, 0.62) / (0.20 + uv.y * 0.95);

        const float STEPS = 28.0;
        // Offsets each pixel's steps a little, so they don't show as bands: a 2x2 checker, fine
        // enough for the scaling up to smooth away (plain noise left grain, and a wider pattern
        // left faint diagonal lines)
        vec2 cell = mod(floor(gl_FragCoord.xy), 2.0);
        float jitter = (abs(cell.x - cell.y) * 2.0 + cell.y) * 0.25 + 0.125;
        vec3 low = mix(vec3(0.08, 1.00, 0.45), vec3(0.10, 0.90, 0.68), hue);
        vec3 high = mix(vec3(0.34, 0.26, 0.95), vec3(0.70, 0.20, 0.98), hue);
        vec3 light = vec3(0.0);
        for (float i = 0.0; i < STEPS; i++) {
          float h = (i + jitter) / STEPS;                // height within the curtain, 0 to 1
          vec2 p = ray * (1.0 + h * 0.95);
          float d = curtain(p, place.x, 0.0) * strength.x
                  + curtain(p, place.y, 1.0) * strength.y
                  + curtain(p, place.z, 2.0) * strength.z;
          vec3 color = mix(low, high, smoothstep(0.10, 0.70 - 0.25 * hue, h));
          light += color * d * exp(-h * 2.4) * smoothstep(0.0, 0.05, h);
        }
        light *= 9.0 / STEPS;
        light *= smoothstep(0.05, 0.40, uv.y);           // fades toward the horizon
        vec3 c = 1.0 - exp(-light);
        // Dimmer behind the name and the chat bar, so white text stays readable on a bright sky
        c *= 0.62 + 0.38 * smoothstep(0.55, 1.7, length(vec2(x / 0.55, (uv.y - 0.52) / 0.20)));
        gl_FragColor = vec4(c + (jitter - 0.5) / 255.0, 1.0);
      }`;

    let uniforms = null;

    function setUpAurora() {
      const program = gl.createProgram();
      [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      });
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
      gl.useProgram(program);
      // One triangle that covers the canvas
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(program, "a");
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      uniforms = {};
      ["size", "time", "seed", "drift", "hue", "tilt", "place", "strength"].forEach((name) => {
        uniforms[name] = gl.getUniformLocation(program, name);
      });
      gl.uniform2fv(uniforms.seed, sky.seed);
      gl.uniform1f(uniforms.drift, sky.drift);
      gl.uniform1f(uniforms.hue, sky.hue);
      gl.uniform1f(uniforms.tilt, sky.tilt);
      gl.uniform3fv(uniforms.place, sky.place);
      gl.uniform3fv(uniforms.strength, sky.strength);
      return true;
    }

    let clock = 0;          // seconds of aurora time; stands still while it's paused
    let lastFrame = 0;
    let auroraRaf = null;
    let onScreen = false;
    let chatShowing = false;
    const stillOnly = window.matchMedia("(prefers-reduced-motion: reduce)");

    function drawAurora() {
      if (!uniforms || !auroraCanvas.width) return;
      gl.viewport(0, 0, auroraCanvas.width, auroraCanvas.height);
      gl.uniform2f(uniforms.size, auroraCanvas.width, auroraCanvas.height);
      gl.uniform1f(uniforms.time, clock);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      auroraCanvas.classList.add("is-lit"); // fades in on the first frame
    }

    function sizeAurora() {
      const w = heroCell.clientWidth;
      const h = heroCell.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (w * h)));
      auroraCanvas.width = Math.round(w * scale);
      auroraCanvas.height = Math.round(h * scale);
      drawAurora(); // resizing clears the canvas
    }

    function auroraFrame(now) {
      auroraRaf = null;
      if (!onScreen || chatShowing || document.hidden || stillOnly.matches || !uniforms) return;
      auroraRaf = requestAnimationFrame(auroraFrame);
      const elapsed = now - lastFrame;
      if (elapsed < FRAME_MS - 2) return;
      lastFrame = now;
      clock += Math.min(elapsed, 100) / 1000 * pace; // no jump after a pause
      drawAurora();
    }

    function runAurora() {
      if (auroraRaf === null) auroraRaf = requestAnimationFrame(auroraFrame);
    }

    if (setUpAurora()) {
      new ResizeObserver(sizeAurora).observe(heroCell);
      new IntersectionObserver((entries) => {
        onScreen = entries[entries.length - 1].isIntersecting;
        runAurora();
      }).observe(heroCell);
      document.addEventListener("visibilitychange", runAurora);
      stillOnly.addEventListener("change", runAurora);
      document.addEventListener("herochatchange", (e) => {
        chatShowing = e.detail.active;
        runAurora();
      });
      // The browser can take the graphics context away (a phone short on memory) and hand it back
      auroraCanvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        uniforms = null;
      });
      auroraCanvas.addEventListener("webglcontextrestored", () => {
        if (!setUpAurora()) return;
        drawAurora();
        runAurora();
      });
    }
  }

  // Hero glitch: a click or tap on the hero (not on its controls) glitches a piece of pixel art
  // into view at that point, in the style of Watch Dogs 2's DedSec art: a 1-bit sprite in one
  // loud color with a halftone shadow, torn into horizontal slices that jump sideways (some
  // flashing to the sprite cut out of a solid block), a white ghost copy, stray color bars and
  // flicker. It holds for a moment, then
  // tears apart and drops out. Each press picks a random sprite (things Raffy likes) and a
  // random color, never the same as the last one. Drawn on its own canvas, only while a glitch
  // is playing. Off during a chat, and under prefers-reduced-motion.
  // Disabled for now: its canvas (.home-glitch) is commented out in index.html, so this block
  // is skipped. Uncomment the canvas to bring the glitch back.
  const glitchCanvas = document.querySelector(".home-glitch");
  if (glitchCanvas && heroCell && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const gctx = glitchCanvas.getContext("2d");
    const GLITCH_LIFE = 1300;   // ms from first flicker to gone
    const GLITCH_IN = 220;      // ms of heavy glitching on arrival
    const GLITCH_OUT = 340;     // ms of tearing apart at the end
    const GLITCH_STEP = 45;     // ms each glitch state holds (choppy, like dropped frames)
    const SPRITE_PX = 168;      // target sprite width in CSS px (phones get a bit smaller)
    const PAD = 2;              // sprite px around the sprite (room for its shadow and the block's edge)
    // Sampled from Watch Dogs 2 DedSec art (cyan, acid green, violet, amber) plus its hot pink
    const GLITCH_COLORS = ["#0acbfd", "#a8fe01", "#bc02fd", "#feb606", "#ff2a8c"];
    // 1-bit pixel art, "#" is a lit pixel. Each row of a sprite is the same length.
    const SPRITES = {
      dino: [
        "........########",
        ".......##.######",
        ".......#########",
        ".......#########",
        ".......#####....",
        ".......########.",
        "#.....#####.....",
        "#....#######....",
        "##..##########..",
        "###########.#...",
        "###########.....",
        ".#########......",
        "..#######.......",
        "...###.##.......",
        "...##...#.......",
        "...#....##......",
      ],
      // A classic five-point star
      star: [
        "........#........",
        "........#........",
        ".......###.......",
        ".......###.......",
        "......#####......",
        "#################",
        ".###############.",
        "...###########...",
        "....#########....",
        ".....#######.....",
        ".....#######.....",
        "....#########....",
        "....####.####....",
        "...####...####...",
        "...###.....###...",
        "..##.........##..",
      ],
      // The 👾 alien monster
      invader: [
        "..##.....##..",
        "...##...##...",
        "..#########..",
        ".###########.",
        "###..###..###",
        "###..###..###",
        "#############",
        "#.#########.#",
        "#.#.......#.#",
        "...##...##...",
      ],
      rocket: [
        ".....#.....",
        "....###....",
        "...#####...",
        "...#####...",
        "..###.###..",
        "..##...##..",
        "..###.###..",
        "..#######..",
        "..#######..",
        ".#.#####.#.",
        "##.#####.##",
        "##.#####.##",
        "#...###...#",
        "...........",
        "....#.#....",
        ".....#.....",
      ],
      music: [
        "....##########",
        "....##########",
        "....##......##",
        "....##......##",
        "....##......##",
        "....##......##",
        "....##......##",
        "....##......##",
        "....##......##",
        "..####....####",
        ".#####...#####",
        "######..######",
        "######..######",
        ".####....####.",
        "..##......##..",
      ],
      bunny: [
        ".##......##.",
        "####....####",
        "####....####",
        "####....####",
        ".###....###.",
        ".###....###.",
        ".##########.",
        "############",
        "##.######.##",
        "############",
        "#####..#####",
        ".####..####.",
        "..########..",
        ".##########.",
        "############",
        "####....####",
      ],
      laptop: [
        "..############..",
        "..############..",
        "..##........##..",
        "..##.#......##..",
        "..##..#.....##..",
        "..##.#..##..##..",
        "..##........##..",
        "..############..",
        ".##############.",
        "################",
        "######....######",
        "################",
      ],
      frog: [
        "..###......###..",
        ".#####....#####.",
        ".##.##....##.##.",
        ".#####....#####.",
        "################",
        "################",
        "##.##########.##",
        "###.########.###",
        "####........####",
        ".##############.",
        "..############..",
        ".##.########.##.",
        "###..######..###",
        "####........####",
      ],
      heart: [
        "..###...###..",
        ".#####.#####.",
        "##.##########",
        "#############",
        "#############",
        ".###########.",
        "..#########..",
        "...#######...",
        "....#####....",
        ".....###.....",
        "......#......",
      ],
    };
    const SPRITE_NAMES = Object.keys(SPRITES);

    let glitches = [];          // { x, y, t, seed, img, w, h, color } x/y in CSS px on the canvas
    let glitchRaf = null;
    let glitchChat = false;
    let gdpr = 1;
    let lastSprite = -1, lastColor = -1;

    // Like the trail, the canvas only has pixels while a glitch plays: sized on the first press,
    // emptied (0×0) once the last glitch is gone.
    function sizeGlitch() {
      gdpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = glitchCanvas.getBoundingClientRect();
      glitchCanvas.width = Math.round(r.width * gdpr);
      glitchCanvas.height = Math.round(r.height * gdpr);
    }
    function emptyGlitch() {
      glitchCanvas.width = 0;
      glitchCanvas.height = 0;
    }
    emptyGlitch();
    window.addEventListener("resize", () => {
      if (glitches.length) sizeGlitch();
    });

    document.addEventListener("herochatchange", (e) => {
      glitchChat = e.detail.active;
    });

    // Cheap repeatable hash, so a glitch state holds for GLITCH_STEP ms at a time
    function hash(a, b, c) {
      let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
      h = (h ^ (h >>> 13)) * 1274126177;
      return (h ^ (h >>> 16)) >>> 0;
    }
    function pickOther(n, last) {
      const i = Math.floor(Math.random() * (n - 1));
      return i >= last && last >= 0 ? i + 1 : i;
    }

    // The sprite at 1 canvas px per sprite px, scaled up later with smoothing off so it stays
    // crisp. "art": the sprite in the color over a checkerboard (halftone) shadow down and to
    // the right. "block": a block of the color with a checkered edge and the sprite cut into
    // it in black, flashed in while it glitches. All three are the same size, so slices line up.
    function bakeSprite(rows, color, mode) {
      const sw = rows[0].length, sh = rows.length;
      const w = sw + PAD * 2, h = sh + PAD * 2;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const x = c.getContext("2d");
      const on = (i, j) => rows[j - PAD] && rows[j - PAD][i - PAD] === "#";
      x.fillStyle = color;
      if (mode === "block") {
        x.fillRect(1, 1, w - 2, h - 2);
        for (let i = 0; i < w; i++) {
          for (let j = 0; j < h; j++) {
            if ((i === 0 || j === 0 || i === w - 1 || j === h - 1) && (i + j) % 2 === 0) x.fillRect(i, j, 1, 1);
          }
        }
        x.fillStyle = "#000";
      } else {
        for (let i = 0; i < w; i++) {
          for (let j = 0; j < h; j++) {
            if (!on(i, j) && (on(i - 1, j - 1) || on(i - 2, j - 2)) && (i + j) % 2 === 0) x.fillRect(i, j, 1, 1);
          }
        }
      }
      for (let i = 0; i < w; i++) {
        for (let j = 0; j < h; j++) if (on(i, j)) x.fillRect(i, j, 1, 1);
      }
      return { img: c, w, h };
    }

    function drawGlitches(now) {
      gctx.setTransform(1, 0, 0, 1, 0, 0);
      gctx.clearRect(0, 0, glitchCanvas.width, glitchCanvas.height);
      gctx.imageSmoothingEnabled = false;

      glitches = glitches.filter((g) => now - g.t < GLITCH_LIFE);
      for (const g of glitches) {
        const age = Math.max(0, now - g.t);
        const step = Math.floor(age / GLITCH_STEP);
        const rnd = (k) => hash(step, k, g.seed);
        // How torn up it is: heavy on arrival, calm with the odd spike while it holds,
        // ramping up again as it leaves
        const outT = Math.max(0, (age - (GLITCH_LIFE - GLITCH_OUT)) / GLITCH_OUT);
        let amt = age < GLITCH_IN ? 1 - age / GLITCH_IN * 0.8 : 0.08;
        if (age >= GLITCH_IN && rnd(1) % 6 === 0) amt = 0.55; // a spike
        amt = Math.max(amt, outT * 1.4);
        // Flicker: whole frames drop out on arrival and more and more on the way out
        if (age < GLITCH_IN && rnd(2) % 3 === 0) continue;
        if (outT > 0 && rnd(3) % 100 < outT * 70) continue;

        const P = g.P;                       // CSS px per sprite px
        const left = g.x - (g.w * P) / 2, top = g.y - (g.h * P) / 2;
        const scale = gdpr * P;
        const snap = (v) => Math.round(v * gdpr) / gdpr;

        // Stray bars of the color around the block, a few each state
        gctx.setTransform(gdpr, 0, 0, gdpr, 0, 0);
        gctx.fillStyle = g.color;
        const bars = Math.round(amt * 6);
        for (let b = 0; b < bars; b++) {
          const hb = rnd(10 + b);
          const bw = P * (2 + (hb % 14));
          const bh = P * (1 + ((hb >>> 4) % 2));
          const bx = left + ((((hb >>> 6) % 1000) / 1000) * 1.8 - 0.4) * g.w * P;
          const by = top + (((hb >>> 16) % 1000) / 1000) * g.h * P;
          gctx.globalAlpha = 0.5 + ((hb >>> 3) % 5) / 10;
          gctx.fillRect(snap(bx), snap(by), bw, bh);
        }
        gctx.globalAlpha = 1;

        // The block, in horizontal slices. Each slice is a few sprite rows tall and shifts
        // sideways by a random whole number of sprite px; while torn, some slices drop out.
        let row = 0, s = 0;
        while (row < g.h) {
          const hs = rnd(100 + s);
          const sliceH = Math.min(g.h - row, 1 + (hs % 4));
          const shifted = (hs >>> 3) % 100 < amt * 60;
          const dx = shifted ? ((((hs >>> 10) % 9) - 4) * amt * 3) | 0 : 0;
          const gone = outT > 0 && (hs >>> 20) % 100 < outT * 55;
          if (!gone) {
            const y = top + row * P;
            gctx.setTransform(1, 0, 0, 1, 0, 0);
            // White ghost copy behind, offset to one side, while glitching
            if (shifted && amt > 0.3) {
              gctx.globalAlpha = 0.85;
              gctx.globalCompositeOperation = "lighter";
              gctx.drawImage(g.ghost, 0, row, g.w, sliceH,
                Math.round((left + (dx + 2) * P) * gdpr), Math.round(y * gdpr), g.w * scale, sliceH * scale);
              gctx.globalCompositeOperation = "source-over";
              gctx.globalAlpha = 1;
            }
            // Torn slices sometimes flash to the solid block
            const img = shifted && amt > 0.3 && (hs >>> 25) % 3 === 0 ? g.block : g.img;
            gctx.drawImage(img, 0, row, g.w, sliceH,
              Math.round((left + dx * P) * gdpr), Math.round(y * gdpr), g.w * scale, sliceH * scale);
          }
          row += sliceH;
          s++;
        }

        // Scanlines: every other screen row of the block darkened a little
        gctx.setTransform(gdpr, 0, 0, gdpr, 0, 0);
        gctx.fillStyle = "rgba(0, 0, 0, 0.18)";
        for (let yy = 0; yy < g.h * P; yy += 3) gctx.fillRect(snap(left), snap(top + yy), g.w * P, 1);
      }
      gctx.globalAlpha = 1;

      if (glitches.length) {
        glitchRaf = requestAnimationFrame(drawGlitches);
      } else {
        glitchRaf = null;
        emptyGlitch();
      }
    }

    // Each sprite and color is baked once, on its first use, and reused after
    const bakedCache = new Map();
    function bakedFor(name, color) {
      const key = `${name}|${color}`;
      if (!bakedCache.has(key)) {
        const rows = SPRITES[name];
        bakedCache.set(key, {
          baked: bakeSprite(rows, color, "art"),
          block: bakeSprite(rows, color, "block").img,
          ghost: bakeSprite(rows, "#ffffff", "art").img,
        });
      }
      return bakedCache.get(key);
    }

    function spawnGlitch(clientX, clientY) {
      if (!glitchCanvas.width) sizeGlitch();
      const r = glitchCanvas.getBoundingClientRect();
      const si = pickOther(SPRITE_NAMES.length, lastSprite);
      const ci = pickOther(GLITCH_COLORS.length, lastColor);
      lastSprite = si;
      lastColor = ci;
      const { baked, block, ghost } = bakedFor(SPRITE_NAMES[si], GLITCH_COLORS[ci]);
      // Whole CSS px per sprite px, sized off the widest sprite so they all read about the same
      const target = r.width < 600 ? SPRITE_PX * 0.75 : SPRITE_PX;
      const P = Math.max(4, Math.round(target / 16));
      glitches.push({
        x: Math.round(clientX - r.left), y: Math.round(clientY - r.top), t: performance.now(),
        seed: (Math.random() * 1e6) | 0, img: baked.img, block, ghost, w: baked.w, h: baked.h,
        color: GLITCH_COLORS[ci], P,
      });
      if (glitchRaf === null) glitchRaf = requestAnimationFrame(drawGlitches);
    }

    // A press on the hero's empty space (not its links, buttons, the chat bar or a chat bubble)
    // glitches the moment it goes down, a finger or a mouse button alike, so swipes and scrolls
    // that start on the hero count too. Pointer events rather than `click`, which iOS Safari
    // doesn't send for taps on non-interactive areas.
    heroCell.addEventListener("pointerdown", (e) => {
      if (glitchChat || !e.isPrimary || e.button !== 0) return;
      if (e.target.closest("a, button, input, .chat-glass, .chat-overlay, .floating-navbar")) return;
      spawnGlitch(e.clientX, e.clientY);
    });
  }

});
