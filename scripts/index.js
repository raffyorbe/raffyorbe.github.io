// The page is styled by now, so transitions can start (see html:not(.is-ready) in styles/index.css).
// Reading a size first makes the browser settle the starting styles without them.
void document.body.offsetWidth;
document.documentElement.classList.add("is-ready");

document.addEventListener("DOMContentLoaded", function () {
  // Phones: the menu button opens the nav links as a side menu. A link, a tap outside, Escape,
  // tabbing past the end or a wider screen closes it.
  const siteHeader = document.querySelector(".site-header");
  const menuButton = siteHeader.querySelector(".menu-button");
  const menuScrim = document.querySelector(".menu-scrim");

  // The scrim is in the page (see styles/index.css), so it's placed over the part in view
  function placeMenuScrim() {
    menuScrim.style.top = `${window.scrollY - 200}px`;
  }

  function setMenu(open) {
    if (open) {
      setChat(false);
      placeMenuScrim();
      window.addEventListener("scroll", placeMenuScrim, { passive: true });
    } else {
      window.removeEventListener("scroll", placeMenuScrim);
    }
    menuScrim.classList.toggle("open", open);
    document.documentElement.classList.toggle("menu-open-lock", open);
    siteHeader.classList.toggle("menu-open", open);
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  menuButton.addEventListener("click", () => setMenu(!siteHeader.classList.contains("menu-open")));
  [menuScrim, ...siteHeader.querySelectorAll(".site-nav a, .site-logo")].forEach((el) => {
    el.addEventListener("click", () => setMenu(false));
  });
  // The menu's bottom links are in the scrim, so both count as the menu
  [siteHeader, menuScrim].forEach((el) => {
    el.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !siteHeader.classList.contains("menu-open")) return;
      setMenu(false);
      menuButton.focus();
    });
    el.addEventListener("focusout", ({ relatedTarget: to }) => {
      if (to && !siteHeader.contains(to) && !menuScrim.contains(to)) setMenu(false);
    });
  });
  window.matchMedia("(width >= 672px)").addEventListener("change", () => setMenu(false));

  // Homepage: the kinds of systems work are tabs, in a column, or on phones in a row that scrolls
  const runTabs = [...document.querySelectorAll(".run-tab")];
  if (runTabs.length) {
    const runList = document.querySelector(".run-tabs");
    const runBack = document.querySelector(".run-scroll-back");
    const runOn = document.querySelector(".run-scroll-on");
    const runRow = window.matchMedia("(width < 672px)");

    const scrollRow = (left) => runList.scrollTo({
      left,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });

    const placeScrollButtons = () => {
      runBack.classList.toggle("is-needed", runList.scrollLeft > 1);
      runOn.classList.toggle("is-needed", runList.scrollLeft + runList.clientWidth < runList.scrollWidth - 1);
    };

    // In the row, the chosen tab goes to the middle, clear of the buttons
    const centerTab = (tab) => {
      if (runRow.matches) scrollRow(tab.offsetLeft - (runList.clientWidth - tab.offsetWidth) / 2);
    };

    const selectTab = (tab) => {
      runTabs.forEach((other) => {
        const on = other === tab;
        other.setAttribute("aria-selected", String(on));
        other.tabIndex = on ? 0 : -1;
        document.getElementById(other.getAttribute("aria-controls")).classList.toggle("is-selected", on);
      });
      centerTab(tab);
    };

    runTabs.forEach((tab, i) => {
      tab.addEventListener("click", () => selectTab(tab));
      tab.addEventListener("keydown", (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const last = runTabs.length - 1;
        const next = i === last ? 0 : i + 1;
        const back = i === 0 ? last : i - 1;
        const keys = runRow.matches ? { ArrowRight: next, ArrowLeft: back } : { ArrowDown: next, ArrowUp: back };
        const to = { ...keys, Home: 0, End: last }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        runTabs[to].focus({ preventScroll: runRow.matches });
        selectTab(runTabs[to]);
      });
    });

    // Most of a row at a time, so the tab that was cut off shows whole
    [[runBack, -1], [runOn, 1]].forEach(([button, way]) => {
      button.addEventListener("click", () => scrollRow(runList.scrollLeft + way * (runList.clientWidth - 2 * button.offsetWidth)));
    });

    const placeTabs = () => {
      runList.setAttribute("aria-orientation", runRow.matches ? "horizontal" : "vertical");
      placeScrollButtons();
    };
    placeTabs();
    runList.addEventListener("scroll", placeScrollButtons, { passive: true });
    new ResizeObserver(placeTabs).observe(runList);
    document.fonts.ready.then(placeScrollButtons);
  }

  // The chat panel: the nav bar's chat button slides it in from the right. On phones it covers the
  // page, which is locked and inert behind it; on wider screens the page stays usable beside it.
  const chatButton = siteHeader.querySelector(".chat-button");
  const chatPanel = document.getElementById("chat-panel");
  const chatLog = chatPanel.querySelector(".chat-log");
  const chatScrim = document.querySelector(".chat-scrim");
  const phone = window.matchMedia("(width < 672px)");
  const pageBehind = document.querySelectorAll("main, footer");
  let chatOpen = false;
  let pageY = 0; // where the page was when the chat opened
  let chatScroll = 0; // how far down the conversation is scrolled

  function placeChat() {
    const covers = chatOpen && phone.matches;
    chatScrim.classList.toggle("open", covers);
    document.documentElement.classList.toggle("chat-open-lock", covers);
    pageBehind.forEach((el) => { el.inert = covers; });
    // No need to draw the hero's slash field under it
    document.dispatchEvent(new CustomEvent("herochatchange", { detail: { active: covers } }));
    if (!covers) {
      chatPanel.style.top = chatPanel.style.bottom = "";
      return;
    }
    chatScrim.style.top = `${window.scrollY - 200}px`;
    // The phone keyboard covers the page instead of resizing it: fit the panel to what's left
    const view = window.visualViewport;
    if (!view) return;
    const keyboard = document.documentElement.clientHeight - view.height - view.offsetTop;
    chatPanel.style.top = view.offsetTop > siteHeader.offsetHeight ? `${view.offsetTop}px` : "";
    chatPanel.style.bottom = keyboard > 100 ? `${keyboard + 8}px` : "";
  }

  // The AI label in the chat's header opens and closes its explanation. Like Carbon's, focus stays on
  // the label, and Escape, a click elsewhere or tabbing away closes it.
  const aiLabel = chatPanel.querySelector(".ai-label");
  const aiButton = aiLabel.querySelector(".ai-label-button");
  const aiExplained = aiLabel.querySelector(".ai-explained");

  function setExplained(open) {
    aiExplained.hidden = !open;
    aiButton.setAttribute("aria-expanded", String(open));
  }

  aiButton.addEventListener("click", () => setExplained(aiExplained.hidden));
  document.addEventListener("pointerdown", (e) => {
    if (!aiLabel.contains(e.target)) setExplained(false);
  });
  // No relatedTarget: a click on the explanation's text, or another window
  aiLabel.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !aiLabel.contains(e.relatedTarget)) setExplained(false);
  });

  // restoring: the chat comes back as it was on the last page, so focus stays where it is
  function setChat(open, { restoring = false } = {}) {
    if (open === chatOpen) return;
    chatOpen = open;
    if (open) {
      setMenu(false);
      pageY = window.scrollY;
    }
    else setExplained(false);
    const hadFocus = chatPanel.contains(document.activeElement);
    chatPanel.classList.toggle("open", open);
    chatButton.setAttribute("aria-expanded", String(open));
    chatButton.title = open ? "Close chat" : "Ask AI Raffy";
    chatButton.setAttribute("aria-label", chatButton.title);
    placeChat();
    // iOS scrolls the page behind the chat to make room for the keyboard: put it back
    if (!open && phone.matches) window.scrollTo({ top: pageY, behavior: "instant" });
    // Focus goes into the panel but not to the input, which waits for a click, tap or Tab
    if (open) {
      chatLog.scrollTop = chatScroll; // a hidden panel can't hold its place
      if (!restoring) chatLog.focus({ preventScroll: true });
      startPlaceholders();
    }
    else if (hadFocus && !restoring) chatButton.focus({ preventScroll: true });
    if (!restoring) saveChat();
  }

  chatLog.addEventListener("scroll", () => { if (chatOpen) chatScroll = chatLog.scrollTop; }, { passive: true });
  chatButton.addEventListener("click", () => setChat(!chatOpen));
  document.querySelectorAll("[data-open-chat]").forEach((el) => el.addEventListener("click", () => setChat(true)));
  phone.addEventListener("change", placeChat);
  window.addEventListener("scroll", () => { if (chatOpen) placeChat(); }, { passive: true });
  if (window.visualViewport) {
    ["resize", "scroll"].forEach((type) => {
      window.visualViewport.addEventListener(type, () => { if (chatOpen) placeChat(); });
    });
  }
  // On phones, a nav link or the logo leaves the chat for the page
  siteHeader.querySelectorAll(".site-nav a, .site-logo").forEach((el) => {
    el.addEventListener("click", () => { if (phone.matches) setChat(false); });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !chatOpen) return;
    if (aiExplained.hidden) setChat(false);
    else setExplained(false); // the chat closes on the next one
  });

  // ChatGPT integration
  // Elements
  const userInput = document.getElementById("user-input");
  const sendBtn = document.getElementById("send-btn");

  // Adds a message to the conversation: the visitor's question, or AI Raffy's side, which starts
  // as typing dots until its reply lands (revealReply)
  function addMessage(from, text) {
    const message = document.createElement("div");
    message.className = `chat-message from-${from}`;
    if (text) message.textContent = text;
    else message.innerHTML = '<span class="typing"><span class="visually-hidden">AI Raffy is typing</span><svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><circle cx="8" cy="16"/><circle cx="16" cy="16"/><circle cx="24" cy="16"/></svg><span class="typing-label" aria-hidden="true">Thinking...</span></span>';
    chatLog.appendChild(message);
    return message;
  }

  // **bold** in a reply, the only inline formatting it gets. Asterisks without a partner stay as typed
  const BOLD = /\*\*(\S(?:.*?\S)?)\*\*(?!\*)/g;

  function appendInline(parent, text) {
    let from = 0;
    for (const match of text.matchAll(BOLD)) {
      const bold = document.createElement("strong");
      bold.textContent = match[1];
      parent.append(text.slice(from, match.index), bold);
      from = match.index + match[0].length;
    }
    parent.append(text.slice(from));
  }

  // A reply's text as paragraphs, line breaks and simple lists. It comes from a model, so it's only
  // ever put in as text nodes, never as HTML.
  function replyBlocks(text) {
    const blocks = [];
    let block = null;  // the paragraph or list being filled
    let gap = false;   // a blank line came before this one
    text.split(/\r?\n/).forEach((line) => {
      if (!line.trim()) {
        gap = true;
        return;
      }
      const item = line.match(/^\s*(?:[-*•]|(\d{1,3})[.)])\s+(.*)$/);
      const tag = !item ? "P" : item[1] ? "OL" : "UL";
      // Blank lines part paragraphs, but not the items of one list
      if (!block || block.tagName !== tag || (tag === "P" && gap)) {
        block = document.createElement(tag);
        if (tag === "OL") block.start = Number(item[1]);
        blocks.push(block);
      } else if (tag === "P") {
        block.append(document.createElement("br"));
      }
      if (item) {
        const li = document.createElement("li");
        appendInline(li, item[2]);
        block.append(li);
      } else {
        appendInline(block, line.trim());
      }
      gap = false;
    });
    return blocks;
  }

  // Carbon's icons (16px) on the buttons that go somewhere: an arrow to a page here, launch to a new
  // tab. The starter prompts have none, since they stay in the chat.
  const ARROW_ICON = ["M9.3 3.7 13.1 7.5 1 7.5 1 8.5 13.1 8.5 9.3 12.3 10 13 15 8 10 3z"];
  const LAUNCH_ICON = [
    "M13,14H3c-0.6,0-1-0.4-1-1V3c0-0.6,0.4-1,1-1h5v1H3v10h10V8h1v5C14,13.6,13.6,14,13,14z",
    "M10 1 10 2 13.3 2 9 6.3 9.7 7 14 2.7 14 6 15 6 15 1z",
  ];

  // Copy, and checkmark--filled once it's copied. Carbon draws copy on a 32px grid only.
  const COPY_ICON = [
    "M28,10V28H10V10H28m0-2H10a2,2,0,0,0-2,2V28a2,2,0,0,0,2,2H28a2,2,0,0,0,2-2V10a2,2,0,0,0-2-2Z",
    "M4,18H2V4A2,2,0,0,1,4,2H18V4H4Z",
  ];
  const COPIED_ICON = ["M16,2A14,14,0,1,0,30,16,14,14,0,0,0,16,2ZM14,21.5908l-5-5L10.5906,15,14,18.4092,21.41,11l1.5957,1.5859Z"];

  function actionIcon(paths, grid = 16) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    Object.entries({ viewBox: `0 0 ${grid} ${grid}`, width: 16, height: 16, fill: "currentColor", "aria-hidden": "true" })
      .forEach(([name, value]) => svg.setAttribute(name, value));
    paths.forEach((d) => {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      svg.append(path);
    });
    return svg;
  }

  // Render the reply's text and its buttons. Who's talking is only said to screen readers
  function setAIMessageContent(textElem, message) {
    const speaker = document.createElement("span");
    speaker.className = "visually-hidden";
    speaker.textContent = "AI Raffy: ";
    textElem.replaceChildren(speaker, ...replyBlocks(message));

    const actions = replyActions(message.replace(BOLD, "$1"));
    if (actions.length) {
      const row = document.createElement("div");
      row.className = "chat-actions";
      // Where the copy buttons tell screen readers "Copied" (outside the buttons, so it
      // doesn't become part of their names)
      const status = document.createElement("span");
      status.className = "visually-hidden";
      status.setAttribute("role", "status");
      actions.forEach(({ label, href, copy, newTab }) => {
        if (copy) {
          row.appendChild(copyButton(label, copy, status));
          return;
        }
        const link = document.createElement("a");
        link.className = "chat-action";
        link.href = href;
        link.textContent = label;
        // The site's own pages open in this tab, and the conversation comes along (see saveChat)
        if (newTab) {
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        }
        link.append(actionIcon(newTab ? LAUNCH_ICON : ARROW_ICON));
        row.appendChild(link);
      });
      row.appendChild(status);
      textElem.appendChild(row);
    }
  }

  // iOS Safari only shows :active (the reply actions' and ×'s pressed state) on a page that
  // listens for touchstart
  document.addEventListener("touchstart", () => {}, { passive: true });

  // A reply action that copies contact details to the clipboard. Its label crossfades to
  // "Copied" for a moment, each with its icon, then back. Both labels sit in the same spot (.chat-action-copy in
  // styles/index.css), so the button keeps the longer label's size throughout. Screen readers
  // keep the button's name ("Copy number") and hear "Copied" from a hidden status message.
  const COPIED_LABEL_MS = 1600;

  function copyButton(label, value, status) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chat-action chat-action-copy";

    const idle = document.createElement("span");
    idle.append(label, actionIcon(COPY_ICON, 32));
    const done = document.createElement("span");
    done.className = "chat-action-copied";
    done.append("Copied", actionIcon(COPIED_ICON, 32));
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
  // do something (open a project, the For Recruiters page or LinkedIn, copy an email), never a scroll
  // within the page, and only when the reply points the reader there: a project the reply is
  // about (one or two of them, not an overview naming several), contact details it gives, or
  // LinkedIn when it brings it up. In order of first mention in the reply.
  const MAX_REPLY_ACTIONS = 2;
  const MAX_PROJECTS_FOR_ACTIONS = 2; // an overview names more than this: no project buttons

  // Every case study's page, button label and the short names a reply might use. The links are the
  // same as the cards' (index.html and case-studies/index.html): change them together. Never a bare
  // "Globe" (the company), "Xbox" or "Twitch": those come up outside the studies.
  const PROJECT_ACTIONS = {
    "Manrattan": { href: "/case-studies/manrattan/", label: "See Manrattan case study" },
    "Globe Design Study": { href: "/case-studies/globe-telecom/", label: "See Globe Telecom case study", aliases: ["Globe study"] },
    "NYU Jobs Portal Prototype": { href: "/case-studies/nyu-student-programs/", label: "See NYU Student Programs case study", aliases: ["Airtable System", "NYU Jobs Portal", "NYU Jobs", "NYU portal", "jobs portal"] },
    "Transfer Credit System": { href: "/case-studies/nyu-transfer-credit/", label: "See NYU Transfer Credit case study" },
    "Xbox Design Study": { href: "/case-studies/xbox-home-screen/", label: "See Xbox case study", aliases: ["Xbox study"] },
    "Twitch Design Study": { href: "/case-studies/twitch-navigation/", label: "See Twitch case study", aliases: ["Twitch study"] },
  };

  // A reply that suggests the For Recruiters page, by its name (with its capitals, so "useful for
  // recruiters" doesn't count), its address or a plain "recruiter page" or "career page"
  const RECRUITERS_ACTION = { href: "/for-recruiters/", label: "See For Recruiters page" };
  const RECRUITERS_MENTION = /For Recruiters\b|raffyorbe\.com\/for-recruiters\b|\b[Rr]ecruiters?[’']? page\b|\b[Cc]areer page\b/;

  // A reply that talks about booking a call or meeting gets a button to the calendar link.
  const BOOKING_URL = "https://calendar.app.google/d1XBb6AurgZmydEG9";
  const BOOKING_INTENT = /\b(book(ing)?|schedule|scheduling)\b.{0,20}\b(call|meeting|time|chat)\b|\b(call|meeting|chat)\b.{0,20}\b(with raffy|with me)\b|\bcalendar\b|\bintro call\b/i;

  // Email
  const CONTACT_EMAIL = "rao@raffyorbe.com";
  const LINKEDIN_URL = "https://www.linkedin.com/in/raffyorbe";

  function replyActions(message) {
    if (!message) return [];
    const text = message.toLowerCase();
    const found = []; // { at, label, href, newTab } or { at, label, copy }

    // Projects, by name or a short name for it
    const projects = [];
    Object.entries(PROJECT_ACTIONS).forEach(([title, { href, label, aliases = [] }]) => {
      const names = [title, ...aliases].map((n) => n.toLowerCase());
      const at = Math.min(...names.map((n) => text.indexOf(n)).filter((i) => i >= 0));
      if (Number.isFinite(at)) projects.push({ at, label, href });
    });
    if (projects.length <= MAX_PROJECTS_FOR_ACTIONS) found.push(...projects);

    // Contact details the reply gives: the email address is copied, and a LinkedIn mention opens
    // LinkedIn. (Write email, a mailto:, was the first email action.)
    const emailAt = text.indexOf(CONTACT_EMAIL.toLowerCase());
    if (emailAt >= 0) found.push({ at: emailAt, label: "Copy email", copy: CONTACT_EMAIL });

    const bookingAt = message.search(BOOKING_INTENT);
    if (bookingAt >= 0) found.push({ at: bookingAt, label: "Book a call", href: BOOKING_URL, newTab: true });

    const linkedinAt = text.indexOf("linkedin");
    if (linkedinAt >= 0) found.push({ at: linkedinAt, label: "Connect on LinkedIn", href: LINKEDIN_URL, newTab: true });

    // The For Recruiters page always keeps its place: it's where the reply sends the reader
    const recruitersAt = message.search(RECRUITERS_MENTION);
    const page = recruitersAt >= 0 ? [{ at: recruitersAt, ...RECRUITERS_ACTION }] : [];
    const byMention = (a, b) => a.at - b.at;
    return [...found.sort(byMention).slice(0, MAX_REPLY_ACTIONS - page.length), ...page].sort(byMention);
  }

  // Swap the typing dots for the reply, which fades up. The question goes to the top of the panel,
  // so a long reply is read from its start.
  function revealReply(message, text) {
    message.classList.add("is-reply");
    setAIMessageContent(message, text);
    scrollToQuestion(message);
  }

  function scrollToQuestion(message) {
    const question = message.previousElementSibling || message;
    chatLog.scrollTo({ top: question.offsetTop - 16, behavior: "smooth" });
  }

  // The question being answered, if any ({ controller, question, reply }). While it exists the
  // send button acts as a stop button.
  let pendingRequest = null;

  // The questions answered so far and their replies, so AI Raffy can follow the conversation. The
  // last few go along with each question (server/server.js has the same limit).
  let conversation = [];
  const MAX_HISTORY_MESSAGES = 10; // 5 questions and their replies

  // The conversation follows the visitor from page to page, in sessionStorage: it lasts through
  // reloads and is gone once the tab closes. Only finished questions and replies are kept, as plain
  // text, with whether the panel is open, how far it's scrolled, and a question that was cut off by
  // leaving (it goes back in the input).
  const CHAT_KEY = "ai-raffy-chat";
  const MAX_SAVED_MESSAGES = 50;
  let cutOff = ""; // that question, until it's sent or changed

  function saveChat() {
    try {
      sessionStorage.setItem(CHAT_KEY, JSON.stringify({
        messages: conversation, open: chatOpen, scroll: chatScroll, question: cutOff,
      }));
    } catch {
      // Storage is blocked or full: the chat works as before, for this page only
    }
  }

  // What was saved, or a fresh chat if there's nothing or it's damaged
  function savedChat() {
    try {
      const { messages, open, scroll, question } = JSON.parse(sessionStorage.getItem(CHAT_KEY));
      const sound = messages.every((m, i) => m.role === (i % 2 ? "assistant" : "user") && typeof m.content === "string");
      if (!sound || messages.length % 2) throw new Error("damaged");
      return {
        messages: messages.slice(-MAX_SAVED_MESSAGES).map(({ role, content }) => ({ role, content })),
        open: open === true,
        scroll: Number.isFinite(scroll) ? scroll : 0,
        question: typeof question === "string" ? question : "",
      };
    } catch {
      return { messages: [], open: false, scroll: 0, question: "" };
    }
  }

  function clearMessages() {
    chatLog.querySelectorAll(".chat-message").forEach((el) => el.remove());
  }

  // Puts the saved chat back, all at once: nothing slides or fades in, and focus doesn't move. On
  // phones the panel starts closed, because it covers the page.
  function restoreChat() {
    const saved = savedChat();
    const root = document.documentElement;
    root.classList.add("chat-restoring");
    chatLog.setAttribute("aria-live", "off"); // these were already read out
    clearMessages();
    conversation = saved.messages;
    conversation.forEach(({ role, content }) => {
      const message = addMessage(role === "user" ? "visitor" : "ai", content);
      message.classList.add("is-restored");
      if (role === "assistant") setAIMessageContent(message, content);
    });
    cutOff = saved.question;
    if (cutOff) userInput.value = cutOff;
    chatScroll = saved.scroll;
    setChat(saved.open && !phone.matches, { restoring: true });
    if (chatOpen) chatLog.scrollTop = chatScroll;
    showPlaceholder();
    void chatPanel.offsetWidth; // settle it before transitions are back
    root.classList.remove("chat-restoring");
    requestAnimationFrame(() => chatLog.removeAttribute("aria-live"));
  }

  // Leaving while a reply is loading cancels it, and keeps the question for the next page
  window.addEventListener("pagehide", () => {
    const question = cancelRequest();
    if (question) cutOff = question;
    else if (userInput.value !== cutOff) cutOff = "";
    saveChat();
  });

  // Back and forward can bring a page back from memory as it was left, so catch it up
  window.addEventListener("pageshow", (e) => { if (e.persisted) restoreChat(); });

  // Restart conversation: back to the starter questions
  chatPanel.querySelector(".restart-chat").addEventListener("click", () => {
    cancelRequest();
    clearMessages();
    conversation = [];
    chatScroll = 0;
    if (cutOff && userInput.value === cutOff) userInput.value = "";
    cutOff = "";
    showPlaceholder();
    saveChat();
    chatLog.focus({ preventScroll: true }); // the button has left with the conversation
  });

  // Too many questions (server/server.js has the limits). It gets a Book a call button, see replyActions
  const LIMIT_MESSAGE = "That’s a lot of questions! Give me a few minutes, or book a call.";

  const starterPrompts = document.querySelectorAll(".starter-prompt");

  function setSendButtonMode(isStop) {
    sendBtn.classList.toggle("is-stop", isStop);
    sendBtn.setAttribute("aria-label", isStop ? "Stop" : "Send");
  }

  // Cancel the request, if there is one, and take its question back out of the conversation
  function cancelRequest() {
    if (!pendingRequest) return "";
    const { controller, question, reply } = pendingRequest;
    pendingRequest = null;
    controller.abort();
    question.remove();
    reply.remove();
    setSendButtonMode(false);
    return question.textContent;
  }

  // Stop button: the question goes back in the input, to edit and send again, unless something new is
  // typed there
  function stopRequest() {
    const question = cancelRequest();
    if (!userInput.value) userInput.value = question;
    showPlaceholder();
  }

  async function sendMessage(text) {
    const message = text.trim();
    if (!message || pendingRequest) return;

    const question = addMessage("visitor", message);
    const reply = addMessage("ai");
    scrollToQuestion(reply);
    const controller = new AbortController();
    const request = { controller, question, reply };
    pendingRequest = request;
    cutOff = "";
    setSendButtonMode(true);

    try {
      const response = await fetch("https://raffyorbe-github-io.onrender.com/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history: conversation.slice(-MAX_HISTORY_MESSAGES) }),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => ({}));
      if (pendingRequest !== request) return; // cancelled as it came in
      const answer = data.choices?.[0]?.message?.content;
      const aiMessage = answer || (response.status === 429 ? LIMIT_MESSAGE : "I’m having trouble answering right now. Try again in a bit.");
      if (answer) {
        conversation.push({ role: "user", content: message }, { role: "assistant", content: answer });
        conversation = conversation.slice(-MAX_SAVED_MESSAGES);
      }

      revealReply(reply, aiMessage);
      saveChat();
    }

    catch (error) {
      if (pendingRequest !== request) return; // stopped: cancelRequest has tidied up
      revealReply(reply, "I can’t connect to the server right now. Try again in a bit.");
      console.error(error);
    }

    finally {
      // Unless it was cancelled, or another question has already taken over
      if (pendingRequest === request) {
        pendingRequest = null;
        setSendButtonMode(false);
      }
    }
  }

  // Sends what's typed
  function sendTyped() {
    if (pendingRequest || !userInput.value.trim()) return;
    const text = userInput.value;
    userInput.value = "";
    showPlaceholder();
    sendMessage(text);
  }

  // Placeholder change
  const input = document.getElementById("user-input");
  const placeholderEl = document.getElementById("placeholder");

  const placeholders = [
    "Hello, world!",
    "Ask me anything",
    "Ask me how I manage IT systems",
    "Ask me what I’ve automated",
    "Ask me about my work’s impact",
    "Ask me about my projects",
    "Ask me what managers say about me"
  ];

  // Each line types out: one span per letter, each fading in (type-letter in styles/index.css),
  // started TYPE_MS after the one before. A line holds once typed, fades out, and the next one
  // types in.
  const TYPE_MS = 35;       // ms between letters
  const LETTER_FADE = 300;  // ms each letter takes to fade in, keep in step with .placeholder span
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
    setTimeout(rotatePlaceholder, text.length * TYPE_MS + LETTER_FADE + HOLD_MS);
  }

  // Shown while the input is empty and not active
  const placeholderAllowed = () => input.value === "" && document.activeElement !== input;

  function showPlaceholder() {
    placeholderEl.classList.toggle("hidden", !placeholderAllowed());
  }

  ["input", "focus", "blur"].forEach((type) => input.addEventListener(type, showPlaceholder));

  // Hold the current line while the input is active or has text in it, and while the chat is
  // closed or the tab is hidden
  function rotatePlaceholder() {
    if (!placeholderAllowed() || !chatOpen || document.hidden) {
      setTimeout(rotatePlaceholder, 1000);
      return;
    }
    placeholderEl.classList.add("hidden");
    setTimeout(() => {
      index = (index + 1) % placeholders.length;
      typePlaceholder(placeholders[index]);
      showPlaceholder();
    }, FADE_MS);
  }

  // The first line types when the chat first opens (setChat), once the panel has slid in
  let placeholdersStarted = false;

  function startPlaceholders() {
    if (placeholdersStarted) return;
    placeholdersStarted = true;
    setTimeout(() => typePlaceholder(placeholders[index]), 250);
  }

  // The input's cursor is a 2px white bar. Browsers can only recolor the native
  // caret, so it's hidden (caret-color: transparent) and the bar is drawn at its place
  // instead: the width of the text before the caret, measured by a hidden copy of it in the
  // input's font (canvas measureText came out a few px short in Safari), less however far long text has scrolled. While the input is focused, a frame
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

  // Event listeners
  sendBtn.addEventListener("click", () => (pendingRequest ? stopRequest() : sendTyped()));

  // Suggested questions
  starterPrompts.forEach((btn) => {
    btn.addEventListener("click", () => {
      sendMessage(btn.textContent);
      chatLog.focus({ preventScroll: true }); // the button has left with the welcome
    });
  });

  userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sendTyped();
    }
  });

  // Pick up the conversation from the last page
  restoreChat();

  // Hero slash field: the hero is filled with small slashes, and slow waves tip each one down into
  // an underscore and back, the two marks in the logo. Each slash is its own small shape, placed by a
  // WebGL vertex shader, so there's little to draw even on a big screen.
  // The grid never changes, but the waves do: every so often they melt into another shape (HOLDS).
  // A few slashes are blue, and shine as a wave passes through them. The field runs evenly behind the
  // text, dim enough to read over. It runs only while the hero is on screen and the tab is visible, and
  // stops under the open chat on phones. Under prefers-reduced-motion it's a still picture;
  // without WebGL, or once its context is lost, a still image takes its place (.no-field in
  // styles/index.css).
  const heroCell = document.querySelector(".home-cell");
  const fieldCanvas = heroCell && heroCell.querySelector(".home-slashes");
  const gl = fieldCanvas && fieldCanvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  const showStill = (still) => heroCell.classList.toggle("no-field", still);

  if (heroCell && !gl) showStill(true);
  if (gl) {
    const SPACING = 30;     // px between slashes
    // The shapes, always in this order, and the seconds each one stays (see shape() below):
    // sweep, sine, eye, ripples, torch
    const HOLDS = [11, 11, 11, 10.7, 6.5];
    const MELT = 5;         // seconds it takes to turn into the next

    const VERTEX = `
      attribute vec2 cell;    // the slash's center, in px from the top left
      attribute vec2 corner;  // which corner of its shape: -1 or 1 along and across
      attribute float chance; // 0 to 1, its own random number
      uniform vec2 size;
      uniform float time;
      uniform float showing;  // how far down the slashes show: they fade out above Stories on tablets
      uniform vec2 seed;
      uniform vec3 shapes;    // the shape it has, the one it's turning into, and how far along (0 to 1)
      uniform float since;    // seconds since the eye began to turn into the orb
      uniform float look;     // where the eye is looking: -1 left, 1 right
      uniform float sweep;    // where the sweep's waves are
      uniform vec3 accent;
      varying float across;
      varying vec4 tint;

      // 1 on phones, 0 on wide screens: the sine wave is compressed to fit more of it in
      float narrow() {
        return 1.0 - smoothstep(500.0, 1000.0, size.x);
      }

      // Where the orb sits, and the ripples and torch come from: higher on phones, clear of the buttons
      vec2 core() {
        return vec2(size.x * 0.5, showing * mix(0.74, 0.55, narrow()));
      }

      // The three ripples set off from the orb 3.2 seconds apart, the first as soon as it has formed
      float setOff(float i) {
        return 3.5 + i * 3.2;
      }

      // How far the eye has gathered into the orb, 0 to 1
      float gathered() {
        return shapes.x == 2.0 ? smoothstep(0.0, 3.5, since) : shapes.x == 3.0 ? 1.0 : 0.0;
      }

      // The orb's radius: it swells a little as each ripple leaves it
      float orbSize() {
        float push = 0.0;
        for (int i = 0; i < 3; i++) {
          float off = (since - setOff(float(i))) / 0.55;
          push += exp(-off * off);
        }
        return mix(66.0, 50.0, narrow()) * (1.0 + 0.22 * push);
      }

      // The eye: a half circle as wide as the screen, rising from the bottom, which shrinks into the orb.
      // x is how far inside its edge a slash is, in rims (0 on the edge, 1 where the rim ends), y is how
      // lit the rim is there
      vec2 eyeAt(vec2 at) {
        float radius = exp(mix(log(size.x * 0.56), log(orbSize()), gathered()));
        float top = mix(showing * 0.36, core().y - orbSize(), gathered());
        vec2 from = at - vec2(size.x * 0.5, top + radius);
        float rim = min(clamp(size.x * 0.085, 75.0, 130.0), radius * 0.6);
        float side = from.x / radius - 0.12; // brightest a little right of the top
        return vec2((radius - length(from)) / rim, exp(-side * side * 5.0));
      }

      // Its iris, with a dark pupil that closes as it gathers into the orb
      float irisAt(vec2 at) {
        float g = gathered();
        float wide = min(size.x * 0.2, showing * 0.16);
        vec2 middle = vec2(size.x * 0.5 + look * wide * 0.8, showing * mix(0.67, 0.57, narrow()));
        float far = length(at - mix(middle, core(), g)) / mix(wide, orbSize(), g);
        float pupil = (1.0 - smoothstep(0.25, 0.5, far)) * (1.0 - smoothstep(0.1, 0.7, g));
        return (1.0 - smoothstep(0.75, 1.2, far)) * (1.0 - 0.9 * pupil);
      }

      // The middle of the torch's flame
      vec2 flameCore() {
        return vec2(size.x * 0.5, showing * 0.515);
      }

      // The ripples: three rings that set off from the orb and roll out past the corners. x is how strongly one has hold of a slash, y how far that one has come, 0 to 1.
      vec2 rippleAt(vec2 at) {
        float far = length(core()) + 110.0;
        float from = length(at - core());
        vec2 strongest = vec2(-1.0, 0.0);
        for (int i = 0; i < 3; i++) {
          float come = (since - setOff(float(i))) / 10.7;
          float hold = 1.35 - abs(from - far * come) / mix(80.0, 56.0, narrow());
          if (come > 0.0 && hold > strongest.x) strongest = vec2(hold, come);
        }
        return strongest;
      }

      // The torch comes out of the orb just after the third ripple sets off, and grows into place. How far
      // it has grown, 0 to 1: it sets off about as fast as a ripple and settles gently.
      float grown() {
        float left = 1.0 - clamp((since - 10.4) / 6.5, 0.0, 1.0);
        return 1.0 - left * left;
      }

      // One edge of a tongue of the flame: from its foot to its tip, bulging out on the way
      float edgeAt(float up, float tall, float foot, float tip, float bulge) {
        float s = clamp(up / tall, 0.0, 1.0);
        return mix(foot, tip, s) + bulge * 4.0 * s * (1.0 - s);
      }

      // The torch, after the one in NYU's logo: four tongues of flame leaning right, a flat collar and a
      // narrow handle. It's centered. x is how much a slash is in the
      // flame, y in the collar or handle, and z how hot the flame is there.
      vec3 torchAt(vec2 at) {
        float soft = 1.0 + 3.0 * (1.0 - grown()); // softer edges while it moves, so it glides over the grid
        at = core() + (at - core()) / mix(0.2, 1.0, grown());
        float base = showing * 0.67;
        float tall = showing * 0.33;
        float wide = tall * 0.56;
        float side = at.x - size.x * 0.5;
        float up = (base - at.y) / tall; // 0 at the bottom of the flame, 1 at its highest tip
        up /= 1.0 + 0.04 * sin(time * 1.7 + side / 60.0);
        float u = side / wide - 0.07 * up * sin(time * 1.2 - up * 2.5);

        // Each tongue ends where the next begins, with a darker seam between them, then narrows to its own tip
        float left2 = edgeAt(up, 1.0, -0.12, 0.2, -0.52);
        float left3 = edgeAt(up, 0.83, 0.0, 0.69, -0.21);
        float left4 = edgeAt(up, 0.615, 0.15, 1.11, -0.215);
        float in1 = min(u - edgeAt(up, 0.785, -0.18, -0.56, -0.6), min(left2, -0.42 - 0.72 * (up - 0.59)) - u);
        float in2 = min(u - left2, min(left3, 0.36 - 0.47 * (up - 0.66)) - u);
        float in3 = min(u - left3, min(left4, 0.81 - 0.34 * (up - 0.48)) - u);
        float in4 = min(u - left4, edgeAt(up, 0.615, 0.25, 1.11, 0.36) - u);
        in1 = up < 0.785 ? in1 : -1.0;
        in2 = up < 1.0 ? in2 : -1.0;
        in3 = up < 0.83 ? in3 : -1.0;
        in4 = up < 0.615 ? in4 : -1.0;
        float within = max(max(in1, in2), max(in3, in4)) * wide;
        float flame = up > 0.0 ? smoothstep(-9.0 * soft, 5.0 * soft, within) : 0.0;
        float seam = min(abs(u - left2), min(abs(u - left3), abs(u - left4))) * wide;
        float heat = (1.05 - up * 0.35) * mix(0.1, 1.0, smoothstep(5.0, 17.0, seam));

        float down = at.y - base;
        float halfWide = down < 42.0 ? max(wide * 0.36, 46.0) : max(wide * 0.21 - down * 0.06, 17.0);
        float holder = down >= 0.0 ? smoothstep(-3.0 * soft, 3.0 * soft, halfWide - abs(side)) : 0.0;
        return vec3(flame, holder, clamp(heat, 0.0, 1.0));
      }

      // The sine wave's height: a broad wave with a second one in it, so no two crests are alike
      float sineAt(float x) {
        float stretch = mix(size.x * 0.3 + 60.0, 108.0, narrow());
        float swing = min(showing * 0.15, size.x * 0.22);
        return showing * 0.45
          + swing * sin(x / (stretch * 0.5) - time * 0.45 + seed.x)
          + swing * mix(0.5, 0.35, narrow()) * sin(x / (stretch * 0.31) - time * 0.28 + seed.y);
      }

      // How strongly a wave has hold of a slash, from -1 (not at all) to 1
      float shape(float which, vec2 at) {
        if (which < 0.5) { // Sweep: broad waves crossing on a slant
          float along = (at.x * 0.75 - at.y * 0.66) / 1000.0;
          return sin(along * 6.6 - time * 0.6 + sweep + sin(at.y / 290.0 + time * 0.2 + seed.y) * 0.9);
        }
        if (which < 1.5) { // Sine: one uneven wave across, thicker in some places than others
          float slope = (sineAt(at.x + 4.0) - sineAt(at.x - 4.0)) / 8.0;
          float away = abs(at.y - sineAt(at.x)) / sqrt(1.0 + slope * slope);
          return 1.2 - away / mix(1.0, 0.62, narrow()) / (105.0 + 25.0 * sin(at.x / 260.0 + time * 0.25 + seed.y));
        }
        if (which < 2.5) { // Eye: its rim lies down until it's the orb. Its light and color are in main().
          return mix(1.5 - abs(eyeAt(at).x - 0.5) * 2.0, -1.0, smoothstep(0.55, 1.0, gathered()));
        }
        if (which < 3.5) {
          return rippleAt(at).x;
        }
        return -1.0; // The torch stands in a calm field. It's drawn in main().
      }

      void main() {
        // How far it's tipped over: 0 is a slash, 1 an underscore
        // A new shape comes in from the left
        float order = cell.x / size.x;
        // The torch spreads into the first wave of the sweep, along its crest first
        float release = shapes.x == 4.0 ? shapes.z : 0.0;
        if (shapes.x == 4.0) {
          vec2 off = cell - flameCore();
          vec2 turned = vec2(off.x * 0.75 - off.y * 0.66, (off.x * 0.66 + off.y * 0.75) * 0.6);
          order = min(length(turned) / (length(size) * 0.4), 1.0);
        }
        float spread = shapes.x == 4.0 ? 1.4 : 0.6;
        float melt = smoothstep(0.0, 1.0, shapes.z * (1.0 + spread) - spread * order);
        // The eye turns into the orb by itself, and the last ripple rolls out in full while the torch comes up
        if (shapes.x == 2.0 || shapes.x == 3.0) melt = 0.0;
        float swell = mix(shape(shapes.x, cell), shape(shapes.y, cell), melt);
        vec2 ripple = shapes.x == 2.0 || shapes.x == 3.0 ? rippleAt(cell) : vec2(-1.0, 0.0);
        swell = clamp(max(swell, ripple.x), -1.0, 1.0);
        float tip = smoothstep(0.3, 0.95, swell);
        if (shapes.x == 4.0) tip = smoothstep(0.3, 0.95, shape(shapes.y, cell)) * melt; // the wave starts under the flame

        // The eye, and then the orb, which goes out as the torch comes up
        float eye = shapes.x == 2.0 ? 1.0 : shapes.y == 2.0 ? melt : 0.0;
        float orb = shapes.x == 3.0 ? 1.0 - smoothstep(10.4, 12.4, since) : 0.0;
        vec2 place = eyeAt(cell);
        float inside = smoothstep(-0.1, 0.25, place.x);
        float rim = inside * (1.0 - smoothstep(0.6, 1.3, place.x));
        float iris = irisAt(cell) * max(eye, orb);
        tip = max(tip, iris * 0.75);

        // The torch: its collar and handle lie down, its flame stands and flickers
        float lit = shapes.x == 4.0 ? 1.0 - smoothstep(0.35, 1.0, melt) : shapes.y == 4.0 ? smoothstep(10.4, 11.9, since) : 0.0;
        float lean = release * release * showing * 0.45 * clamp(1.0 - cell.y / showing, 0.0, 1.0); // as it's let go
        vec3 torch = torchAt(cell - vec2(lean, 0.0)) * vec3(lit, lit, 1.0);
        float flicker = 0.5 + 0.5 * sin(cell.y / 48.0 + time * 1.9 + sin(cell.x / 40.0) * 0.8);
        tip = mix(tip, mix(0.9, 0.45 * flicker, grown() * grown()), torch.x); // lying down like a ripple until it settles
        tip = mix(tip, 1.0, torch.y);

        // On load they appear lying down and stand up from left to right
        float arrive = time - cell.x / 1400.0 - chance * 0.35;
        tip = max(tip, 1.0 - smoothstep(0.35, 1.25, arrive));

        float angle = 1.108 * (1.0 - tip); // the logo's slant, 63.5 degrees
        vec2 dir = vec2(cos(angle), -sin(angle));
        across = corner.y * 2.3;
        vec2 p = cell + dir * corner.x * 10.5 + vec2(-dir.y, dir.x) * across;

        // Brightest while it's moving
        float light = 0.14 + 0.2 * tip + 0.9 * tip * (1.0 - tip);

        // About one in twenty is blue: dim at rest, shining while a wave has it
        float blue = step(0.95, chance);
        light = mix(light, 0.3 + 0.7 * smoothstep(0.15, 0.8, swell), blue);

        // The sine wave turns blue as it forms and lets go of it as it melts into the eye. It's brighter
        // on phones, where it's behind the text.
        float sine = mix(shapes.x == 1.0 ? 1.0 : 0.0, shapes.y == 1.0 ? 1.0 : 0.0, melt);
        light += tip * sine * mix(0.12, 0.2, narrow());
        blue = max(blue, smoothstep(0.0, 0.6, tip) * sine);

        // The eye's rim is lit near the top, its iris is the only blue, and it's darker around it
        float white = eye * (1.0 - smoothstep(0.5, 1.0, gathered()));
        light = mix(light, mix(light * 0.6, 0.17 + rim * (0.12 + 0.4 * place.y), inside), white);
        light = max(light, iris * (1.0 + 2.0 * smoothstep(0.55, 0.9, cell.y / showing))); // makes up for the fade to black there
        blue = max(blue * (1.0 - white), smoothstep(0.06, 0.4, iris));

        // Each ripple sets off blue and turns white on its way out.
        float ring = smoothstep(0.2, 1.0, ripple.x);
        light = max(light, ring * 0.6 * (1.0 - 0.5 * ripple.y));
        blue = max(blue, ring * (1.0 - smoothstep(0.1, 0.55, ripple.y)));

        // The wave the torch turns into starts out blue too
        float ember = release > 0.0 ? tip * (1.0 - smoothstep(0.5, 1.0, release)) : 0.0;
        light = max(light, ember * 0.65);
        blue = max(blue, ember);

        // The flame is blue, hottest at its heart, and the field around it catches its light
        float near = length((cell - vec2(size.x * 0.5, showing * 0.52)) / showing);
        light += 0.08 * lit * exp(-near * near * 12.0);
        light = mix(light, 0.3 + 0.65 * torch.z + 0.08 * flicker, torch.x);
        light = mix(light, 0.5 * (1.0 + smoothstep(0.65, 0.9, cell.y / showing)), torch.y);
        blue = mix(blue, 0.55 + 0.45 * smoothstep(0.0, 0.3, torch.z), torch.x);
        blue *= 1.0 - torch.y;

        light *= 1.0 + 0.7 * blue; // Blue 60 is dark, so it needs more light than the white to show on black
        light = min(light, 1.0) * smoothstep(0.0, 0.5, arrive);

        tint = vec4(mix(vec3(1.0), accent, blue), min(light, 1.0));
        gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0);
      }`;

    const FRAGMENT = `
      precision mediump float;
      uniform float density;
      varying float across;
      varying vec4 tint;
      void main() {
        gl_FragColor = vec4(tint.rgb, tint.a * clamp((1.4 - abs(across)) * density + 0.5, 0.0, 1.0));
      }`;

    const stillOnly = window.matchMedia("(prefers-reduced-motion: reduce)");
    const seed = [Math.random() * 6.28, Math.random() * 6.28]; // the waves start somewhere new each visit
    const accent = (getComputedStyle(document.documentElement).getPropertyValue("--accent").trim().match(/[\da-f]{2}/gi) || ["0f", "62", "fe"])
      .slice(0, 3).map((part) => parseInt(part, 16) / 255);
    let uniforms = null;
    let slashes = 0;        // vertices to draw
    let width = 0;
    let height = 0;
    let showing = 0;        // how far down the slashes show
    let clock = stillOnly.matches ? 8 : 0; // seconds of field time; stands still while it's paused
    let lastFrame = 0;
    let fieldRaf = null;
    let onScreen = false;
    let chatShowing = false;

    function setUpField() {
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
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      [["cell", 2, 0], ["corner", 2, 8], ["chance", 1, 16]].forEach(([name, count, offset]) => {
        const at = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, count, gl.FLOAT, false, 20, offset);
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 1);
      uniforms = {};
      ["size", "showing", "shapes", "since", "look", "sweep", "time", "seed", "accent", "density"].forEach((name) => {
        uniforms[name] = gl.getUniformLocation(program, name);
      });
      gl.uniform2fv(uniforms.seed, seed);
      gl.uniform3fv(uniforms.accent, accent);
      return true;
    }

    // Where the eye looks, by the second: ahead, left, right, then ahead again. It keeps drifting a
    // little, so it never stops dead.
    const LOOKS = [[0, 0], [1.4, 0.05], [2.8, -0.95], [4.6, -1], [6.4, 0.95], [8.2, 1], [10, 0], [16, 0]];

    function lookAt(second) {
      const next = LOOKS.findIndex(([at]) => at > second);
      const [from, was] = LOOKS[next - 1];
      const [to, will] = LOOKS[next];
      const part = (second - from) / (to - from);
      return was + (will - was) * part * part * (3 - 2 * part) + 0.07 * Math.sin(second * 1.9);
    }

    function drawField() {
      if (!uniforms || !slashes) return;
      gl.uniform1f(uniforms.time, clock);
      const loop = HOLDS.reduce((total, hold) => total + hold + MELT, 0);
      let rest = clock % loop;
      let now = 0;
      while (rest >= HOLDS[now] + MELT) rest -= HOLDS[now++] + MELT;
      const melt = Math.max(0, rest - HOLDS[now]) / MELT;
      gl.uniform3f(uniforms.shapes, now, (now + 1) % HOLDS.length, melt);
      // 99 is long after the last ripple, with the torch fully grown
      gl.uniform1f(uniforms.since, now === 2 ? melt * MELT : now === 3 ? rest + MELT : 99);
      gl.uniform1f(uniforms.look, now === 2 ? lookAt(rest) : 0);

      // The first sweep starts anywhere. After that, one of its waves starts at the torch's flame just as
      // the torch lets go (1.7s into the melt), so the torch becomes that wave.
      const round = Math.floor(clock / loop) + (now === HOLDS.length - 1 ? 1 : 0);
      const letGo = round * loop - MELT + 1.7;
      const flameY = showing * 0.515;
      gl.uniform1f(uniforms.sweep, round === 0 ? seed[0] : Math.PI / 2 + letGo * 0.6
        - (width * 0.5 * 0.75 - flameY * 0.66) / 1000 * 6.6
        - Math.sin(flameY / 290 + letGo * 0.2 + seed[1]) * 0.9);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, slashes);
    }

    function sizeField() {
      width = heroCell.clientWidth;
      height = heroCell.clientHeight;
      if (!uniforms || !width || !height) return;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      fieldCanvas.width = Math.round(width * density);
      fieldCanvas.height = Math.round(height * density);
      gl.viewport(0, 0, fieldCanvas.width, fieldCanvas.height);
      gl.uniform2f(uniforms.size, width, height);
      gl.uniform1f(uniforms.density, density);

      // The grid starts right under the nav bar and is centered across, so no slash is cut off there or
      // at the sides
      const header = document.querySelector(".site-header");
      const top = header ? header.offsetHeight : 0;
      const columns = Math.floor(width / SPACING);
      const left = (width - columns * SPACING) / 2;

      // They show down to Stories where it sits under the text (tablets), and to the bottom of the hero
      // beside it (desktop) or without it (phones, where it's hidden)
      const storiesHeader = heroCell.querySelector(".stories-header");
      const stories = storiesHeader.getBoundingClientRect();
      const hidden = storiesHeader.offsetParent === null;
      const stacked = !hidden && stories.top >= heroCell.querySelector(".hero-main").getBoundingClientRect().bottom;
      showing = stacked ? stories.top - heroCell.getBoundingClientRect().top : height;
      gl.uniform1f(uniforms.showing, showing);

      // Two triangles for each slash
      const points = [];
      for (let row = 0; top + row * SPACING < height; row++) {
        for (let column = 0; column < columns; column++) {
          const n = Math.sin(row * 127.1 + column * 311.7) * 43758.5453;
          const chance = n - Math.floor(n);
          [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => {
            points.push(left + (column + 0.5) * SPACING, top + (row + 0.5) * SPACING, a, b, chance);
          });
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
      slashes = points.length / 5;
      drawField(); // resizing clears the canvas
    }

    function fieldFrame(now) {
      fieldRaf = null;
      if (!onScreen || chatShowing || document.hidden || stillOnly.matches || !uniforms) return;
      fieldRaf = requestAnimationFrame(fieldFrame);
      clock += Math.min(now - lastFrame, 50) / 1000; // no jump after a pause
      lastFrame = now;
      drawField();
    }

    function runField() {
      if (fieldRaf === null) fieldRaf = requestAnimationFrame(fieldFrame);
    }

    if (setUpField()) {
      new ResizeObserver(sizeField).observe(heroCell);
      new IntersectionObserver((entries) => {
        onScreen = entries[entries.length - 1].isIntersecting;
        runField();
      }).observe(heroCell);
      document.addEventListener("visibilitychange", runField);
      stillOnly.addEventListener("change", () => {
        clock = Math.max(clock, 8);
        drawField();
        runField();
      });
      document.addEventListener("herochatchange", (e) => {
        chatShowing = e.detail.active;
        runField();
      });

      // The browser can take the graphics context away (a phone short on memory) and hand it back
      fieldCanvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        uniforms = null;
        showStill(true);
      });
      fieldCanvas.addEventListener("webglcontextrestored", () => {
        if (!setUpField()) return;
        showStill(false);
        sizeField();
        runField();
      });
    } else {
      showStill(true);
    }
  }

  // Case study pages and for-recruiters/: mark the link of the section in view, the last one to pass the top third
  // of the window (or the very last at the bottom of the page)
  const tocLinks = [...document.querySelectorAll(".case-toc a")];
  if (tocLinks.length) {
    const sections = tocLinks.map((link) => document.querySelector(link.hash));
    const markSection = () => {
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const passed = sections.filter((s) => s.getBoundingClientRect().top <= window.innerHeight / 3).length;
      const current = atEnd ? tocLinks.length - 1 : Math.max(0, passed - 1);
      tocLinks.forEach((link, i) => {
        if (i === current) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    };
    window.addEventListener("scroll", markSection, { passive: true });
    window.addEventListener("resize", markSection);
    markSection();
  }
});
