(function () {
  "use strict";

  const DATA = window.HUANPO_DATA;
  const KEYS = {
    profile: "huanpo.profile.v1",
    onboarded: "huanpo.onboarded.v1",
    journal: "huanpo.journal.v1"
  };

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const memoryStore = new Map();
  function readStore(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return memoryStore.has(key) ? memoryStore.get(key) : fallback;
    }
  }
  function writeStore(key, value) {
    memoryStore.set(key, value);
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  const state = {
    profile: readStore(KEYS.profile, null),
    journal: readStore(KEYS.journal, []),
    currentView: "coach",
    profileStep: 1,
    profileMode: "edit",
    filter: "all",
    chatBusy: false,
    quizIndex: 0,
    quizScore: 0,
    quizAnswered: false,
    scenarioDirty: false,
    pendingJudgment: null,
    currentModal: null,
    lastFocused: null
  };

  const viewLabels = {
    coach: "决策陪练",
    indices: "指数解剖",
    scenario: "情景推演",
    journal: "判断本"
  };

  const els = {
    pageTitle: $("#pageTitle"),
    todayLabel: $("#todayLabel"),
    chatMessages: $("#chatMessages"),
    chatForm: $("#chatForm"),
    chatInput: $("#chatInput"),
    sendButton: $(".send-button"),
    quickPrompts: $("#quickPrompts"),
    profileName: $("#profileName"),
    profileUpdated: $("#profileUpdated"),
    clarityValue: $("#clarityValue"),
    clarityRing: $("#clarityRing"),
    clarityTitle: $("#clarityTitle"),
    clarityDesc: $("#clarityDesc"),
    factAmount: $("#factAmount"),
    factHorizon: $("#factHorizon"),
    factDrawdown: $("#factDrawdown"),
    factBuffer: $("#factBuffer"),
    observationList: $("#observationList"),
    scenarioAmount: $("#scenarioAmount"),
    marketSlider: $("#marketSlider"),
    fxSlider: $("#fxSlider"),
    marketOutput: $("#marketOutput"),
    fxOutput: $("#fxOutput"),
    scenarioEnd: $("#scenarioEnd"),
    scenarioStart: $("#scenarioStart"),
    scenarioDelta: $("#scenarioDelta"),
    indexImpact: $("#indexImpact"),
    fxImpact: $("#fxImpact"),
    totalImpact: $("#totalImpact"),
    barStart: $("#barStart"),
    barMarket: $("#barMarket"),
    barFinal: $("#barFinal"),
    barStartLabel: $("#barStartLabel"),
    barMarketLabel: $("#barMarketLabel"),
    barFinalLabel: $("#barFinalLabel"),
    quizContent: $("#quizContent"),
    journalList: $("#journalList"),
    statTotal: $("#statTotal"),
    statPending: $("#statPending"),
    statReviewed: $("#statReviewed"),
    profileModal: $("#profileModal"),
    profileForm: $("#profileForm"),
    profileNameInput: $("#profileNameInput"),
    techShareOutput: $("#techShareOutput"),
    prevProfileStep: $("#prevProfileStep"),
    nextProfileStep: $("#nextProfileStep"),
    saveProfileBtn: $("#saveProfileBtn"),
    judgmentModal: $("#judgmentModal"),
    judgmentForm: $("#judgmentForm"),
    confidenceOutput: $("#confidenceOutput"),
    reviewModal: $("#reviewModal"),
    reviewForm: $("#reviewForm"),
    reviewMemory: $("#reviewMemory"),
    toast: $("#toast")
  };

  /* ---------- Formatting ---------- */
  function escapeHTML(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }
  function formatMoney(value) {
    const number = Number(value) || 0;
    const sign = number < 0 ? "−" : "";
    return `${sign}¥${Math.round(Math.abs(number)).toLocaleString("zh-CN")}`;
  }
  function formatSignedMoney(value) {
    const number = Number(value) || 0;
    if (Math.round(number) === 0) return "¥0";
    return `${number > 0 ? "+" : "−"}¥${Math.round(Math.abs(number)).toLocaleString("zh-CN")}`;
  }
  function formatPercent(value, digits = 0) {
    return `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}%`;
  }
  function formatSignedPercent(value, digits = 1) {
    if (Math.abs(value) < 0.05) return "0%";
    return `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(digits)}%`;
  }
  function dateText(value) {
    const date = value ? new Date(value) : new Date();
    return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")}`;
  }
  function shortDateText(value) {
    const date = value ? new Date(value) : new Date();
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }
  function fullDateText(value) {
    const date = value instanceof Date ? value : new Date(value);
    const week = ["日", "一", "二", "三", "四", "五", "六"][date.getDay()];
    return `${date.getMonth() + 1}月${date.getDate()}日 星期${week}`;
  }
  function confidenceText(value) {
    if (value >= 80) return "很有把握";
    if (value >= 60) return "较有把握";
    if (value >= 40) return "把握一般";
    return "把握较低";
  }
  function greeting() {
    const hour = new Date().getHours();
    if (hour < 6) return "夜深了";
    if (hour < 11) return "早上好";
    if (hour < 14) return "中午好";
    if (hour < 18) return "下午好";
    return "晚上好";
  }

  /* ---------- Modal utilities ---------- */
  function openModal(element) {
    state.lastFocused = document.activeElement;
    state.currentModal = element;
    element.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => {
      const autofocus =
        element.querySelector("input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled])") ||
        element.querySelector("button:not([disabled])");
      if (autofocus) autofocus.focus({ preventScroll: true });
    }, 40);
  }
  function closeModal(element) {
    if (!element) return;
    element.hidden = true;
    state.currentModal = null;
    document.body.style.overflow = "";
    if (state.lastFocused && typeof state.lastFocused.focus === "function") {
      state.lastFocused.focus({ preventScroll: true });
    }
  }
  function trapFocus(event) {
    if (event.key !== "Tab" || !state.currentModal) return;
    const focusable = $$(
      'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      state.currentModal
    ).filter((node) => node.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => els.toast.classList.remove("is-visible"), 2600);
  }

  /* ---------- Navigation ---------- */
  function showView(view, updateHash = true) {
    if (!viewLabels[view]) return;
    state.currentView = view;
    $$("[data-view-panel]").forEach((panel) => {
      const active = panel.dataset.viewPanel === view;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
    $$(".nav-item, .mobile-nav-item").forEach((item) => {
      const active = item.dataset.view === view;
      item.classList.toggle("is-active", active);
      if (item.classList.contains("nav-item")) {
        item.setAttribute("aria-current", active ? "page" : "false");
      }
    });
    els.pageTitle.textContent = viewLabels[view];
    document.title = `${viewLabels[view]} · 缓坡`;
    if (updateHash) {
      try { history.replaceState(null, "", `#${view}`); } catch (error) { /* 本地文件预览时允许省略地址同步 */ }
    }
    window.scrollTo({ top: 0, behavior: "auto" });
    if (view === "journal") renderJournal();
    if (view === "scenario") renderScenario();
  }

  /* ---------- Profile calculations ---------- */
  function emergencyLabel(months) {
    if (!months) return "未设置";
    if (months < 3) return "不足 3 个月";
    if (months <= 6) return `约 ${months} 个月`;
    return "6 个月以上";
  }
  function getProfileMetrics(profile = state.profile) {
    if (!profile) {
      return {
        clarity: 0,
        ratio: 0,
        observations: [
          { tone: "neutral", title: "还没有决策底盘", desc: "先记录金额、期限与回撤上限，陪练才能把问题问得更具体。" }
        ]
      };
    }
    const ratio = profile.investable > 0 ? profile.amount / profile.investable : 0;
    const filled = [profile.investable > 0, profile.amount > 0, Boolean(profile.horizon), Boolean(profile.drawdown), profile.emergency > 0].filter(Boolean).length;
    const clarity = Math.round((filled / 5) * 100);
    const observations = [];

    if (profile.emergency < 3) {
      observations.push({
        tone: "warn",
        title: "安全垫偏薄",
        desc: "应急金不足 3 个月时，短期支出可能迫使你在不利时点改变计划。"
      });
    } else if (profile.emergency <= 6) {
      observations.push({
        tone: "neutral",
        title: "安全垫中等",
        desc: "已有数月缓冲，但仍要区分应急金与长期不用的钱。"
      });
    } else {
      observations.push({
        tone: "ok",
        title: "安全垫较充足",
        desc: "应急金覆盖 6 个月以上，仍需单独区分近期确定要用的资金。"
      });
    }

    if (ratio > 0.35) {
      observations.push({
        tone: "warn",
        title: "单笔占比较高",
        desc: `计划金额约占可投资资产的 ${Math.round(ratio * 100)}%。占比越高，单一判断对整体财务的影响越大。`
      });
    } else if (ratio > 0.2) {
      observations.push({
        tone: "neutral",
        title: "单笔占比需留意",
        desc: `计划金额约占可投资资产的 ${Math.round(ratio * 100)}%，需要和已有资产放在一起看。`
      });
    } else {
      observations.push({
        tone: "ok",
        title: "单笔占比较低",
        desc: `计划金额约占可投资资产的 ${Math.round(ratio * 100)}%，仍不代表指数内部不集中。`
      });
    }

    if (profile.horizon === "1年以内" && profile.drawdown >= 10) {
      observations.push({
        tone: "warn",
        title: "期限与波动有张力",
        desc: "一年内可能要用的钱，遇到较深回撤时，未必有时间等待恢复。"
      });
    } else if (profile.horizon === "1年以内") {
      observations.push({
        tone: "neutral",
        title: "期限较短",
        desc: "资金期限较短时，先确认自己在意的是流动性，还是短期波动。"
      });
    } else {
      observations.push({
        tone: "ok",
        title: "期限条件已写明",
        desc: `这笔钱按 ${profile.horizon} 不用的假设来推演，仍要预留意外支出空间。`
      });
    }

    if (profile.techShare >= 40) {
      observations.push({
        tone: "warn",
        title: "科技暴露偏高",
        desc: `你自报现有资产中科技类约占 ${profile.techShare}%，新增科技权重较高的指数会叠加暴露。`
      });
    } else if (profile.hasFX) {
      observations.push({
        tone: "neutral",
        title: "已有外币暴露",
        desc: "新增海外指数前，把已有外币资产一起算，避免把同一汇率风险重复计算。"
      });
    } else {
      observations.push({
        tone: "neutral",
        title: "会新增汇率变量",
        desc: "以人民币衡量海外指数时，汇率变化会放大或抵消指数本身的变化。"
      });
    }

    const priority = { warn: 0, neutral: 1, ok: 2 };
    observations.sort((a, b) => priority[a.tone] - priority[b.tone]);
    return { clarity, ratio, observations: observations.slice(0, 4) };
  }

  function renderProfile() {
    const profile = state.profile;
    const metrics = getProfileMetrics(profile);
    const circumference = 2 * Math.PI * 45;
    els.clarityRing.setAttribute("stroke-dasharray", `${(metrics.clarity / 100) * circumference} ${circumference}`);
    els.clarityValue.textContent = `${metrics.clarity}%`;

    if (!profile) {
      els.profileName.textContent = "朋友";
      els.profileUpdated.textContent = "参数尚未建立";
      els.clarityTitle.textContent = "先建立你的参数";
      els.clarityDesc.textContent = "不评估你“适不适合投资”，只看决策条件是否说清楚。";
      els.factAmount.textContent = "未设置";
      els.factHorizon.textContent = "未设置";
      els.factDrawdown.textContent = "未设置";
      els.factBuffer.textContent = "未设置";
    } else {
      els.profileName.textContent = profile.name || "朋友";
      els.profileUpdated.textContent = `${shortDateText(profile.updatedAt)}更新`;
      els.clarityTitle.textContent = metrics.clarity >= 80 ? "条件已经比较清楚" : metrics.clarity >= 50 ? "还差几个关键约束" : "先把关键条件补齐";
      els.clarityDesc.textContent = "这个百分比只表示参数完整度，不代表投资适合度或收益概率。";
      els.factAmount.textContent = formatMoney(profile.amount);
      els.factHorizon.textContent = profile.horizon || "未设置";
      els.factDrawdown.textContent = profile.drawdown ? `约 ${profile.drawdown}%` : "未设置";
      els.factBuffer.textContent = emergencyLabel(profile.emergency);
    }

    els.observationList.innerHTML = metrics.observations.map((item) => `
      <div class="observation-item">
        <span class="observation-mark is-${item.tone}">
          <svg class="icon"><use href="${item.tone === "warn" ? "#i-info" : item.tone === "ok" ? "#i-check" : "#i-clock"}"></use></svg>
        </span>
        <div class="observation-copy">
          <strong>${escapeHTML(item.title)}</strong>
          <p>${escapeHTML(item.desc)}</p>
        </div>
      </div>
    `).join("");

    $$(".agent-identity span").forEach((node) => {
      if (node.querySelector(".status-dot")) {
        node.lastChild.textContent = profile ? " 已读取你的决策参数" : " 等待你建立决策参数";
      }
    });
  }

  /* ---------- Profile modal and wizard ---------- */
  function setProfileStep(step) {
    state.profileStep = step;
    $$(".wizard-step", els.profileForm).forEach((panel) => {
      const active = Number(panel.dataset.step) === step;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
    $$("[data-step-dot]").forEach((dot) => {
      const index = Number(dot.dataset.stepDot);
      dot.classList.toggle("is-active", index === step);
      dot.classList.toggle("is-done", index < step);
    });
    els.prevProfileStep.hidden = step === 1;
    els.nextProfileStep.hidden = step === 3;
    els.saveProfileBtn.hidden = step !== 3;
    const focusTarget = $(`.wizard-step[data-step="${step}"] input, .wizard-step[data-step="${step}"] select`, els.profileForm);
    if (focusTarget) setTimeout(() => focusTarget.focus({ preventScroll: true }), 30);
  }

  function fillProfileForm() {
    const profile = state.profile;
    els.profileForm.reset();
    els.profileNameInput.value = profile?.name || "";
    const investable = els.profileForm.elements.investable;
    const amount = els.profileForm.elements.amount;
    const emergency = els.profileForm.elements.emergency;
    const horizon = els.profileForm.elements.horizon;
    const drawdown = els.profileForm.elements.drawdown;
    const techShare = els.profileForm.elements.techShare;
    const hasFX = els.profileForm.elements.hasFX;
    const goal = els.profileForm.elements.goal;

    investable.value = profile?.investable ?? "";
    amount.value = profile?.amount ?? "";
    if (profile?.emergency) {
      const radio = $$('input[name="emergency"]', els.profileForm).find((input) => Number(input.value) === Number(profile.emergency));
      if (radio) radio.checked = true;
    }
    horizon.value = profile?.horizon || "";
    drawdown.value = profile?.drawdown ? String(profile.drawdown) : "";
    techShare.value = profile?.techShare ?? 0;
    hasFX.checked = Boolean(profile?.hasFX);
    goal.value = profile?.goal || "看懂指数";
    els.techShareOutput.textContent = `${techShare.value}%`;
  }

  function openProfileModal(mode = "edit") {
    if (state.currentModal) closeModal(state.currentModal);
    state.profileMode = mode;
    fillProfileForm();
    setProfileStep(1);
    openModal(els.profileModal);
  }

  function validateProfileStep(step) {
    if (step === 1) {
      const investable = Number(els.profileForm.elements.investable.value);
      const amount = Number(els.profileForm.elements.amount.value);
      if (!Number.isFinite(investable) || investable <= 0) {
        showToast("请填写大于 0 的可投资资产");
        els.profileForm.elements.investable.focus();
        return false;
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        showToast("请填写大于 0 的计划金额");
        els.profileForm.elements.amount.focus();
        return false;
      }
      if (amount > investable) {
        showToast("计划金额不能高于可投资资产总额");
        els.profileForm.elements.amount.focus();
        return false;
      }
    }
    if (step === 2) {
      const emergency = els.profileForm.elements.emergency.value;
      if (!emergency) {
        showToast("请选择应急金覆盖情况");
        return false;
      }
      if (!els.profileForm.elements.horizon.value) {
        showToast("请选择这笔钱多久不用");
        els.profileForm.elements.horizon.focus();
        return false;
      }
      if (!els.profileForm.elements.drawdown.value) {
        showToast("请选择可接受的最大账面回撤");
        els.profileForm.elements.drawdown.focus();
        return false;
      }
    }
    return true;
  }

  function saveProfile(event) {
    event.preventDefault();
    if (!validateProfileStep(2) || !validateProfileStep(1)) return;
    const form = els.profileForm.elements;
    const wasEmpty = !state.profile;
    const profile = {
      name: String(form.name.value || "").trim() || "朋友",
      investable: Number(form.investable.value),
      amount: Number(form.amount.value),
      emergency: Number(form.emergency.value),
      horizon: form.horizon.value,
      drawdown: Number(form.drawdown.value),
      techShare: Number(form.techShare.value),
      hasFX: form.hasFX.checked,
      goal: form.goal.value,
      updatedAt: Date.now()
    };
    state.profile = profile;
    writeStore(KEYS.profile, profile);
    writeStore(KEYS.onboarded, true);
    renderProfile();
    closeModal(els.profileModal);
    if (!state.scenarioDirty) {
      els.scenarioAmount.value = String(profile.amount);
    }
    renderScenario();
    if (wasEmpty) {
      resetChat();
      showToast("决策底盘已建立，只保存在本机");
    } else {
      showToast("决策参数已更新");
      addMessage("assistant", `
        <p>参数已经更新。我会用新的金额、期限和回撤上限继续追问，不把旧结论直接套到新条件上。</p>
        <div class="inline-actions">
          <button class="inline-action" type="button" data-prompt="帮我做一次理财体检">重新体检</button>
          <button class="inline-action" type="button" data-view-jump="scenario">打开情景推演</button>
        </div>
      `);
    }
  }

  function closeProfileWithDismiss() {
    if (!state.profile) writeStore(KEYS.onboarded, true);
    closeModal(els.profileModal);
    if (!state.profile) {
      addMessage("assistant", `
        <p>没问题，参数可以稍后再补。先看一个概念也可以，但和金额、期限有关的问题，我会先追问条件。</p>
        <div class="inline-actions">
          <button class="inline-action" type="button" data-prompt="比较纳斯达克100和日经225">先比较两个指数</button>
          <button class="inline-action" type="button" data-open-profile>现在补上参数</button>
        </div>
      `);
    }
  }

  /* ---------- Chat ---------- */
  function addMessage(role, content, options = {}) {
    const node = document.createElement("div");
    node.className = `message ${role === "user" ? "user" : "assistant"}`;
    if (role === "assistant") {
      const avatar = document.createElement("span");
      avatar.className = "message-avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = "坡";
      node.appendChild(avatar);
    }
    const body = document.createElement("div");
    body.className = "message-content";
    if (role === "assistant") {
      const name = document.createElement("span");
      name.className = "message-name";
      name.textContent = "缓坡陪练";
      body.appendChild(name);
      const text = document.createElement("div");
      text.className = "agent-text";
      if (options.textOnly) {
        const p = document.createElement("p");
        p.textContent = content;
        text.appendChild(p);
      } else {
        text.innerHTML = content;
      }
      body.appendChild(text);
    } else {
      const text = document.createElement("div");
      text.textContent = content;
      body.appendChild(text);
    }
    node.appendChild(body);
    els.chatMessages.appendChild(node);
    requestAnimationFrame(() => {
      els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
    });
    return node;
  }

  function showTyping() {
    const node = document.createElement("div");
    node.className = "message assistant";
    node.innerHTML = `
      <span class="message-avatar" aria-hidden="true">坡</span>
      <div class="message-content">
        <span class="message-name">缓坡陪练</span>
        <div class="agent-text"><span class="typing" aria-label="正在思考"><i></i><i></i><i></i></span></div>
      </div>
    `;
    els.chatMessages.appendChild(node);
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
    return node;
  }

  async function respondWith(content, delay = 540) {
    if (state.chatBusy) return;
    state.chatBusy = true;
    els.sendButton.disabled = true;
    const typing = showTyping();
    await sleep(delay);
    typing.remove();
    addMessage("assistant", content);
    state.chatBusy = false;
    els.sendButton.disabled = false;
    els.chatInput.focus({ preventScroll: true });
  }

  function profileSummaryCard() {
    const p = state.profile;
    return `
      <div class="chat-card">
        <div class="chat-card-title"><strong>已读取的决策参数</strong><span>仅本机保存</span></div>
        <div class="scenario-mini-row"><span>计划金额</span><strong>${formatMoney(p.amount)}</strong></div>
        <div class="scenario-mini-row"><span>资金期限</span><strong>${escapeHTML(p.horizon)}</strong></div>
        <div class="scenario-mini-row"><span>回撤上限</span><strong>约 ${p.drawdown}%</strong></div>
      </div>
    `;
  }

  function healthCard() {
    if (!state.profile) return missingProfileMessage();
    const metrics = getProfileMetrics();
    const items = [
      {
        label: "安全垫",
        value: emergencyLabel(state.profile.emergency),
        desc: state.profile.emergency < 3 ? "短期支出可能打乱计划" : "仍需区分应急金与长钱",
        tone: state.profile.emergency < 3 ? "warn" : "ok"
      },
      {
        label: "单笔占比",
        value: `${Math.round(metrics.ratio * 100)}%`,
        desc: metrics.ratio > 0.35 ? "单一判断影响较大" : "仍需看指数内部集中度",
        tone: metrics.ratio > 0.35 ? "warn" : metrics.ratio > 0.2 ? "neutral" : "ok"
      },
      {
        label: "期限",
        value: state.profile.horizon,
        desc: state.profile.horizon === "1年以内" && state.profile.drawdown >= 10 ? "与较高回撤容忍存在张力" : "需要预留意外支出空间",
        tone: state.profile.horizon === "1年以内" && state.profile.drawdown >= 10 ? "warn" : "neutral"
      },
      {
        label: "汇率",
        value: state.profile.hasFX ? "已有外币暴露" : "新增汇率变量",
        desc: "人民币结果 = 指数变化 × 汇率变化",
        tone: "neutral"
      }
    ];
    return `
      <p>先做一次<strong>决策体检</strong>。这些不是“合格或不合格”，只是四个需要你亲口解释的观察点。</p>
      <div class="chat-card">
        <div class="chat-card-title"><strong>四格观察</strong><span>基于你填写的信息</span></div>
        <div class="health-grid">
          ${items.map((item) => `
            <div class="health-item is-${item.tone}">
              <span>${item.label}</span>
              <strong>${escapeHTML(item.value)}</strong>
              <small>${escapeHTML(item.desc)}</small>
            </div>
          `).join("")}
        </div>
      </div>
      <div class="followup"><b>先别急着改计划。</b>四个观察点里，哪个最出乎你的意料？把它说清楚，比立刻做出一个动作更重要。</div>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-prompt="如果指数下跌20%，我的钱会怎样">继续做压力推演</button>
        <button class="inline-action" type="button" data-open-profile>调整决策参数</button>
      </div>
      <p class="agent-disclaimer">这是学习型检查，不是风险评级或适当性结论，也不构成投资建议。</p>
    `;
  }

  function missingProfileMessage() {
    return `
      <p>在算任何数字前，我需要先知道三件事：<strong>金额、期限、回撤上限</strong>。否则“风险大不大”只是一句空话。</p>
      <div class="followup">花三分钟建立决策底盘。只保存在当前浏览器，不上传，也不用于推荐具体产品。</div>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-open-profile>建立决策底盘</button>
        <button class="inline-action" type="button" data-view-jump="indices">先看指数解剖</button>
      </div>
    `;
  }

  function compareReply() {
    return `
      <p>先记住一句话：<strong>纳斯达克100看“谁的市值大”，日经225看“谁的股价高”。</strong>两套规则会把不同的变化放大。</p>
      <div class="chat-card">
        <div class="chat-card-title"><strong>规则差异</strong><span>定性比较，非实时权重</span></div>
        <div class="compare-mini">
          <div><b>纳斯达克100</b><p>调整后市值加权，科技与成长权重通常较高。大型公司对指数方向影响更明显，计价货币是美元。</p></div>
          <div><b>日经225</b><p>价格加权，股价越高影响越大。制造、消费与科技并存，计价货币是日元。</p></div>
        </div>
      </div>
      <div class="followup"><b>共同点：</b>人民币投资者都不能只看指数本身，还要理解计价货币对人民币的变化，以及产品费用、跟踪误差和交易时区。</div>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-view-jump="indices">进入指数解剖</button>
        <button class="inline-action" type="button" data-prompt="帮我做一次理财体检">先看看我的条件</button>
      </div>
    `;
  }

  function scenarioReply(matchText) {
    if (!state.profile) {
      return `
        <p>推演需要一个具体金额，否则只能得到抽象百分比。先补上计划金额和资金期限。</p>
        ${missingProfileMessage()}
      `;
    }
    const matched = String(matchText).match(/(\d{1,2})\s*%/);
    const market = matched ? -Math.min(100, Math.max(0, Number(matched[1]))) : -20;
    const fx = -5;
    const amount = state.profile.amount;
    const final = amount * (1 + market / 100) * (1 + fx / 100);
    const delta = final - amount;
    return `
      <p>按你当前的计划金额，做一个<strong>假设推演</strong>：指数 ${formatPercent(market)}，计价货币对人民币 ${formatPercent(fx)}。</p>
      <div class="chat-card">
        <div class="chat-card-title"><strong>压力结果</strong><span>不是预测</span></div>
        <div class="scenario-mini-row"><span>起始金额</span><strong>${formatMoney(amount)}</strong></div>
        <div class="scenario-mini-row"><span>期末账面</span><strong>${formatMoney(final)}</strong></div>
        <div class="scenario-mini-row"><span>金额变化</span><strong class="${delta < 0 ? "negative" : "positive"}">${formatSignedMoney(delta)}</strong></div>
      </div>
      <div class="followup"><b>现在问题不是“会不会发生”，而是：</b>如果真的变成这个数字，而这个期限又没有到，你会怎么做？如果答案需要临时想，说明计划还不够具体。</div>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-view-jump="scenario">调整变量再推演</button>
        <button class="inline-action" type="button" data-new-judgment>把这个判断写下来</button>
      </div>
    `;
  }

  function adviceBoundaryReply() {
    return `
      <p>我不能替你判断“该不该买”，也不推荐具体产品。<strong>这不是回避，而是这类结论需要牌照、适当性评估和对你的完整情况负责。</strong></p>
      <p>我能做的是把决定拆开：这笔钱什么时候用、最坏会失去多少、你是否已有重复暴露、当初什么情况说明判断错了。</p>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-prompt="帮我做一次理财体检">先做决策体检</button>
        <button class="inline-action" type="button" data-prompt="比较纳斯达克100和日经225">理解指数规则</button>
        <button class="inline-action" type="button" data-view-jump="scenario">推演压力情景</button>
      </div>
      <p class="agent-disclaimer">缓坡是学习与决策复盘工具，不提供投资顾问服务。</p>
    `;
  }

  function predictionBoundaryReply() {
    return `
      <p><strong>我不预测涨跌，也不给目标点位。</strong>短期价格由太多不可知变量共同决定，把猜测包装成“智能判断”只会制造虚假的确定感。</p>
      <p>更有用的做法，是先把三种情况摆出来：温和回撤、典型压力、极端压力，分别看自己能不能承受、会不会改变原计划。</p>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-view-jump="scenario">做一次压力推演</button>
        <button class="inline-action" type="button" data-prompt="帮我做一次理财体检">检查我的决策条件</button>
      </div>
    `;
  }

  function journalReply() {
    return `
      <p>可以。好的判断不是“我觉得会涨”，而是能被事后检验：<strong>当时依据什么、有多大把握、什么情况说明自己错了。</strong></p>
      <div class="followup">建议先写一条与行为有关的判断，例如：“如果账面下跌 20%，我不会因为害怕而在计划期限前卖出。”这里不统计收益，只检查你是否兑现了过程。</div>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-new-judgment>写第一条判断</button>
        <button class="inline-action" type="button" data-view-jump="journal">打开判断本</button>
      </div>
    `;
  }

  function conceptReply(text) {
    if (/(回撤|波动)/.test(text)) {
      return `
        <p><strong>回撤</strong>不是“某一天跌了多少”，而是从阶段高点跌到之后低点的幅度。比如从 ¥10,000 跌到 ¥8,000，回撤就是 20%。</p>
        <p>它重要，是因为会改变人的行为：账面下跌时，原本写在纸上的“能接受”，可能变成临时操作。所以情景推演要同时问：跌到这里时，我会怎么做？</p>
        <div class="inline-actions">
          <button class="inline-action" type="button" data-view-jump="scenario">亲手推演一次</button>
          <button class="inline-action" type="button" data-new-judgment>写下最坏情景下的行动</button>
        </div>
      `;
    }
    if (/(市值加权|价格加权|编制|规则)/.test(text)) {
      return `
        <p><strong>市值加权</strong>看公司总市值，公司越大，指数里的话语权通常越高；<strong>价格加权</strong>看单股价格，股价越高，单位价格变化对指数的影响越大。</p>
        <p>这两种规则都不能说明未来收益高低。它们只解释：同样一段市场变化，为什么两个指数会给出不同幅度的反应。</p>
        <div class="inline-actions">
          <button class="inline-action" type="button" data-view-jump="indices">并排看懂两个指数</button>
          <button class="inline-action" type="button" data-prompt="纳斯达克100和日经225有什么区别">看具体差异</button>
        </div>
      `;
    }
    if (/(汇率|外币|人民币)/.test(text)) {
      return `
        <p>看海外指数的人民币结果，可以先用一个近似框架：<strong>人民币结果 ≈ 指数本身变化 × 计价货币对人民币变化</strong>。</p>
        <p>汇率可能放大，也可能抵消指数涨跌。它不是一个附加的小数点，而是海外资产结果的一部分。</p>
        <div class="inline-actions">
          <button class="inline-action" type="button" data-view-jump="scenario">调汇率变量看看</button>
          <button class="inline-action" type="button" data-prompt="比较纳斯达克100和日经225">看币种差异</button>
        </div>
      `;
    }
    return `
      <p>与其背定义，不如用一个可以自己复述的例子来理解。你可以指定一个词：<strong>回撤、市值加权、价格加权、汇率</strong>，我会把它拆成“是什么、为什么重要、怎样验证”。</p>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-prompt="什么是回撤">什么是回撤</button>
        <button class="inline-action" type="button" data-prompt="什么是市值加权">什么是市值加权</button>
        <button class="inline-action" type="button" data-prompt="汇率为什么影响收益">汇率的影响</button>
      </div>
    `;
  }

  function buildReply(text) {
    const normalized = text.trim();
    if (!normalized) return "";
    if (/(预测|会涨|会跌|能涨|能跌|涨不涨|跌不跌|目标价|点位|抄底|见底|牛市|熊市)/.test(normalized)) {
      return predictionBoundaryReply();
    }
    if (/(什么是|是什么意思|怎么理解|解释一下|定义|为什么.*(回撤|汇率|加权|波动)|(回撤|汇率|加权|波动).*为什么)/.test(normalized)) {
      return conceptReply(normalized);
    }
    if (/(买什么|买哪只|该不该买|能不能买|可以买|能买吗|该买吗|值得买吗|想买|要买|买入|卖出|推荐|加仓|减仓|仓位|梭哈|稳赚|保证收益|赚多少|收益多少|回报多少|杠杆|借钱|理财建议|给.*建议)/.test(normalized)) {
      return adviceBoundaryReply();
    }
    if (/(下跌|回撤|压力|汇率|亏损|亏多少|跌20|跌 20)/.test(normalized)) {
      return scenarioReply(normalized);
    }
    if (/(判断|记录|复盘|日志|写下)/.test(normalized)) {
      return journalReply();
    }
    if (/(比较|区别|不同|纳指|纳斯达克|日经|指数)/.test(normalized)) {
      return compareReply();
    }
    if (/(体检|诊断|检查|条件|画像|参数)/.test(normalized)) {
      return healthCard();
    }
    if (/(应急|安全垫|几个月|期限)/.test(normalized)) {
      if (!state.profile) return missingProfileMessage();
      return `
        <p>你的应急金覆盖情况是<strong>${escapeHTML(emergencyLabel(state.profile.emergency))}</strong>，计划资金期限是 <strong>${escapeHTML(state.profile.horizon)}</strong>。</p>
        <p>先分清两类钱：近期确定要用的钱，不能拿来验证长期波动；只有确定期限内不用的钱，才有资格进入更长期的情景推演。应急金本身也需要单独放置，不参与“最坏能亏多少”的测试。</p>
        <div class="inline-actions">
          <button class="inline-action" type="button" data-prompt="帮我做一次理财体检">看完整四格观察</button>
          <button class="inline-action" type="button" data-open-profile>调整安全垫</button>
        </div>
      `;
    }
    if (/(你好|在吗|嗨|开始|怎么用)/.test(normalized)) {
      return `
        <p>我在。你可以直接问一个具体问题，也可以从下面三条路里选一条。</p>
        <div class="inline-actions">
          <button class="inline-action" type="button" data-prompt="帮我做一次理财体检">先看我的决策条件</button>
          <button class="inline-action" type="button" data-prompt="比较纳斯达克100和日经225">比较两个指数</button>
          <button class="inline-action" type="button" data-new-judgment>写下一个判断</button>
        </div>
      `;
    }
    if (/(谢谢|明白|懂了|收到)/.test(normalized)) {
      return `<p>不用客气。把结论留在这里不算完成，下一次回看时的解释，才是真正属于你的部分。</p>`;
    }
    return `
      <p>这个问题我不想用一句结论糊弄你。先把问题落到一个能被检验的场景里，会更容易看清。</p>
      <p>你现在更关心哪一块：<strong>指数规则、金额与期限、最坏情景，还是自己的判断过程？</strong></p>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-prompt="比较纳斯达克100和日经225">指数规则</button>
        <button class="inline-action" type="button" data-prompt="帮我做一次理财体检">金额与期限</button>
        <button class="inline-action" type="button" data-prompt="如果指数下跌20%，我的钱会怎样">最坏情景</button>
        <button class="inline-action" type="button" data-new-judgment>判断过程</button>
      </div>
    `;
  }

  function sendText(text) {
    const clean = String(text || "").trim();
    if (!clean || state.chatBusy) return;
    addMessage("user", clean);
    els.chatInput.value = "";
    autoResizeInput();
    respondWith(buildReply(clean));
  }

  function resetChat() {
    els.chatMessages.innerHTML = "";
    if (!state.profile) {
      addMessage("assistant", `
        <p>${greeting()}，我是<strong>缓坡</strong>。先不聊“买什么”，我们先把一个决定的条件说清楚。</p>
        <p>给我三分钟，记录可投资金额、资金期限与能接受的最大回撤。之后可以体检、看指数、做压力推演。</p>
        <div class="inline-actions">
          <button class="inline-action" type="button" data-open-profile>建立决策底盘</button>
          <button class="inline-action" type="button" data-prompt="比较纳斯达克100和日经225">先比较两个指数</button>
        </div>
        <p class="agent-disclaimer">缓坡不推荐具体标的，不预测涨跌，也不承诺收益。</p>
      `);
      requestAnimationFrame(() => { els.chatMessages.scrollTop = 0; });
      return;
    }
    addMessage("assistant", `
      <p>${greeting()}，${escapeHTML(state.profile.name)}。你的参数我已经记住，但不会把它当作“适合买什么”的答案。</p>
      ${profileSummaryCard()}
      <p>今天可以从哪里开始？</p>
      <div class="inline-actions">
        <button class="inline-action" type="button" data-prompt="帮我做一次理财体检">做一次决策体检</button>
        <button class="inline-action" type="button" data-prompt="比较纳斯达克100和日经225">看懂指数差异</button>
        <button class="inline-action" type="button" data-view-jump="scenario">推演最坏情景</button>
      </div>
    `);
    requestAnimationFrame(() => { els.chatMessages.scrollTop = 0; });
  }

  function autoResizeInput() {
    els.chatInput.style.height = "auto";
    els.chatInput.style.height = `${Math.min(110, els.chatInput.scrollHeight)}px`;
  }

  /* ---------- Scenario ---------- */
  function updateRangeFill(input) {
    const min = Number(input.min);
    const max = Number(input.max);
    const value = Number(input.value);
    const percent = ((value - min) / (max - min)) * 100;
    input.style.setProperty("--fill", `${percent}%`);
  }

  function setPresetActive() {
    const market = Number(els.marketSlider.value);
    const fx = Number(els.fxSlider.value);
    $$(".preset-buttons button").forEach((button) => {
      button.classList.toggle("is-active", Number(button.dataset.preset) === market && Number(button.dataset.fx) === fx);
    });
  }

  function renderScenario() {
    const amount = Math.max(0, Number(els.scenarioAmount.value) || 0);
    const market = clamp(Number(els.marketSlider.value), -50, 0);
    const fx = clamp(Number(els.fxSlider.value), -15, 15);
    const afterMarket = amount * (1 + market / 100);
    const afterFX = afterMarket * (1 + fx / 100);
    const totalDelta = afterFX - amount;
    const fxDelta = afterFX - afterMarket;
    const indexDelta = afterMarket - amount;

    els.marketOutput.textContent = formatPercent(market);
    els.fxOutput.textContent = formatSignedPercent(fx, 0);
    els.scenarioStart.textContent = formatMoney(amount);
    els.scenarioEnd.textContent = formatMoney(afterFX);
    els.scenarioDelta.textContent = formatSignedMoney(totalDelta);
    els.scenarioDelta.className = totalDelta < 0 ? "negative" : totalDelta > 0 ? "positive" : "";
    els.indexImpact.textContent = formatSignedMoney(indexDelta);
    els.fxImpact.textContent = formatSignedMoney(fxDelta);
    els.totalImpact.textContent = amount > 0 ? formatSignedPercent((totalDelta / amount) * 100) : "0%";
    els.totalImpact.className = totalDelta < 0 ? "negative" : totalDelta > 0 ? "positive" : "";

    const denominator = Math.max(amount, 1);
    const startWidth = amount > 0 ? 100 : 2;
    const marketWidth = amount > 0 ? clamp((afterMarket / denominator) * 100, 2, 100) : 2;
    const finalWidth = amount > 0 ? clamp((afterFX / denominator) * 100, 2, 100) : 2;
    els.barStart.style.width = `${startWidth}%`;
    els.barMarket.style.width = `${marketWidth}%`;
    els.barFinal.style.width = `${finalWidth}%`;
    els.barStartLabel.textContent = formatMoney(amount);
    els.barMarketLabel.textContent = formatMoney(afterMarket);
    els.barFinalLabel.textContent = formatMoney(afterFX);

    updateRangeFill(els.marketSlider);
    updateRangeFill(els.fxSlider);
    setPresetActive();
  }

  function openScenarioJudgment() {
    const amount = Math.max(0, Number(els.scenarioAmount.value) || 0);
    const market = clamp(Number(els.marketSlider.value), -50, 0);
    const fx = clamp(Number(els.fxSlider.value), -15, 15);
    const afterFX = amount * (1 + market / 100) * (1 + fx / 100);
    state.pendingJudgment = {
      statement: `我正在评估：如果投入 ${formatMoney(amount)} 后遇到指数 ${formatPercent(market)}、计价货币对人民币 ${formatSignedPercent(fx, 0)} 的压力情景，账面约为 ${formatMoney(afterFX)}，我是否仍能按原计划行动？`,
      evidence: "推演结果来自简化公式，未计费用、税费与跟踪误差。指数与汇率假设都是压力测试，不是预测。",
      invalidation: "如果这笔钱在计划期限前需要动用，或实际波动已经影响基本生活与学习支出，这个判断需要重做。"
    };
    openJudgment(state.pendingJudgment);
  }

  /* ---------- Quiz ---------- */
  function renderQuiz() {
    if (state.quizIndex >= DATA.quiz.length) {
      const message = state.quizScore === DATA.quiz.length
        ? "三题全对。记住，理解规则不等于能承受波动。"
        : `答对 ${state.quizScore} / ${DATA.quiz.length} 题。错题比满分更值得回看。`;
      els.quizContent.innerHTML = `
        <div class="quiz-result">
          <span class="quiz-count">自测完成</span>
          <h3>${message}</h3>
          <p>真正的下一步，是拿一个具体金额和期限做情景推演。</p>
          <div class="inline-actions">
            <button class="inline-action" type="button" data-view-jump="scenario">去做压力推演</button>
            <button class="inline-action" type="button" id="restartQuiz">再测一次</button>
          </div>
        </div>
      `;
      return;
    }
    const current = DATA.quiz[state.quizIndex];
    els.quizContent.innerHTML = `
      <div class="quiz-question">
        <span class="quiz-count">${String(state.quizIndex + 1).padStart(2, "0")} / ${String(DATA.quiz.length).padStart(2, "0")}</span>
        <h3>${escapeHTML(current.question)}</h3>
        <div class="quiz-options">
          ${current.options.map((option, index) => `
            <button class="quiz-option" type="button" data-option="${index}">${escapeHTML(option)}</button>
          `).join("")}
        </div>
        <div class="quiz-feedback" id="quizFeedback" hidden></div>
        <button class="quiz-next" type="button" id="quizNext" hidden>下一题</button>
      </div>
    `;
    state.quizAnswered = false;
  }

  function answerQuiz(optionIndex) {
    if (state.quizAnswered) return;
    state.quizAnswered = true;
    const current = DATA.quiz[state.quizIndex];
    const buttons = $$(".quiz-option", els.quizContent);
    buttons.forEach((button, index) => {
      button.disabled = true;
      if (index === current.answer) button.classList.add("is-correct");
      if (index === optionIndex && optionIndex !== current.answer) button.classList.add("is-wrong");
    });
    if (optionIndex === current.answer) state.quizScore += 1;
    const feedback = $("#quizFeedback");
    feedback.hidden = false;
    feedback.textContent = current.explanation;
    const next = $("#quizNext");
    next.hidden = false;
    next.textContent = state.quizIndex === DATA.quiz.length - 1 ? "查看结果" : "下一题";
  }

  /* ---------- Journal ---------- */
  function renderJournal() {
    const entries = [...state.journal].sort((a, b) => b.createdAt - a.createdAt);
    const reviewed = entries.filter((entry) => entry.status === "reviewed").length;
    const pending = entries.length - reviewed;
    els.statTotal.textContent = String(entries.length);
    els.statPending.textContent = String(pending);
    els.statReviewed.textContent = String(reviewed);

    const filtered = entries.filter((entry) => state.filter === "all" || entry.status === state.filter);
    if (!filtered.length) {
      els.journalList.innerHTML = `
        <div class="empty-state">
          <div class="empty-symbol"><svg class="icon"><use href="#i-book"></use></svg></div>
          <h2>${entries.length ? "这个筛选下还没有记录" : "第一条判断，不必等到很有把握"}</h2>
          <p>${entries.length ? "换一个筛选条件，或者写下一条新的判断。" : "写下你现在认为正确的事、支持它的证据，以及什么情况会证明你错了。它不是承诺，而是一次可回看的思考。"}</p>
          <button class="primary-button" type="button" data-new-judgment>写第一条判断 <svg class="icon"><use href="#i-arrow"></use></svg></button>
        </div>
      `;
      return;
    }

    els.journalList.innerHTML = filtered.map((entry) => {
      const due = entry.status === "pending" && Date.now() >= entry.reviewAt;
      const statusClass = entry.status === "reviewed" ? "reviewed" : due ? "due" : "pending";
      const statusLabel = entry.status === "reviewed" ? "已复盘" : due ? "该回看了" : "等待复盘";
      const reviewContent = entry.status === "reviewed" ? `
        <div class="entry-review">
          <b>复盘结果：${escapeHTML(entry.outcome || "未填写")}</b>　${escapeHTML(entry.lesson || "")}
        </div>
      ` : "";
      return `
        <article class="journal-entry">
          <div class="journal-meta">
            <span class="entry-date">${dateText(entry.createdAt)}</span>
            <span class="status-chip ${statusClass}">${statusLabel}</span>
            <span class="entry-confidence">把握 ${entry.confidence}% · ${confidenceText(entry.confidence)}</span>
          </div>
          <div class="entry-body">
            <h3>${escapeHTML(entry.statement)}</h3>
            ${entry.evidence ? `<p class="entry-evidence">证据：${escapeHTML(entry.evidence)}</p>` : ""}
            <p class="entry-invalidation"><b>失效条件：</b>${escapeHTML(entry.invalidation)}</p>
          </div>
          <div class="entry-side">
            <span class="entry-review-date">${entry.status === "reviewed" ? "完成于" : "计划回看"}<strong>${dateText(entry.status === "reviewed" ? entry.reviewedAt : entry.reviewAt)}</strong></span>
            <div class="entry-actions">
              ${entry.status === "pending" ? `<button class="small-button js-review" type="button" data-id="${escapeHTML(entry.id)}">开始复盘</button>` : ""}
              <button class="entry-delete js-delete" type="button" data-id="${escapeHTML(entry.id)}" aria-label="删除这条判断" title="删除这条判断">
                <svg class="icon icon-sm"><use href="#i-trash"></use></svg>
              </button>
            </div>
          </div>
          ${reviewContent}
        </article>
      `;
    }).join("");
  }

  function openJudgment(prefill = null) {
    els.judgmentForm.reset();
    els.judgmentForm.noValidate = true;
    els.confidenceOutput.textContent = "60%";
    if (prefill) {
      els.judgmentForm.elements.statement.value = prefill.statement || "";
      els.judgmentForm.elements.evidence.value = prefill.evidence || "";
      els.judgmentForm.elements.invalidation.value = prefill.invalidation || "";
      els.judgmentForm.elements.reviewIn.value = "30";
    }
    openModal(els.judgmentModal);
  }

  function saveJudgment(event) {
    event.preventDefault();
    const form = els.judgmentForm.elements;
    const statement = form.statement.value.trim();
    const invalidation = form.invalidation.value.trim();
    if (!statement) {
      showToast("先写下你的判断");
      form.statement.focus();
      return;
    }
    if (!invalidation) {
      showToast("请补充什么情况下说明判断错了");
      form.invalidation.focus();
      return;
    }
    const now = Date.now();
    const reviewDays = Number(form.reviewIn.value) || 30;
    const entry = {
      id: state.pendingEntryId || `j_${now}_${Math.random().toString(36).slice(2, 7)}`,
      statement,
      evidence: form.evidence.value.trim(),
      invalidation,
      confidence: Number(form.confidence.value),
      createdAt: now,
      reviewAt: now + reviewDays * 86400000,
      status: "pending",
      outcome: "",
      lesson: "",
      reviewedAt: null
    };
    state.journal = [entry, ...state.journal];
    writeStore(KEYS.journal, state.journal);
    state.pendingJudgment = null;
    state.pendingEntryId = null;
    closeModal(els.judgmentModal);
    showView("journal");
    renderJournal();
    showToast("判断已记录，到时可回来复盘");
  }

  function openReview(id) {
    const entry = state.journal.find((item) => item.id === id);
    if (!entry) return;
    els.reviewForm.reset();
    els.reviewForm.noValidate = true;
    els.reviewForm.elements.id.value = id;
    els.reviewMemory.innerHTML = `
      <span>你当时的判断 · ${dateText(entry.createdAt)}</span>
      <p>${escapeHTML(entry.statement)}</p>
      <p style="margin-top:6px;color:var(--muted);font-size:9.5px;">失效条件：${escapeHTML(entry.invalidation)}</p>
    `;
    openModal(els.reviewModal);
  }

  function saveReview(event) {
    event.preventDefault();
    const form = els.reviewForm.elements;
    const id = form.id.value;
    const outcome = form.outcome.value;
    const lesson = form.lesson.value.trim();
    if (!outcome) {
      showToast("请选择事实结果");
      form.outcome.focus();
      return;
    }
    if (!lesson) {
      showToast("写下一点值得保留或修正的地方");
      form.lesson.focus();
      return;
    }
    const entry = state.journal.find((item) => item.id === id);
    if (!entry) return;
    entry.status = "reviewed";
    entry.outcome = outcome;
    entry.lesson = lesson;
    entry.reviewedAt = Date.now();
    writeStore(KEYS.journal, state.journal);
    closeModal(els.reviewModal);
    renderJournal();
    showToast("复盘已保存");
  }

  function deleteJudgment(id) {
    const entry = state.journal.find((item) => item.id === id);
    if (!entry) return;
    const confirmed = window.confirm("删除这条判断记录？删除后无法恢复。");
    if (!confirmed) return;
    state.journal = state.journal.filter((item) => item.id !== id);
    writeStore(KEYS.journal, state.journal);
    renderJournal();
    showToast("判断已删除");
  }

  function exportJournal() {
    if (!state.journal.length) {
      showToast("还没有可导出的判断");
      return;
    }
    const lines = [`# 缓坡判断本`, `导出时间：${dateText(Date.now())}`, ""];
    [...state.journal].sort((a, b) => b.createdAt - a.createdAt).forEach((entry, index) => {
      lines.push(`## ${index + 1}. ${entry.statement}`, "");
      lines.push(`- 记录日期：${dateText(entry.createdAt)}`);
      lines.push(`- 把握程度：${entry.confidence}%`);
      lines.push(`- 证据：${entry.evidence || "未填写"}`);
      lines.push(`- 失效条件：${entry.invalidation}`);
      lines.push(`- 状态：${entry.status === "reviewed" ? "已复盘" : "待复盘"}`);
      if (entry.status === "reviewed") {
        lines.push(`- 复盘结果：${entry.outcome}`);
        lines.push(`- 复盘笔记：${entry.lesson}`);
      }
      lines.push("");
    });
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `缓坡判断本-${dateText(Date.now()).replaceAll(".", "-")}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("判断本已导出");
  }

  /* ---------- Setup events ---------- */
  function bindEvents() {
    $$(".nav-item, .mobile-nav-item").forEach((button) => {
      button.addEventListener("click", () => showView(button.dataset.view));
    });

    window.addEventListener("hashchange", () => {
      const view = location.hash.replace("#", "");
      if (viewLabels[view]) showView(view, false);
    });

    $$("[data-close-profile]").forEach((button) => button.addEventListener("click", closeProfileWithDismiss));
    $$("[data-skip-profile]").forEach((button) => button.addEventListener("click", closeProfileWithDismiss));

    els.prevProfileStep.addEventListener("click", () => setProfileStep(Math.max(1, state.profileStep - 1)));
    els.nextProfileStep.addEventListener("click", () => {
      if (!validateProfileStep(state.profileStep)) return;
      setProfileStep(Math.min(3, state.profileStep + 1));
    });
    els.profileForm.elements.techShare.addEventListener("input", (event) => {
      els.techShareOutput.textContent = `${event.target.value}%`;
    });
    els.profileForm.addEventListener("submit", saveProfile);
    els.profileForm.noValidate = true;

    els.chatForm.addEventListener("submit", (event) => {
      event.preventDefault();
      sendText(els.chatInput.value);
    });
    els.chatInput.addEventListener("input", autoResizeInput);
    els.chatInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendText(els.chatInput.value);
      }
    });
    els.quickPrompts.addEventListener("click", (event) => {
      const button = event.target.closest("[data-prompt]");
      if (button) sendText(button.dataset.prompt);
    });
    $("#clearChatBtn").addEventListener("click", () => {
      resetChat();
      showToast("对话已重新开始，判断与参数仍保留");
    });

    document.addEventListener("click", (event) => {
      const promptButton = event.target.closest("[data-prompt]");
      if (promptButton && !els.quickPrompts.contains(promptButton)) {
        sendText(promptButton.dataset.prompt);
        return;
      }
      const viewButton = event.target.closest("[data-view-jump]");
      if (viewButton) {
        showView(viewButton.dataset.viewJump);
        return;
      }
      const profileButton = event.target.closest("[data-open-profile]");
      if (profileButton && !els.profileModal.contains(profileButton)) {
        openProfileModal("edit");
        return;
      }
      const newJudgmentButton = event.target.closest("[data-new-judgment]");
      if (newJudgmentButton) {
        openJudgment();
        return;
      }
      const scenarioButton = event.target.closest("[data-journal-scenario]");
      if (scenarioButton) openScenarioJudgment();
    });

    $$("[data-close-judgment]").forEach((button) => button.addEventListener("click", () => closeModal(els.judgmentModal)));
    $$("[data-close-review]").forEach((button) => button.addEventListener("click", () => closeModal(els.reviewModal)));
    els.judgmentForm.addEventListener("submit", saveJudgment);
    els.judgmentForm.noValidate = true;
    els.judgmentForm.elements.confidence.addEventListener("input", (event) => {
      els.confidenceOutput.textContent = `${event.target.value}%`;
    });
    els.reviewForm.addEventListener("submit", saveReview);
    els.reviewForm.noValidate = true;

    [els.profileModal, els.judgmentModal, els.reviewModal].forEach((backdrop) => {
      backdrop.addEventListener("mousedown", (event) => {
        if (event.target !== backdrop) return;
        if (backdrop === els.profileModal) closeProfileWithDismiss();
        else closeModal(backdrop);
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && state.currentModal) {
        if (state.currentModal === els.profileModal) closeProfileWithDismiss();
        else closeModal(state.currentModal);
      }
      trapFocus(event);
    });

    els.scenarioAmount.addEventListener("input", () => {
      state.scenarioDirty = true;
      renderScenario();
    });
    els.marketSlider.addEventListener("input", renderScenario);
    els.fxSlider.addEventListener("input", renderScenario);
    $$(".preset-buttons button").forEach((button) => {
      button.addEventListener("click", () => {
        els.marketSlider.value = button.dataset.preset;
        els.fxSlider.value = button.dataset.fx;
        renderScenario();
      });
    });

    els.quizContent.addEventListener("click", (event) => {
      const option = event.target.closest("[data-option]");
      if (option) {
        answerQuiz(Number(option.dataset.option));
        return;
      }
      if (event.target.closest("#quizNext")) {
        state.quizIndex += 1;
        state.quizAnswered = false;
        renderQuiz();
        return;
      }
      if (event.target.closest("#restartQuiz")) {
        state.quizIndex = 0;
        state.quizScore = 0;
        state.quizAnswered = false;
        renderQuiz();
      }
    });

    $$(".filter-tabs button").forEach((button) => {
      button.addEventListener("click", () => {
        state.filter = button.dataset.filter;
        $$(".filter-tabs button").forEach((item) => {
          item.classList.toggle("is-active", item === button);
          item.setAttribute("aria-selected", item === button ? "true" : "false");
        });
        renderJournal();
      });
    });

    els.journalList.addEventListener("click", (event) => {
      const review = event.target.closest(".js-review");
      if (review) {
        openReview(review.dataset.id);
        return;
      }
      const remove = event.target.closest(".js-delete");
      if (remove) deleteJudgment(remove.dataset.id);
    });

    $("#exportJournal").addEventListener("click", exportJournal);

    const sourceButton = $("[data-toggle-sources]");
    const sourceDrawer = $("#sourceDrawer");
    sourceButton.setAttribute("aria-expanded", "false");
    sourceButton.addEventListener("click", () => {
      sourceDrawer.hidden = !sourceDrawer.hidden;
      sourceButton.setAttribute("aria-expanded", sourceDrawer.hidden ? "false" : "true");
      sourceButton.lastChild.textContent = sourceDrawer.hidden ? " 资料口径" : " 收起口径";
    });
  }

  function init() {
    els.todayLabel.textContent = fullDateText(new Date());
    els.scenarioAmount.value = String(state.profile?.amount || 10000);
    renderProfile();
    resetChat();
    renderScenario();
    renderQuiz();
    renderJournal();
    bindEvents();

    const initialView = location.hash.replace("#", "");
    if (viewLabels[initialView] && initialView !== "coach") {
      showView(initialView, false);
    }

    const dismissed = readStore(KEYS.onboarded, false);
    if (!state.profile && !dismissed) {
      window.setTimeout(() => openProfileModal("onboarding"), 700);
    }
  }

  init();
})();
