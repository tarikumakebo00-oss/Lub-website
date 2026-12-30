
(() => {
  "use strict";

  // =========================================
  // LUB ETHIOPIA — MAIN APPLICATION
  // =========================================

  const $ = (selector, parent = document) =>
    parent.querySelector(selector);

  const $$ = (selector, parent = document) =>
    [...parent.querySelectorAll(selector)];

  const db = () => window.lubSupabase;

  let currentProduct = null;
  let countdownInterval = null;
  let currentAuthMode = "login";
  let adminPaymentRecords = [];
  let resultSlideIndex = 0;
  let resultSlideTimer = null;
  let liveCompetitionSlideIndex = 0;
  let liveCompetitionSlideTimer = null;
  let notificationsChannel = null;

  function showResultSlide(index) {
    const slides = $("#winners .lub-result-card");
    if (!slides.length) return;

    resultSlideIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.classList.toggle("is-active", i === resultSlideIndex);
      slide.setAttribute("aria-hidden", String(i !== resultSlideIndex));
    });

    const counter = $("#winners .results-slide-counter");
    if (counter) counter.textContent = `${resultSlideIndex + 1} / ${slides.length}`;
  }

  function resetResultSlideTimer() {
    if (resultSlideTimer) clearInterval(resultSlideTimer);
    const slides = $("#winners .lub-result-card");
    if (slides.length > 1) {
      resultSlideTimer = setInterval(() => {
        showResultSlide(resultSlideIndex + 1);
      }, 5000);
    }
  }

  function showLiveCompetitionSlide(index) {
    const container = $("#publicActiveCompetitionList");
    const slides = $$(".lub-live-competition-stage > .competition-card", container || document);
    if (!container || !slides.length) return;

    liveCompetitionSlideIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.classList.toggle("is-active", i === liveCompetitionSlideIndex);
      slide.setAttribute("aria-hidden", String(i !== liveCompetitionSlideIndex));
    });

    const counter = $(".live-competition-slide-counter", container);
    if (counter) counter.textContent = `${liveCompetitionSlideIndex + 1} / ${slides.length}`;
  }

  function resetLiveCompetitionSlideTimer() {
    if (liveCompetitionSlideTimer) clearInterval(liveCompetitionSlideTimer);
    const container = $("#publicActiveCompetitionList");
    const slides = $$(".lub-live-competition-stage > .competition-card", container || document);
    if (slides.length > 1) {
      liveCompetitionSlideTimer = setInterval(() => {
        showLiveCompetitionSlide(liveCompetitionSlideIndex + 1);
      }, 6000);
    }
  }

  // =========================================
  // GENERAL HELPERS
  // =========================================

  function showToast(message) {
    const toast = $("#toast");
    if (!toast) {
      alert(message);
      return;
    }

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3500);
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function formatETB(value) {
  if (value === null || value === undefined || value === "") {
    return "0 ETB";
  }

  const amount = Number(String(value).replace(/,/g, ""));

  if (!Number.isFinite(amount)) {
    return "0 ETB";
  }

  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(amount) + " ETB";
}
  // =========================================
  // LOGIN AND REGISTRATION MODAL
  // =========================================

  function openModal(mode = "login", product = null) {
    currentAuthMode = mode;
    currentProduct = product;

    const backdrop = $("#modalBackdrop");
    const title = $("#modalTitle");
    const description = $("#modalDescription");
    const nameLabel = $("#nameLabel");
    const nameInput = $("#nameInput");
    const phoneInput = $("#phoneInput");
    const passwordInput = $("#passwordInput");
    const submit = $("#modalSubmit");

    if (!backdrop) return;

    const registering = mode === "register";

    if (title) {
      title.textContent = registering ? "Create Your LUB Account" : "Welcome Back";
    }

    if (description) {
      description.textContent = registering
        ? "Register to participate in LUB competitions."
        : product
          ? "Sign in to continue to this competition."
          : "Sign in to your LUB account.";
    }

    if (nameLabel) {
      nameLabel.style.display = registering ? "block" : "none";
    }

    if (nameInput) {
      nameInput.required = registering;
      nameInput.value = "";
    }

    if (phoneInput) phoneInput.value = "";

    if (passwordInput) {
      passwordInput.value = "";
      passwordInput.autocomplete = registering
        ? "new-password"
        : "current-password";
    }

    if (submit) {
      submit.textContent = registering ? "Create Account" : "Login";
      submit.disabled = false;
    }

    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");

    setTimeout(() => {
      (registering ? nameInput : phoneInput)?.focus();
    }, 100);
  }

  function closeModal() {
    const backdrop = $("#modalBackdrop");
    if (!backdrop) return;

    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
  }

  

async function handleModalSubmit() {
  const submit = document.querySelector("#modalSubmit");
  const registering = currentAuthMode === "register";

  try {
    const client = db();

    if (!client) {
      throw new Error("Supabase connection is unavailable.");
    }

    const name =
      document.querySelector("#nameInput")?.value.trim() || "";

    const identifier =
      document.querySelector("#phoneInput")?.value.trim() || "";

    const password =
      document.querySelector("#passwordInput")?.value || "";

    if (!identifier || !password) {
      throw new Error("Enter your phone number or email and password.");
    }

    if (submit) {
      submit.disabled = true;
      submit.textContent = "Please wait...";
    }

    const isEmail =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);

    let result;

    if (isEmail) {
      const email = identifier.toLowerCase();

      if (registering) {
        result = await client.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name }
          }
        });
      } else {
        result = await client.auth.signInWithPassword({
          email,
          password
        });
      }

    } else {
      let phone;

      if (typeof normalizePhone === "function") {
        phone = normalizePhone(identifier);
      } else {
        let cleaned = identifier.replace(/[^\d+]/g, "");

        if (cleaned.startsWith("0")) {
          cleaned = "+251" + cleaned.slice(1);
        } else if (cleaned.startsWith("251")) {
          cleaned = "+" + cleaned;
        } else if (/^[97]\d{8}$/.test(cleaned)) {
          cleaned = "+251" + cleaned;
        }

        phone = cleaned;
      }

      if (registering) {
        result = await client.auth.signUp({
          phone,
          password,
          options: {
            data: { full_name: name }
          }
        });
      } else {
        result = await client.auth.signInWithPassword({
          phone,
          password
        });
      }
    }

    if (result.error) {
      throw result.error;
    }

    if (registering) {
      closeModal();
      showToast(
        isEmail
          ? "Registration submitted. Check your email for verification."
          : "Registration submitted. Check your phone for verification."
      );
    } else {
      closeModal();
      await updateAccountDashboard(result.data.user);
      showToast("Login successful.");
    }

  } catch (error) {
    console.error("LUB authentication error:", error);

    const message =
      typeof getErrorMessage === "function"
        ? getErrorMessage(error)
        : (error.message || "Authentication failed. Please try again.");

    showToast(message);

  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent =
        registering ? "Create Account" : "Login";
    }
  }
}
// =========================================
// LUB PASSWORD RESET
// =========================================

async function handlePasswordReset(event) {
  event.preventDefault();

  try {
    const client = db();

    if (!client) {
      throw new Error("Supabase connection is unavailable.");
    }

    const newPassword =
      $("#newPasswordInput")?.value || "";

    const confirmPassword =
      $("#confirmPasswordInput")?.value || "";

    if (newPassword.length < 6) {
      throw new Error(
        "Password must contain at least 6 characters."
      );
    }

    if (newPassword !== confirmPassword) {
      throw new Error("Passwords do not match.");
    }

    const { error } = await client.auth.updateUser({
      password: newPassword
    });

    if (error) throw error;

    $("#passwordResetForm")?.reset();

    $("#passwordResetForm").style.display = "none";
    $("#authForm").style.display = "block";

    showToast("Your password has been updated successfully.");

    closeModal();

  } catch (error) {
    console.error("LUB password update error:", error);

    showToast(
      error.message || "Could not update your password."
    );
  }
}

  // =========================================
  // MY ACCOUNT ACTIVITIES
  // =========================================

  async function loadMyBids(userId) {
    const container = $("#myBidsList");
    const client = db();

    if (!container || !client) return;

    try {
      const { data, error } = await client
        .from("bids")
        .select("id, competition_id, bid_amount, status, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;
const totalBids = $("#totalMyBids");
if (totalBids) totalBids.textContent = data?.length || 0;

      if (!data || data.length === 0) {
        container.innerHTML = "<p>No bids yet.</p>";
        return;
      }

      container.innerHTML = data.map(bid => `
        <div class="activity-record">
          <p>Bid ID: ${escapeHTML(bid.id)}</p>
          <p>Competition: ${escapeHTML(bid.competition_id)}</p>
          <p>Amount: <strong>${formatETB(bid.bid_amount)}</strong></p>
          <p>Status: ${escapeHTML(bid.status)}</p>
          <p>Date: ${escapeHTML(new Date(bid.created_at).toLocaleString())}</p>
        </div>
      `).join("");

    } catch (error) {
      console.error("My bids error:", error);
      container.innerHTML = "<p>Unable to load your bids.</p>";
    }
  }

  async function loadMyPaymentHistory(userId) {
    const container = $("#myPaymentHistory");
    const client = db();

    if (!container || !client) return;

    try {
      const { data, error } = await client
        .from("payment_transactions")
        .select("id, bid_id, amount, provider, status, created_at, verified_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;
const pendingPayments = $("#pendingMyPayments");
const verifiedEntries = $("#verifiedMyEntries");
if (verifiedEntries) {
  verifiedEntries.textContent =
    data?.filter(payment =>
      payment.status === "paid" && payment.verified_at
    ).length || 0;
}
if (pendingPayments) {
  pendingPayments.textContent =
    data?.filter(payment => payment.status === "pending").length || 0;
}

      if (!data || data.length === 0) {
        container.innerHTML = "<p>No payment records yet.</p>";
        return;
      }

      container.innerHTML = data.map(payment => `
        <div class="activity-record">
          <p>Bid ID: ${escapeHTML(payment.bid_id || "N/A")}</p>
          <p>Amount: <strong>${formatETB(payment.amount)}</strong></p>
          <p>Provider: ${escapeHTML(payment.provider)}</p>
          <p>Status: ${escapeHTML(payment.status)}</p>
          <p>Date: ${escapeHTML(new Date(payment.created_at).toLocaleString())}</p>
        </div>
      `).join("");

    } catch (error) {
      console.error("Payment history error:", error);
      container.innerHTML = "<p>Unable to load payment history.</p>";
    }
  }

  
async function loadMyCompetitionResults() {
  const container = $("#myCompetitionResults");
  const client = db();

  if (!container || !client) return;

  const { data: winCount, error: winError } =
    await client.rpc("lub_my_win_count");

  if (winError) {
    console.error("Win count error:", winError);
  } else {
    const wins = $("#myWins");
    if (wins) wins.textContent = winCount ?? 0;
  }

  container.innerHTML = "<p>Loading your competition results...</p>";

  try {
    const { data, error } = await client.rpc(
      "lub_public_competition_results"
    );

    if (error) throw error;

    if (!data || data.length === 0) {
      container.innerHTML = "<p>No competition results yet.</p>";
      return;
    }

    container.innerHTML = data.map(result => {
      let outcome = "";

      if (result.result_status === "WINNER_FOUND") {
        outcome = `
          <p>Result: <strong>WINNER FOUND</strong></p>
          <p>Winning Bid:
            <strong>${formatETB(result.winning_bid_amount)}</strong>
          </p>
        `;
      } else if (result.result_status === "NO_WINNER") {
        outcome = `
          <p>Result: <strong>NO WINNER</strong></p>
          <p>No qualifying unique paid bid was found.</p>
        `;
      } else {
        outcome = `
          <p>Result: <strong>UNDER REVIEW</strong></p>
        `;
      }

      return `
        <div class="activity-record">
          <p><strong>${escapeHTML(result.competition_title || "LUB Competition")}</strong></p>
          ${outcome}
          <p>Announced: ${
            result.announced_at
              ? escapeHTML(new Date(result.announced_at).toLocaleString())
              : "Not available"
          }</p>
        </div>
      `;
    }).join("");

  } catch (error) {
    console.error("Competition results error:", error);
    container.innerHTML = "<p>Unable to load competition results.</p>";
  }
}

  async function loadMySignupBidBonus() {
    const status = $("#signupBidBonusStatus");
    const client = db();
    if (!status || !client) return;

    status.textContent = "Checking your free bid...";
    try {
      const { data, error } = await client.rpc("lub_my_signup_bid_bonus");
      if (error) throw error;
      const bonus = Array.isArray(data) ? data[0] : data;
      const available = bonus?.available === true || bonus?.status === "available";
      status.textContent = available
        ? "1 free bid available — use it in any active competition."
        : "Your registration free bid has already been used.";
      status.classList.toggle("is-available", available);
      status.classList.toggle("is-used", !available);
    } catch (error) {
      console.error("Signup bid bonus error:", error);
      status.textContent = "Free bid status is temporarily unavailable.";
      status.classList.remove("is-available", "is-used");
    }
  }

  async function loadMyNotifications(userId) {
    const container = $("#myNotificationsList");
    const count = $("#notificationUnreadCount");
    const client = db();
    if (!container || !client || !userId) return;
    try {
      const { data, error } = await client.from("lub_notifications")
        .select("id, notification_type, title_en, title_am, message_en, message_am, is_read, created_at")
        .eq("user_id", userId).order("created_at", { ascending: false }).limit(60);
      if (error) throw error;
      const notifications = data || [];
      const unread = notifications.filter(item => !item.is_read).length;
      if (count) {
        count.textContent = unread > 99 ? "99+" : String(unread);
        count.classList.toggle("has-unread", unread > 0);
      }
      if (!notifications.length) {
        container.innerHTML = '<p class="notification-empty">' + (document.documentElement.lang === "am" ? "እስካሁን ማሳወቂያ የለም።" : "You have no notifications yet.") + '</p>';
        return;
      }
      const am = document.documentElement.lang === "am";
      container.innerHTML = notifications.map(item => {
        const symbol = item.notification_type === "bid_unique" ? "✓" :
          item.notification_type === "bid_not_unique" ? "↔" :
          item.notification_type === "payment_confirmed" ? "💳" :
          item.notification_type === "winner" ? "🏆" :
          item.notification_type === "competition_ended" ? "⏱" : "🔔";
        return '<article class="lub-notification ' + (item.is_read ? "is-read" : "is-unread") + '">' +
          '<span class="notification-type-icon" aria-hidden="true">' + symbol + '</span>' +
          '<div class="notification-copy"><strong>' + escapeHTML(am ? item.title_am : item.title_en) + '</strong>' +
          '<p>' + escapeHTML(am ? item.message_am : item.message_en) + '</p>' +
          '<time datetime="' + escapeHTML(item.created_at) + '">' + escapeHTML(new Date(item.created_at).toLocaleString(am ? "am-ET" : "en-ET")) + '</time>' +
          (item.is_read ? "" : '<button type="button" class="mark-notification-read" data-notification-id="' + escapeHTML(item.id) + '">' + (am ? "እንደተነበበ ምልክት አድርግ" : "Mark as read") + '</button>') +
          '</div>' + (item.is_read ? "" : '<span class="notification-unread-dot" aria-label="Unread"></span>') + '</article>';
      }).join("");
    } catch (error) {
      console.error("LUB notifications error:", error);
      container.innerHTML = '<p class="notification-empty">' + (document.documentElement.lang === "am" ? "ማሳወቂያዎችን መጫን አልተቻለም።" : "Notifications are not available yet. Please refresh.") + '</p>';
    }
  }

  async function markLubNotificationRead(notificationId) {
    const client = db();
    if (!client || !notificationId) return;
    const { error } = await client.from("lub_notifications").update({ is_read: true }).eq("id", notificationId);
    if (error) {
      console.error("Mark notification read error:", error);
      showToast(document.documentElement.lang === "am" ? "ማሳወቂያውን ማዘመን አልተቻለም።" : "Could not update notification.");
      return;
    }
    const { data } = await client.auth.getUser();
    if (data && data.user) await loadMyNotifications(data.user.id);
  }

  function subscribeLubNotifications(userId) {
    const client = db();
    if (!client || !userId) return;
    if (notificationsChannel) client.removeChannel(notificationsChannel);
    notificationsChannel = client.channel("lub-notifications-" + userId)
      .on("postgres_changes", { event: "*", schema: "public", table: "lub_notifications", filter: "user_id=eq." + userId }, () => loadMyNotifications(userId))
      .subscribe();
  }

  // =========================================
  // ACCOUNT DASHBOARD
  // =========================================

  async function updateAccountDashboard(user) {
    const publicHeader = $("#publicHeader");
    const publicHome = $("#publicHome");
    const publicFooter = $("#publicFooter");
    const account = $("#myAccount");

    const loggedIn = Boolean(user);

    if (publicHeader) publicHeader.style.display = loggedIn ? "none" : "";
    if (publicHome) publicHome.style.display = loggedIn ? "none" : "";
    if (publicFooter) publicFooter.style.display = loggedIn ? "none" : "";
    if (account) account.style.display = loggedIn ? "block" : "none";

    if (!loggedIn) return;

    const name =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      "LUB Member";

    const phone = user.phone || "Not available";

    if ($("#accountName")) {
      $("#accountName").textContent = name;
    }
loadMyBids(user.id);
loadMyPaymentHistory(user.id);
loadMyCompetitionResults();
loadMySignupBidBonus();
loadMyNotifications(user.id);
subscribeLubNotifications(user.id);
    if ($("#accountPhone")) {
      $("#accountPhone").textContent = phone;
    }

    if ($("#accountStatus")) {
      $("#accountStatus").textContent = "Registered";
    }

    await loadActiveCompetitions("#activeCompetitionList");
  }

  async function logout() {
    const client = db();

    if (!client) return;

    const { error } = await client.auth.signOut();

    if (error) {
      showToast(getErrorMessage(error));
      return;
    }

    if (notificationsChannel) { client.removeChannel(notificationsChannel); notificationsChannel = null; }
    await updateAccountDashboard(null);
    showToast("You have been logged out.");
  }

  // =========================================
  // COUNTDOWN TIMERS
  // =========================================

  function updateCountdowns() {
    $$(".countdown-clock").forEach(clock => {
      const endTime = new Date(clock.dataset.endTime).getTime();

      if (!Number.isFinite(endTime)) return;

      let remaining = Math.max(0, endTime - Date.now());

      const days = Math.floor(remaining / 86400000);
      remaining %= 86400000;

      const hours = Math.floor(remaining / 3600000);
      remaining %= 3600000;

      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);

      const set = (selector, value) => {
        const element = $(selector, clock);
        if (element) element.textContent = String(value).padStart(2, "0");
      };

      set(".days", days);
      set(".hours", hours);
      set(".minutes", minutes);

      const secondsElement = $(".seconds", clock);
      if (secondsElement) {
        const nextSeconds = String(seconds).padStart(2, "0");
        if (secondsElement.textContent !== nextSeconds) {
          secondsElement.textContent = nextSeconds;
          secondsElement.classList.remove("seconds-tick");
          void secondsElement.offsetWidth;
          secondsElement.classList.add("seconds-tick");
        }
      }

      // Keep the scheduled draw date below the live countdown.
      // The countdown's DAYS value is the exact remaining 24-hour periods;
      // do not show a separate rounded-up day total that can appear inconsistent.
      const label = $(".countdown-label", clock);
      if (label && !label.dataset.drawDate) {
        label.dataset.drawDate = "true";
        label.textContent = "Draw date: " + new Date(endTime).toLocaleString(undefined, {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        });
      }
    });
  }

  function startCountdowns() {
    if (countdownInterval) clearInterval(countdownInterval);

    updateCountdowns();

    countdownInterval = setInterval(updateCountdowns, 1000);
  }

// =========================================
// LUB LIVE TOP 5 LEADERBOARD
// =========================================


// =========================================
// LUB LIVE TOP 5 LEADERBOARD
// Refresh every second; prevent overlapping requests
// =========================================

let leaderboardInterval = null;
let leaderboardRefreshing = false;

async function loadTop5Leaderboard(competitionId) {
  const container = document.getElementById(
    `lubTop5-${competitionId}`
  );

  const client = db();

  if (!container || !client) return;

  try {
    const { data, error } = await client.rpc(
      "lub_public_top5_leaderboard",
      {
        p_competition_id: Number(competitionId)
      }
    );

    if (error) throw error;

    if (!data || data.length === 0) {
      container.innerHTML =
        "<p>No qualifying unique bids yet.</p>";
      return;
    }

    container.innerHTML = `
      <div class="lub-top5-list">
        ${data.map(item => `
          <div class="lub-top5-row">
            <strong>#${escapeHTML(item.rank)}</strong>
            <span>${escapeHTML(item.bid_amount)} ETB</span>
            <span>${escapeHTML(item.masked_phone || "****")}</span>
          </div>
        `).join("")}
      </div>
    `;

  } catch (error) {
    console.error("LUB leaderboard error:", error);

    container.innerHTML =
      "<p>Leaderboard temporarily unavailable.</p>";
  }
}

async function refreshAllTop5Leaderboards() {
  if (leaderboardRefreshing) return;

  leaderboardRefreshing = true;

  try {
    const containers = $$("[data-lub-top5]");

    await Promise.all(
      containers.map(container =>
        loadTop5Leaderboard(
          container.dataset.competitionId
        )
      )
    );

  } finally {
    leaderboardRefreshing = false;
  }
}

function startLeaderboardRefresh() {
  stopLeaderboardRefresh();

  refreshAllTop5Leaderboards();

  leaderboardInterval = setInterval(
    refreshAllTop5Leaderboards,
    1000
  );
}

function stopLeaderboardRefresh() {
  if (leaderboardInterval) {
    clearInterval(leaderboardInterval);
    leaderboardInterval = null;
  }

  leaderboardRefreshing = false;
}

  // =========================================
  // ACTIVE COMPETITIONS
  // =========================================

  
  
async function loadActiveCompetitions(targetSelector) {
  const container = $(targetSelector);
  if (!container) return;

  const client = db();

  if (!client) {
    container.innerHTML =
      "<p>Database connection is unavailable.</p>";
    return;
  }

  container.innerHTML = "<p>Loading competitions...</p>";

  try {
    const { data, error } = await client
      .from("competitions")
      .select(`
        id,
        title,
        description,
        start_time,
        end_time,
        status,
        bid_price,
        product_id,
        products (
          id,
          name,
          description,
          image_url,
          estimated_value
        )
      `)
      .eq("status", "active")
      .gt("end_time", new Date().toISOString())
      .order("end_time", { ascending: true });

    if (error) throw error;

    if (!data || data.length === 0) {
      container.innerHTML =
        "<p>No active competitions at the moment.</p>";
      return;
    }

    const orderedCompetitions = [...data].sort(
      (a, b) => new Date(a.end_time).getTime() - new Date(b.end_time).getTime()
    );

    container.innerHTML = orderedCompetitions.map(competition => {
      const product = competition.products || {};

      const image = product.image_url
        ? `<img src="${escapeHTML(product.image_url)}"
            alt="${escapeHTML(product.name || "LUB product")}"
            loading="lazy">`
        : `<div class="product-placeholder">LUB</div>`;

      return `
        <article class="competition-card">
          <div class="competition-image">
            <span class="lub-card-live"><i></i> LIVE</span>
            <span class="lub-card-value">◆ ${formatETB(product.estimated_value)}</span>
            ${image}
          </div>

          <div class="competition-info">
            <div class="lub-card-heading">
              <span class="featured-label">LUB LIVE COMPETITION</span>
              <span class="lub-auction-code">Auction Code <strong>${escapeHTML(competition.id)}</strong></span>
            </div>

            <h3>${escapeHTML(
              competition.title ||
              product.name ||
              "LUB Competition"
            )}</h3>

            <p class="lub-card-product-name">${escapeHTML(product.name || "")}</p>

            <div class="lub-card-meta">
              <div><span>Bid Service Fee</span><strong>${formatETB(competition.bid_price)}</strong></div>
              <div><span>Competition</span><strong>#${escapeHTML(competition.id)}</strong></div>
            </div>

            <div class="countdown-clock"
              data-end-time="${escapeHTML(competition.end_time || "")}">
              <div class="countdown-unit-box">
                <strong class="days">00</strong>
                <span class="countdown-unit">DAYS</span>
              </div>
              <div class="countdown-unit-box">
                <strong class="hours">00</strong>
                <span class="countdown-unit">HOURS</span>
              </div>
              <div class="countdown-unit-box">
                <strong class="minutes">00</strong>
                <span class="countdown-unit">MINUTES</span>
              </div>
              <div class="countdown-unit-box">
                <strong class="seconds">00</strong>
                <span class="countdown-unit">SECONDS</span>
              </div>
              <div class="countdown-label">Time remaining</div>
            </div>

            <section class="lub-top5-board"
              data-lub-top5
              data-competition-id="${escapeHTML(competition.id)}">
              <h4>LIVE TOP 5 — LOWEST UNIQUE BIDS</h4>
              <div id="lubTop5-${escapeHTML(competition.id)}">
                <p>Loading leaderboard...</p>
              </div>
            </section>

            <div class="competition-actions">
              <button
                type="button"
                class="gold-btn bid-now-btn"
                data-id="${escapeHTML(competition.id)}"
                data-open-bid="true">
                BID NOW · አሁን ይጫረቱ
              </button>
              <button
                type="button"
                class="outline-btn view-competition-btn"
                data-id="${escapeHTML(competition.id)}">
                Details
              </button>
            </div>
          </div>
        </article>
      `;
    }).join("");

    if (targetSelector === "#publicActiveCompetitionList") {
      container.innerHTML = `
        <div class="lub-live-competition-stage">${container.innerHTML}</div>
        <div class="lub-live-competition-controls" aria-label="Live competition slides">
          <button type="button" class="outline-btn" data-live-competition-step="-1" aria-label="Previous competition">‹ Previous</button>
          <span class="live-competition-slide-counter">1 / ${orderedCompetitions.length}</span>
          <button type="button" class="gold-btn" data-live-competition-step="1" aria-label="Next competition">Next ›</button>
        </div>
      `;
      liveCompetitionSlideIndex = 0;
      showLiveCompetitionSlide(0);
      resetLiveCompetitionSlideTimer();
    }

    startCountdowns();
    startLeaderboardRefresh();

  } catch (error) {
    console.error("Competition loading error:", error);
    container.innerHTML =
      "<p>Unable to load competitions. Please refresh the page.</p>";
  }
}


  // =========================================
  // COMPETITION DETAILS AND RULES
  // =========================================

  


async function showCompetitionDetails(id, focusBid = false) {
  const client = db();
  const modal = $("#competitionDetailsModal");
  const content = $("#competitionDetailsContent");

  if (!client || !modal || !content) {
    showToast("Competition details are unavailable.");
    return;
  }

  const competitionId = Number(id);

  if (!Number.isSafeInteger(competitionId) || competitionId <= 0) {
    showToast("Invalid competition.");
    return;
  }

  content.innerHTML = "<p>Loading competition details...</p>";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");

  try {
    const { data, error } = await client
      .from("competitions")
      .select(`
        id,
        title,
        description,
        start_time,
        end_time,
        status,
        bid_price,
        is_test,
        products (
          name,
          description,
          image_url,
          estimated_value
        )
      `)
      .eq("id", competitionId)
      .single();

    if (error) throw error;

    const product = data.products || {};
    const isTest = data.is_test === true;

    const image = product.image_url
      ? `<img class="details-image"
          src="${escapeHTML(product.image_url)}"
          alt="${escapeHTML(product.name || "Product")}">`
      : "";

    const dateFormat = date => {
      if (!date) return "Not scheduled";

      const parsed = new Date(date);

      return Number.isNaN(parsed.getTime())
        ? "Not scheduled"
        : parsed.toLocaleString("en-ET", {
            dateStyle: "medium",
            timeStyle: "short"
          });
    };

    const status = String(data.status || "unknown")
      .replace(/_/g, " ")
      .toUpperCase();

    const now = Date.now();
    const startTime = new Date(data.start_time).getTime();
    const endTime = new Date(data.end_time).getTime();

    const canSubmit =
      data.status === "active" &&
      Number.isFinite(startTime) &&
      Number.isFinite(endTime) &&
      startTime <= now &&
      endTime > now &&
      Number(data.bid_price) > 0;

    content.innerHTML = `
      ${image}

      <h2>${escapeHTML(data.title || product.name || "LUB Competition")}</h2>

      <p>${escapeHTML(data.description || product.description || "")}</p>

      <div class="details-prices">
        <p>Estimated Value:
          <strong>${formatETB(product.estimated_value)}</strong>
        </p>

        <p>Entry Fee:
          <strong>${formatETB(data.bid_price)}</strong>
        </p>
      </div>

      <div class="competition-information">
        <p>Competition Status:
          <strong>${escapeHTML(status)}</strong>
        </p>

        <p>Starts:
          <strong>${escapeHTML(dateFormat(data.start_time))}</strong>
        </p>

        <p>Closes:
          <strong>${escapeHTML(dateFormat(data.end_time))}</strong>
        </p>
      </div>

      <section id="lubBidSection" class="lub-bid-section"
        style="margin:20px 0;padding:18px;border:1px solid #d5ac58;border-radius:14px;">

        <h3>Enter Your Bid</h3>

        <p>Entry Fee:
          <strong>${formatETB(data.bid_price)}</strong>
          per bid
        </p>

        ${
          canSubmit
            ? `
              <form id="lubBidForm" novalidate>

                <label for="lubBidMode">
                  Select Bidding Mode
                </label>

                <select id="lubBidMode"
                  style="display:block;width:100%;box-sizing:border-box;padding:13px;margin:10px 0;border:1px solid #cbd5e1;border-radius:8px;">
                  <option value="single">Single Bid</option>
                  <option value="multiple">Multiple Bids</option>
                  <option value="range">Range Bid</option>
                </select>

                <div id="lubSingleFields">
                  <label for="lubBidAmount">
                    Your Bid Amount (ETB)
                  </label>

                  <input
                    id="lubBidAmount"
                    type="number"
                    min="1.00"
                    step="0.01"
                    inputmode="decimal"
                    placeholder="Example: 11.30 or 50.12"
                    style="display:block;width:100%;box-sizing:border-box;padding:13px;margin:10px 0;border:1px solid #cbd5e1;border-radius:8px;"
                  >
                </div>

                <div id="lubMultipleFields" style="display:none;">
                  <label for="lubMultipleAmounts">
                    Enter Multiple Bid Amounts (ETB)
                  </label>

                  <textarea
                    id="lubMultipleAmounts"
                    rows="5"
                    placeholder="Example:&#10;1.25&#10;2.50&#10;3.75"
                    style="display:block;width:100%;box-sizing:border-box;padding:13px;margin:10px 0;border:1px solid #cbd5e1;border-radius:8px;"
                  ></textarea>

                  <small>
                    Separate amounts with commas or new lines.
                    Maximum 1,000 bids per batch.
                  </small>
                </div>

                <div id="lubRangeFields" style="display:none;">
  <label for="lubRangeStart">Starting Amount (ETB)</label>

  <input
    id="lubRangeStart"
    type="number"
    min="1.00"
    step="0.01"
    placeholder="Example: 1.00"
    style="display:block;width:100%;box-sizing:border-box;padding:13px;margin:10px 0;border:1px solid #cbd5e1;border-radius:8px;"
  >

  <label for="lubRangeEnd">Ending Amount (ETB)</label>

  <input
    id="lubRangeEnd"
    type="number"
    min="1.00"
    step="0.01"
    placeholder="Example: 5.00"
    style="display:block;width:100%;box-sizing:border-box;padding:13px;margin:10px 0;border:1px solid #cbd5e1;border-radius:8px;"
  >

  <small>
    The system automatically generates every bid in
    0.01 ETB increments. Maximum 1,000 bids.
  </small>
</div>
      <section class="lub-payment-section">
        <h3>Payment Methods</h3>
        <p>Payment integration is not yet activated.</p>

        <div class="lub-payment-list">
          ${[
            ["Telebirr", "telebirr"],
            ["M-Pesa", "m_pesa"],
            ["CBE Birr", "cbe_birr"],
            ["Commercial Bank of Ethiopia", "cbe"],
            ["Awash Bank", "awash"],
            ["Bank of Abyssinia (BOA)", "boa"],
            ["Dashen Bank", "dashen"]
          ].map(([name, provider]) => `
            <button type="button"
              class="lub-payment-option"
              data-provider="${provider}"
              disabled>
              <strong>${name}</strong>
              <span>Coming Soon</span>
            </button>
          `).join("")}
        </div>
      </section>

      
      <p class="demo-notice">
        ${isTest ? "TEST MODE:" : "NOTICE:"}
        No real payment is collected.
        Submitted bids remain pending until secure payment
        verification is implemented. A pending or simulated
        bid is not a valid paid competition entry.
      </p>

      <div id="lubBidCost" style="margin:15px 0;font-weight:bold;">
        Total entry fee: 0 ETB
      </div>

      <p id="lubBidMessage" role="status"></p>

      <button type="submit" id="lubSubmitBid" class="gold-btn">
        Submit Bid Request
      </button>

      <button
        type="button"
        id="lubSimulateBatchPayment"
        class="outline-btn"
        style="display:none;">
        Simulate Test Batch Payment
      </button>

      <p id="lubSimulationMessage" role="status"></p>

      <button
        type="button"
        class="gold-btn enter-competition-btn"
        data-id="${escapeHTML(data.id)}">
        Continue to Account
      </button>
    </form>
  `
  : `
    <p class="demo-notice">
      Bidding is currently unavailable for this competition.
    </p>
  `
}

`;

    if (focusBid) {
      setTimeout(() => {
        $("#lubBidSection", content)?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }, 120);
    }

    const bidForm = $("#lubBidForm", content);

    if (bidForm) {
      const modeSelect = $("#lubBidMode", content);
      const singleFields = $("#lubSingleFields", content);
      const multipleFields = $("#lubMultipleFields", content);
      const rangeFields = $("#lubRangeFields", content);
      const costDisplay = $("#lubBidCost", content);
      const submitButton = $("#lubSubmitBid", content);
      const message = $("#lubBidMessage", content);
      const simulationButton = $("#lubSimulateBatchPayment", content);
      const simulationMessage = $("#lubSimulationMessage", content);

      let lastBatchId = null;

      const feePerBid = Number(data.bid_price);

      const validDecimal = value =>
        /^\d+(\.\d{1,2})?$/.test(String(value).trim());

      const toCents = value => {
        const number = Number(value);
        return Math.round(number * 100);
      };

      const updateCost = () => {
  let count = 1;
  const mode = modeSelect.value;

  if (mode === "multiple") {
    const raw = $("#lubMultipleAmounts", content).value.trim();

    count = raw
      ? raw.split(/[,\n]+/).filter(value => value.trim()).length
      : 0;
  }

  if (mode === "range") {
    const startText = $("#lubRangeStart", content).value.trim();
    const endText = $("#lubRangeEnd", content).value.trim();

    if (validDecimal(startText) && validDecimal(endText)) {
      const start = toCents(startText);
      const end = toCents(endText);

      count = start >= 100 && end >= start
        ? end - start + 1
        : 0;
    } else {
      count = 0;
    }
  }

  const total = count * feePerBid;

  costDisplay.textContent =
    count > 0 && count <= 1000
      ? `Total entry fee: ${formatETB(total)} (${count} bid${count === 1 ? "" : "s"})`
      : "Enter valid bid details (maximum 1,000 bids).";
};

      modeSelect.addEventListener("change", () => {
        const mode = modeSelect.value;

        singleFields.style.display =
          mode === "single" ? "block" : "none";

        multipleFields.style.display =
          mode === "multiple" ? "block" : "none";

        rangeFields.style.display =
          mode === "range" ? "block" : "none";

        message.textContent = "";
        simulationMessage.textContent = "";
        simulationButton.style.display = "none";

        updateCost();
      });

      [
        "lubMultipleAmounts",
"lubRangeStart",
"lubRangeEnd"
      ].forEach(fieldId => {
        $("#" + fieldId, content)?.addEventListener("input", updateCost);
      });

      
const buildRangeAmounts = () => {
  const startText = $("#lubRangeStart", content).value.trim();
  const endText = $("#lubRangeEnd", content).value.trim();

  if (
    !validDecimal(startText) ||
    !validDecimal(endText)
  ) {
    throw new Error("Enter valid starting and ending amounts with up to 2 decimal places.");
  }

  const start = toCents(startText);
  const end = toCents(endText);

  if (start < 100 || end < start) {
    throw new Error("The starting amount must be at least 1 ETB and the ending amount must not be lower.");
  }

  const count = end - start + 1;

  if (count > 1000) {
    throw new Error("A maximum of 1,000 bids is allowed per batch. Please reduce your range.");
  }

  const amounts = [];

  for (let value = start; value <= end; value++) {
    amounts.push(value / 100);
  }

  return amounts;
};
      const getBatchAmounts = () => {
        const mode = modeSelect.value;

        if (mode === "multiple") {
          const raw = $("#lubMultipleAmounts", content).value.trim();

          if (!raw) {
            throw new Error("Enter your bid amounts.");
          }

          const values = raw.split(/[,\n]+/)
            .map(value => value.trim());

          if (
            values.some(value =>
              !value || !validDecimal(value)
            )
          ) {
            throw new Error("Use valid numbers with up to 2 decimal places, separated by commas or new lines.");
          }

          if (values.length > 1000) {
            throw new Error("A maximum of 1,000 bids is allowed per batch.");
          }

          const amounts = values.map(Number);

          if (amounts.some(value =>
            !Number.isFinite(value) || value < 1
          )) {
            throw new Error("Every bid must be at least 1 ETB.");
          }

          return amounts;
        }

        if (mode === "range") {
          return buildRangeAmounts();
        }

        return [];
      };

      bidForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (submitButton.disabled) return;

        message.textContent = "";
        simulationMessage.textContent = "";
        simulationButton.style.display = "none";
        lastBatchId = null;

        const mode = modeSelect.value;
        let amount = null;
        let amounts = [];

        try {
          if (mode === "single") {
            const input = $("#lubBidAmount", content);
            const raw = input.value.trim();

            if (
              !validDecimal(raw) ||
              !Number.isFinite(Number(raw)) ||
              Number(raw) < 1
            ) {
              throw new Error("Enter a valid bid of at least 1 ETB, with up to 2 decimal places.");
            }

            amount = Number(raw);
          } else {
            amounts = getBatchAmounts();

            if (amounts.length === 0 || amounts.length > 1000) {
              throw new Error("Enter between 1 and 1,000 bids.");
            }

            const cents = amounts.map(toCents);

            if (new Set(cents).size !== cents.length) {
              throw new Error("Duplicate amounts are not allowed within the same batch.");
            }
          }
        } catch (validationError) {
          message.textContent = validationError.message;
          showToast(validationError.message);
          return;
        }

        const { data: authData, error: authError } =
          await client.auth.getUser();

        if (authError || !authData?.user) {
          closeCompetitionDetails();
          openModal("login");
          showToast("Please log in before submitting a bid.");
          return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";
        message.textContent = "Please wait...";

        try {
          if (mode === "single") {
            const { data: result, error: bidError } =
              await client.rpc("submit_lub_bid", {
                p_competition_id: competitionId,
                p_bid_amount: amount
              });

            if (bidError) throw bidError;

            const bid = Array.isArray(result) ? result[0] : result;

            if (!bid?.new_bid_id) {
              throw new Error("The bid request could not be confirmed.");
            }

            const usedBonus = Number(bid.required_payment ?? 0) === 0 &&
              String(bid.bid_status || bid.status || "").toLowerCase() === "accepted";

            message.textContent = usedBonus
              ? `Your free registration bid has been used. Bid ID: ${bid.new_bid_id}. Your bid is accepted. Payment due: 0 ETB.`
              : `Pending single-bid request recorded. Bid ID: ${bid.new_bid_id}. ` +
                `Payment required: ${formatETB(bid.required_payment)}. No money has been collected.`;

            submitButton.textContent = usedBonus ? "Free Bid Submitted" : "Request Recorded";
            showToast(usedBonus ? "Your free registration bid was accepted." : "Pending single-bid request recorded.");
            if (usedBonus) {
              loadMyBids(authData.user.id);
              loadMySignupBidBonus();
            }
            return;
          }

          const { data: result, error: batchError } =
            await client.rpc("submit_lub_bid_batch", {
              p_competition_id: competitionId,
              p_bid_amounts: amounts
            });

          if (batchError) throw batchError;

          const batch = Array.isArray(result) ? result[0] : result;

          const batchId =
            batch?.batch_id ||
            batch?.new_batch_id ||
            batch?.id;

          const bonusOnly = batch?.batch_status === "bonus_only" ||
            (!batchId && Number(batch?.total_payment ?? 0) === 0 && Number(batch?.bid_count ?? 0) === 0);
          const returnedBidCount = Number(batch?.bid_count ?? amounts.length);
          const bonusUsed = batch?.bonus_used === true ||
            batch?.free_bid_used === true ||
            bonusOnly ||
            (amounts.length > 1 && returnedBidCount === amounts.length - 1);
          const payableCount = bonusOnly ? 0 : returnedBidCount;
          const totalFee =
            batch?.total_payment ??
            batch?.total_amount ??
            batch?.total_fee ??
            (feePerBid * payableCount);

          if (!batchId && !bonusOnly) {
            throw new Error("The batch request was not confirmed. Check your account before retrying.");
          }

          lastBatchId = batchId || null;

          message.textContent = bonusOnly
            ? "Your free registration bid has been accepted. One bid submitted. Payment due: 0 ETB."
            : `${mode === "range" ? "Range" : "Multiple"}-bid batch recorded. ` +
              `Bids submitted: ${amounts.length}. ` +
              (bonusUsed ? "1 free registration bid applied. " : "") +
              `Bids requiring payment: ${payableCount}. ` +
              `Combined entry fee: ${formatETB(totalFee)}. No money has been collected.`;

          submitButton.textContent = bonusOnly ? "Free Bid Submitted" : "Batch Recorded";
          showToast(bonusUsed ? "Registration free bid applied to your submission." : "Pending bid batch recorded successfully.");
          if (bonusUsed) {
            loadMyBids(authData.user.id);
            loadMySignupBidBonus();
          }

          if (isTest && batchId) {
            simulationButton.style.display = "block";
          }

        } catch (submitError) {
          console.error("LUB bid submission error:", submitError);

          message.textContent = getErrorMessage(submitError);
          submitButton.disabled = false;
          submitButton.textContent = "Submit Bid Request";
        }
      });

      simulationButton?.addEventListener("click", async () => {
        if (!lastBatchId || simulationButton.disabled) return;

        simulationButton.disabled = true;
        simulationButton.textContent = "Simulating...";
        simulationMessage.textContent = "Checking test batch...";

        try {
          const { data: result, error: simulationError } =
            await client.rpc("lub_simulate_test_batch_payment", {
              p_batch_id: lastBatchId
            });

          if (simulationError) throw simulationError;

          const simulation = Array.isArray(result)
            ? result[0]
            : result;

          simulationMessage.textContent =
            `Test simulation completed. ` +
            `Status: ${simulation?.status || "simulated"}. ` +
            `Bids: ${simulation?.bid_count ?? "recorded"}. ` +
            `Total: ${formatETB(simulation?.total_amount ?? feePerBid * amounts.length)}. ` +
            "These are simulated records, not real paid or verified entries.";

          simulationButton.textContent = "Test Simulation Complete";
          showToast("Test batch simulation completed.");

        } catch (simulationError) {
          console.error("LUB test batch simulation error:", simulationError);

          simulationMessage.textContent =
            getErrorMessage(simulationError);

          simulationButton.disabled = false;
          simulationButton.textContent = "Simulate Test Batch Payment";
        }
      });

      updateCost();
    }

  } catch (error) {
    console.error("Competition details error:", error);

    content.innerHTML =
      "<p>Unable to load competition details. Please try again.</p>";

    showToast(getErrorMessage(error));
  }
}

function closeCompetitionDetails() {
  const modal = $("#competitionDetailsModal");
  if (!modal) return;

  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}
 

  // =========================================
  // PUBLIC COMPETITION RESULTS
  // =========================================

  
async function loadPublicCompetitionResults() {
  const container = $("#winners .result-panel");
  const client = db();

  if (!container || !client) return;

  container.innerHTML = "<p>Loading competition results...</p>";

  try {
    const { data, error } = await client.rpc(
      "lub_public_competition_results"
    );

    if (error) throw error;

    if (!data || data.length === 0) {
      container.innerHTML = `
        <div class="result-empty">
          <div class="result-empty-icon">🏆</div>
          <h3>No completed competitions yet</h3>
          <p>Official LUB winners will appear here.</p>
        </div>
      `;
      return;
    }

    const cards = data.map(result => {
      const winner = result.winner_display_name ||
        "Winner verification pending";

      const initials = winner
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map(name => name.charAt(0).toUpperCase())
        .join("");

      const isWinner = result.result_status === "WINNER_FOUND";
      const isNoWinner = result.result_status === "NO_WINNER";

      const status = isWinner
        ? "WINNER FOUND"
        : isNoWinner
          ? "NO WINNER"
          : "UNDER REVIEW";

      const announced = result.announced_at
        ? new Date(result.announced_at).toLocaleDateString()
        : "Not available";

      return `
        <article class="lub-result-card" aria-hidden="true">

          <div class="lub-result-top">
            <span class="lub-result-brand">LUB ETHIOPIA</span>
            <span class="lub-result-status ${isWinner ? "winner" : "other"}">
              ${status}
            </span>
          </div>

          <div class="lub-result-product">
            <div class="lub-result-trophy">🏆</div>
            <div>
              <h3>${escapeHTML(result.competition_title || "LUB Competition")}</h3>
              <p>${escapeHTML(result.product_name || "LUB Product")}</p>
            </div>
          </div>

          ${isWinner ? `
            <div class="lub-winner-box">
              <div class="lub-winner-avatar">${escapeHTML(initials || "W")}</div>
              <div class="lub-winner-details">
                <span>OFFICIAL WINNER</span>
                <strong>${escapeHTML(winner)}</strong>
              </div>
              <div class="lub-winner-medal">🥇</div>
            </div>

            <div class="lub-winning-bid">
              <span>WINNING BID</span>
              <strong>${formatETB(result.winning_bid_amount)}</strong>
            </div>
          ` : `
            <div class="lub-result-message">
              ${isNoWinner
                ? "No qualifying unique paid bid was found."
                : "Result details are awaiting confirmation."}
            </div>
          `}

          <div class="lub-result-date">
            <span>Competition announcement</span>
            <strong>${escapeHTML(announced)}</strong>
          </div>

        </article>
      `;
    }).join("");

    container.innerHTML = `
      <div class="lub-results-stage">${cards}</div>
      <div class="lub-results-controls" aria-label="Competition result slides">
        <button type="button" class="outline-btn" data-results-step="-1" aria-label="Previous result">‹ Previous</button>
        <span class="results-slide-counter">1 / ${data.length}</span>
        <button type="button" class="gold-btn" data-results-step="1" aria-label="Next result">Next ›</button>
      </div>
    `;
    showResultSlide(0);
    resetResultSlideTimer();

  } catch (error) {
    console.error("Results loading error:", error);
    container.innerHTML = "<p>Results are not available yet.</p>";
  }
}
  // =========================================
  // PRODUCT BUTTONS
  // =========================================

  function handleProductButton(button) {
    const productName =
      button.dataset.product ||
      button.closest(".product-card")?.querySelector("h3")?.textContent ||
      "LUB Product";

    openModal("login", { name: productName });
  }

  // =========================================
  // PAYMENT PROVIDER NOTICE
  // =========================================

  function handlePaymentProvider(button) {
    const provider = button.dataset.provider || "This provider";

    showToast(
      provider.replaceAll("_", " ") +
      " payment integration is coming soon. No payment has been taken."
    );
  }

  // =========================================
  // PRODUCT FILTERS
  // =========================================

  function filterProducts(button) {
    const selected = button.dataset.filter || "all";

    $$(".filter").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    $$(".product-card").forEach(card => {
      const category = card.dataset.category || "all";

      card.style.display =
        selected === "all" || selected === category ? "" : "none";
    });
  }

  // =========================================
  // MOBILE NAVIGATION
  // =========================================

  function toggleMobileMenu() {
    const menu = $("#mainNavigation");
    const button = $("#menuBtn");

    if (!menu || !button) return;

    const open = menu.classList.toggle("open");

    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "×" : "☰";
  }

  // =========================================
  // LANGUAGE SELECTOR
  // =========================================

// =========================================
// LUB ETHIOPIA — ENGLISH / AMHARIC
// =========================================


const lubTranslations = {
  en: {
    home: "Home",
    products: "Products",
    how: "How it works",
    competitions: "Competitions",
    results: "Results",
    account: "Account",
    login: "Login",
    join: "Join",
    rules: "Rules & Regulations",
    welcome: "WELCOME TO LUB ETHIOPIA",
    heroTitle: "Think Smart. Bid Smart. Win Fair.",
    heroDescription: "Discover exciting products and experience Lowest Unique Bid competitions.",
    explore: "Explore Competitions",
    learn: "Learn How It Works",
    transparent: "Transparent rules",
    clearResults: "Clear results",
    birr: "Ethiopian Birr",
    noticeTitle: "LUB Participation Notice",
    noticeMessage: "Real-money participation and payment processing are not enabled yet. They will only be activated after the required approvals and secure integrations.",
    discover: "DISCOVER LUB",
    featured: "Featured Products",
    catalogueDescription: "Discover products available in our catalogue.",
    collection: "LUB COLLECTION",
    all: "All",
    phones: "Phones",
    electronics: "Electronics",
    homeCategory: "Home",
    loadingProducts: "Loading available LUB products...",
    opportunities: "LUB OPPORTUNITIES",
    live: "LIVE",
    loadingCompetitions: "Loading competitions...",
    simple: "SIMPLE & TRANSPARENT",
    howWorks: "How LUB Works",
    understand: "Understand the Lowest Unique Bid process.",
    createAccount: "Create Account",
    registerVerify: "Register and verify your LUB account.",
    submitBid: "Submit Your Bid",
    step2desc: "Choose a bid of at least 1 ETB, with up to 2 decimal places.",
    checkResults: "Check Results",
    lowestWins: "The lowest amount submitted exactly once wins.",
    transparency: "TRANSPARENCY FIRST",
    competitionResults: "Competition Results",
    completedResults: "Completed competition results will appear here.",
    noResults: "No completed results yet",
    resultsAfterCompletion: "Results will appear after completed competitions.",
    rulesTitle: "Rules & Regulations",
    rulesIntro: "Please read these rules before participating in any LUB competition.",
    rule1: "1. How LUB Works",
    rule1Text: "LUB means Lowest Unique Bid. The winner is the participant with the lowest valid bid amount submitted exactly once among eligible bids.",
    rule2: "2. Bid Requirements",
    rule2Text: "Bid amounts must be at least 1 ETB and may include up to two decimal places.",
    rule2Extra: "Each submitted bid must follow the competition's stated conditions.",
    rule3: "3. Unique and Duplicate Bids",
    rule3Text: "A unique bid is an amount submitted exactly once among eligible bids.",
    rule3Extra: "A duplicate bid is an amount submitted more than once. Duplicate amounts do not qualify to win.",
    rule4: "4. Participation Fees",
    rule4Text: "Any participation fee will be displayed before submission. Fees are separate from bid amounts.",
    rule4Extra: "Real-money participation and payment processing are not enabled until the required approvals and secure payment integrations are completed.",
    rule5: "5. Payment Verification",
    rule5Text: "Only payments successfully verified through an authorized payment process can qualify a bid for acceptance.",
    rule6: "6. Winner Selection",
    rule6Text: "Eligible bids are evaluated after the competition closes. The lowest amount submitted exactly once wins, subject to the competition rules and verification.",
    rule7: "7. Fair Participation",
    rule7Text: "Participants must provide accurate account information and must not manipulate, interfere with, or abuse the competition system.",
    rule8: "8. Competition Updates",
    rule8Text: "Competition-specific conditions, dates, participation fees, and updates will be displayed on the relevant competition page.",
    rulesFooter: "LUB Ethiopia reserves the right to publish additional approved competition conditions before participation is enabled.",
    dashboard: "MY LUB DASHBOARD",
    welcomeLUB: "Welcome to LUB",
    manageAccount: "Manage your personal account and activities.",
    profile: "Personal Profile",
    fullName: "Full name:",
    phoneNumber: "Phone number:",
    accountStatus: "Account status:",
    registered: "Registered",
    myWins: "My wins:",
    activities: "My Activities",
    myBids: "My Bids",
    paymentHistory: "Payment History",
    transactions: "Transactions",
    loadingBids: "Loading your bids...",
    loadingPayments: "Loading payment history...",
    loadingResults: "Loading competition results...",
    activeCompetitions: "Active Competitions",
    exploreAvailable: "Explore available competitions.",
    logout: "Log Out",
    promotionsTitle:"LUB Promotions", promotionsSubtitle:"Gifts, giveaways and special rewards.", promotionManagement:"Promotion Management", promotionManagementDesc:"Manage homepage promotions, gifts and rewards.", managePromotions:"Manage Promotions", promotionBoard:"Promotion Board", promotionBoardDesc:"Create, schedule and publish homepage offers.",
    management: "LUB MANAGEMENT",
    adminDashboard: "Admin Dashboard",
    manageOperations: "Manage LUB products, competitions and operations.",
    overview: "Administration Overview",
    welcomeManagement: "Welcome to the LUB management area.",
    access: "Access:",
    verifying: "Verifying...",
    productManagement: "Product Management",
    createProducts: "Create and manage products for future competitions.",
    manageProducts: "Manage Products",
    manageLUBProducts: "Manage LUB Products",
    updateProducts: "Create and update products for competitions.",
    productName: "Product Name",
    enterProductName: "Enter product name",
    description: "Description",
    describeProduct: "Describe the product",
    productImage: "Product Image URL",
    estimatedValue: "Estimated Value (ETB)",
    productStatus: "Product Status",
    draft: "Draft",
    published: "Published",
    saveProduct: "Save Product",
    cancel: "Cancel",
    competitionManagement: "Competition Management",
    createManageCompetitions: "Create, review and manage competitions.",
    manageCompetitions: "Manage Competitions",
    manageLUBCompetitions: "Manage LUB Competitions",
    selectProduct: "Select Product",
    chooseProduct: "Choose a published product",
    competitionTitle: "Competition Title",
    enterCompetitionTitle: "Enter competition title",
    competitionDescription: "Competition description",
    startDate: "Start Date and Time",
    endDate: "End Date and Time",
    entryFee: "Entry Fee (ETB)",
    competitionStatus: "Competition Status",
    saveDraft: "Save Competition Draft",
    competitionRecords: "Competition records will appear here.",
    competitionWorkspace: "Competition creation and management workspace.",
    bidManagement: "Bid Management",
    reviewBids: "Review submitted bids and their statuses.",
    manageBids: "Manage Bids",
    manageSubmittedBids: "Manage Submitted Bids",
    loadingBidsAdmin: "Loading bids...",
    paymentManagement: "Payment Management",
    reviewPayments: "Review payment records and verification status.",
    managePayments: "Manage Payments",
    paymentMonitoring: "Payment Monitoring",
    totalPayments: "Total Payments",
    pending: "Pending",
    paid: "Paid",
    failed: "Failed",
    simulated: "Simulated (Test)",
    paymentRecords: "Payment records will appear here.",
    competitionDetails: "Competition Details",
    loadingDetails: "Loading competition details...",
    welcomeBack: "Welcome Back",
    signIn: "Sign in to your LUB account.",
    mobileEmail: "Mobile number or email address",
    enterFullName: "Enter your full name",
    enterMobileEmail: "+251 9XX XXX XXX or email@example.com",
    forgotPassword: "Forgot Password?",
    password: "Password",
    enterPassword: "Enter your password",
    newPassword: "New Password",
    enterNewPassword: "Enter new password",
    confirmPassword: "Confirm New Password",
    confirmNewPassword: "Confirm new password",
    savePassword: "Save New Password",
    secureAuth: "Secure account authentication.",
    noRealMoney: "Real-money payments are not enabled.",
    close: "Close",
    languageEnglish: "English language selected.",
    languageAmharic: "Amharic language selected.",
    // Admin messages
    databaseUnavailable: "Database connection unavailable.",
    invalidCompetitionDetails: "Please check all competition details.",
    draftNotUpdated: "No matching draft competition was updated. Check its ID and status.",
    draftUpdated: "Competition draft updated successfully.",
    draftSaved: "Competition draft saved successfully.",
    saveCompetitionError: "Could not save competition: ",
    invalidProductInfo: "Please enter valid product information.",
    saveProductError: "Unable to save product: ",
    productUpdated: "Product updated successfully.",
    productAdded: "Product added successfully.",
    unexpectedProductError: "An unexpected error occurred while saving the product.",
    loadingProducts: "Loading products...",
    noProductsFound: "No products found.",
    estimatedValue: "Estimated Value:",
    status: "Status:",
    linkedCompetitions: "Linked Competitions",
    competitionNumber: "Competition #",
    untitled: "Untitled",
    unknown: "Unknown",
    noLinkedCompetitions: "No linked competitions.",
    edit: "Edit",
    delete: "Delete",
    unableLoadProducts: "Unable to load products. Check admin permissions.",
    confirmFinalize: "Finalize this competition?\n\nThe database will check payment verification and calculate the winning bid.\n\nThis action cannot be undone.",
    invalidCompetitionId: "Invalid competition ID.",
    noFinalizationResult: "No finalization result was returned.",
    winningBid: "Competition finalized. Winning bid: ",
    noQualifyingBid: "Competition finalized. No qualifying unique bid was found.",
    reviewCompetitionResult: "Competition finalized. Please review the result.",
    finalizeError: "Could not finalize competition: ",
    competitionLoaded: "Competition loaded for editing.",
    loadCompetitionError: "Unable to load competition: ",
    confirmPublish: "Publish this competition?\n\nIt will become visible as an active competition.",
    competitionNotPublished: "Competition was not published. Check its current status.",
    competitionPublished: "Competition published successfully.",
    publishCompetitionError: "Could not publish competition: ",
    productLoaded: "Product loaded for editing.",
    unableLoadProduct: "Unable to load product for editing.",
    confirmDeleteProduct: "Are you sure you want to delete this product?",
    productLinkedError: "Cannot delete this product. It is linked to competition(s): ",
    productDeleted: "Product deleted successfully.",
    deleteProductError: "Unable to delete product: ",

    loadingPublishedProducts: "Loading published products...",
    choosePublishedProduct: "Choose a published product",
    publishedProductsLoadError: "Could not load published products.",
    noCompetitionsFound: "No competitions found.",
    closes: "Closes",
    notScheduled: "Not scheduled",
    publish: "Publish",
    finalizeCompetition: "Finalize Competition",
    competitionFinalized: "Competition finalized.",
    // Bid management
    loadingBids: "Loading all submitted bids...",
    noBidsFound: "No submitted bids found.",
    notEligible: "NOT ELIGIBLE",
    reportUnavailable: "REPORT UNAVAILABLE",
    unclassified: "UNCLASSIFIED",
    totalSubmittedBids: "Total submitted bids",
    eligibleBids: "Eligible bids",
    uniqueAmounts: "UNIQUE amounts",
    duplicateAmounts: "DUPLICATE amounts",
    searchBids: "Search bid, user or competition...",
    allBids: "All bids",
    pendingPayments: "Pending payments",
    paidPayments: "Paid payments",
    failedPayments: "Failed payments",
    cancelledPayments: "Cancelled payments",
    uniqueBids: "UNIQUE bids",
    duplicateBids: "DUPLICATE bids",
    refreshBids: "Refresh bids",
    bidId: "Bid ID:",
    competition: "Competition:",
    userId: "User ID:",
    bidAmount: "Bid Amount:",
    bidStatus: "Bid Status:",
    paymentStatus: "Payment Status:",
    paymentProvider: "Payment Provider:",
    paymentReference: "Payment Reference:",
    verifiedAt: "Verified At:",
    classification: "Classification:",
    dateSubmitted: "Date Submitted:",
    noPaymentRecord: "NO PAYMENT RECORD",
    notSelected: "Not selected",
    notVerified: "Not verified",
    notAvailable: "Not available",
    unableLoadBids: "Unable to load bid management records.",
    checkAdminDatabase: "Please check administrator permissions and database access.",

    // Payment records labels only
    loadingPayments: "Loading payment records...",
    searchPayments: "Search Payment ID or Bid ID",
    allStatuses: "All statuses",
    pending: "Pending",
    paid: "Paid",
    failed: "Failed",
    cancelled: "Cancelled",
    simulatedTest: "Simulated (Test)",
    refreshPayments: "Refresh Payments",
    noPaymentRecords: "No matching payment records found.",
    paymentId: "Payment ID:",
    amount: "Amount:",
    provider: "Provider:",
    unselected: "Unselected",
    batchId: "Batch ID:",
    singleBid: "Single bid",
    simulation: "Simulation:",
    testPayment: "TEST PAYMENT",
    notSimulated: "Not simulated",
    created: "Created:",
    unableLoadPayments: "Unable to load payments. Check admin permissions.",

    // Other messages
    enterRegisteredEmail: "Enter your registered email address to reset your password.",
    passwordResetSent: "Password reset email sent. Check your inbox.",
    passwordResetFailed: "Could not send password reset email.",
    competitionFormSubmitted: "Competition form submitted.",
    paymentWorkspaceUnavailable: "Payment management workspace is not available.",
    bidWorkspaceUnavailable: "Bid management workspace is not available.",
    enterConfirmPassword: "Enter and confirm your new password.",
    authorizedAdministrator: "Authorized administrator",
    thinkSmart: "Think Smart.",
    bidSmart: "Bid Smart.",
    winFair: "Win Fair.",
    exploreCompetitions: "Explore Competitions →",
    learnHowItWorks: "Learn How It Works",
    transparentRules: "Transparent rules",
    ethiopianBirr: "Ethiopian Birr",
    lubEthiopia: "LUB ETHIOPIA",
    lowestUniqueBid: "LOWEST UNIQUE BID",
    fairCompetitions: "FAIR COMPETITIONS",
    madeForEthiopia: "MADE FOR ETHIOPIA"

  },

  am: {
    home: "መነሻ",
    products: "ምርቶች",
    how: "እንዴት ይሰራል",
    competitions: "ውድድሮች",
    results: "ውጤቶች",
    account: "መለያ",
    login: "ግባ",
    join: "ይመዝገቡ",
    rules: "ደንቦች እና መመሪያዎች",
    welcome: "ወደ LUB ኢትዮጵያ እንኳን በደህና መጡ",
    heroTitle: "በጥበብ ያስቡ። በጥበብ ይጫረቱ። በፍትሃዊነት ያሸንፉ።",
    heroDescription: "አስደሳች ምርቶችን ያግኙ እና በዝቅተኛ ልዩ ጨረታ ውድድሮች ይሳተፉ።",
    explore: "ውድድሮችን ይመልከቱ",
    learn: "አሰራሩን ይረዱ",
    transparent: "ግልጽ ደንቦች",
    clearResults: "ግልጽ ውጤቶች",
    birr: "የኢትዮጵያ ብር",
    noticeTitle: "የLUB ተሳትፎ ማስታወቂያ",
    noticeMessage: "በእውነተኛ ገንዘብ መሳተፍ እና የክፍያ ሂደት ገና አልተከፈቱም። አስፈላጊው ፈቃድ እና ደህንነቱ የተጠበቀ የክፍያ ግንኙነት ከተጠናቀቀ በኋላ ብቻ ይከፈታሉ።",
    discover: "LUBን ይወቁ",
    featured: "ተመራጭ ምርቶች",
    catalogueDescription: "በምርት ዝርዝራችን ውስጥ ያሉ ምርቶችን ይመልከቱ።",
    collection: "የLUB ምርቶች",
    all: "ሁሉም",
    phones: "ስልኮች",
    electronics: "ኤሌክትሮኒክስ",
    homeCategory: "የቤት ዕቃዎች",
    loadingProducts: "የLUB ምርቶች በመጫን ላይ...",
    opportunities: "የLUB ዕድሎች",
    live: "በቀጥታ",
    loadingCompetitions: "ውድድሮች በመጫን ላይ...",
    simple: "ቀላል እና ግልጽ",
    howWorks: "LUB እንዴት ይሰራል?",
    understand: "የዝቅተኛ ልዩ ጨረታ አሰራርን ይረዱ።",
    createAccount: "መለያ ይፍጠሩ",
    registerVerify: "ይመዝገቡ እና የLUB መለያዎን ያረጋግጡ።",
    submitBid: "ጨረታዎን ያስገቡ",
    step2desc: "ቢያንስ 1 ብር የሆነ እና እስከ 2 የአስርዮሽ ቦታዎች ያሉትን የጨረታ መጠን ይምረጡ።",
    checkResults: "ውጤቶችን ይመልከቱ",
    lowestWins: "አንድ ጊዜ ብቻ የቀረበው ዝቅተኛው መጠን ያሸንፋል።",
    transparency: "ግልጽነት ቅድሚያ ነው",
    competitionResults: "የውድድር ውጤቶች",
    completedResults: "የተጠናቀቁ ውድድሮች ውጤቶች እዚህ ይታያሉ።",
    noResults: "ገና የተጠናቀቀ ውጤት የለም",
    resultsAfterCompletion: "ውድድሩ ከተጠናቀቀ በኋላ ውጤቶች እዚህ ይታያሉ።",
    rulesTitle: "ደንቦች እና መመሪያዎች",
    rulesIntro: "በማንኛውም የLUB ውድድር ከመሳተፍዎ በፊት እነዚህን ደንቦች ያንብቡ።",
    rule1: "1. LUB እንዴት ይሰራል?",
    rule1Text: "LUB ማለት ዝቅተኛ ልዩ ጨረታ ማለት ነው። አሸናፊው ከብቁ ጨረታዎች መካከል ትክክለኛ የሆነውን ዝቅተኛ መጠን አንድ ጊዜ ብቻ ያስገባ ተሳታፊ ነው።",
    rule2: "2. የጨረታ መስፈርቶች",
    rule2Text: "የጨረታ መጠን ቢያንስ 1 ብር መሆን አለበት፤ እስከ ሁለት የአስርዮሽ ቦታዎች ሊኖሩት ይችላሉ።",
    rule2Extra: "እያንዳንዱ የጨረታ ግቤት በውድድሩ የተገለጹትን ሁኔታዎች መከተል አለበት።",
    rule3: "3. ልዩ እና ተደጋጋሚ ጨረታዎች",
    rule3Text: "ልዩ ጨረታ ማለት ከብቁ ጨረታዎች መካከል አንድ ጊዜ ብቻ የቀረበ መጠን ነው።",
    rule3Extra: "ተደጋጋሚ ጨረታ ማለት ከአንድ ጊዜ በላይ የቀረበ መጠን ነው። ተደጋጋሚ መጠኖች ለማሸነፍ ብቁ አይደሉም።",
    rule4: "4. የተሳትፎ ክፍያ",
    rule4Text: "ማንኛውም የተሳትፎ ክፍያ ከጨረታ ማስገባትዎ በፊት ይታያል። ክፍያው ከጨረታ መጠን የተለየ ነው።",
    rule4Extra: "አስፈላጊው ፈቃድ እና ደህንነቱ የተጠበቀ የክፍያ ግንኙነት እስኪጠናቀቅ ድረስ በእውነተኛ ገንዘብ መሳተፍ እና ክፍያ አይከፈቱም።",
    rule5: "5. የክፍያ ማረጋገጫ",
    rule5Text: "በተፈቀደ የክፍያ ሂደት በተሳካ ሁኔታ የተረጋገጡ ክፍያዎች ብቻ ጨረታን ለመቀበል ብቁ ያደርጋሉ።",
    rule6: "6. አሸናፊ መምረጥ",
    rule6Text: "ውድድሩ ከተዘጋ በኋላ ብቁ ጨረታዎች ይገመገማሉ። በውድድሩ ደንቦች እና በማረጋገጫ መስፈርቶች መሠረት አንድ ጊዜ ብቻ የቀረበው ዝቅተኛ መጠን ያሸንፋል።",
    rule7: "7. ፍትሃዊ ተሳትፎ",
    rule7Text: "ተሳታፊዎች ትክክለኛ የመለያ መረጃ ማቅረብ አለባቸው፤ የውድድሩን ስርዓት ማታለል፣ ማወክ ወይም አላግባብ መጠቀም የለባቸውም።",
    rule8: "8. የውድድር ማሻሻያዎች",
    rule8Text: "ለውድድር የተለዩ ሁኔታዎች፣ ቀናት፣ የተሳትፎ ክፍያዎች እና ዝማኔዎች በውድድሩ ገጽ ላይ ይታያሉ።",
    rulesFooter: "LUB ኢትዮጵያ ተሳትፎ ከመከፈቱ በፊት ተጨማሪ የተፈቀዱ የውድድር ሁኔታዎችን የማቅረብ መብቱን ይጠብቃል።",
    dashboard: "የእኔ LUB ዳሽቦርድ",
    welcomeLUB: "ወደ LUB እንኳን በደህና መጡ",
    manageAccount: "የግል መለያዎን እና እንቅስቃሴዎን ያስተዳድሩ።",
    profile: "የግል መገለጫ",
    fullName: "ሙሉ ስም፦",
    phoneNumber: "ስልክ ቁጥር፦",
    accountStatus: "የመለያ ሁኔታ፦",
    registered: "ተመዝግቧል",
    myWins: "ያሸነፍኳቸው፦",
    activities: "የእኔ እንቅስቃሴዎች",
    myBids: "የእኔ ጨረታዎች",
    paymentHistory: "የክፍያ ታሪክ",
    transactions: "ግንዘብ ክፍያ ግብይቶች",
    loadingBids: "ጨረታዎችዎ በመጫን ላይ...",
    loadingPayments: "የክፍያ ታሪክ በመጫን ላይ...",
    loadingResults: "የውድድር ውጤቶች በመጫን ላይ...",
    activeCompetitions: "ንቁ ውድድሮች",
    exploreAvailable: "ያሉትን ውድድሮች ይመልከቱ።",
    logout: "ውጣ",
    management: "የLUB አስተዳደር",
    adminDashboard: "የአስተዳዳሪ ዳሽቦርድ",
    manageOperations: "የLUB ምርቶችን፣ ውድድሮችን እና ስራዎችን ያስተዳድሩ።",
    overview: "የአስተዳደር አጠቃላይ እይታ",
    welcomeManagement: "ወደ LUB አስተዳደር ክፍል እንኳን በደህና መጡ።",
    access: "መዳረሻ፦",
    verifying: "በማረጋገጥ ላይ...",
    productManagement: "የምርት አስተዳደር",
    createProducts: "ለወደፊት ውድድሮች ምርቶችን ይፍጠሩ እና ያስተዳድሩ።",
    manageProducts: "ምርቶችን ያስተዳድሩ",
    manageLUBProducts: "የLUB ምርቶችን ያስተዳድሩ",
    updateProducts: "ለውድድሮች ምርቶችን ይፍጠሩ እና ያዘምኑ።",
    productName: "የምርት ስም",
    enterProductName: "የምርት ስም ያስገቡ",
    description: "መግለጫ",
    describeProduct: "የምርቱን መግለጫ ያስገቡ",
    productImage: "የምርት ምስል URL",
    estimatedValue: "ግምታዊ ዋጋ (ብር)",
    productStatus: "የምርት ሁኔታ",
    draft: "ረቂቅ",
    published: "የታተመ",
    saveProduct: "ምርቱን ያስቀምጡ",
    cancel: "ሰርዝ",
    competitionManagement: "የውድድር አስተዳደር",
    createManageCompetitions: "ውድድሮችን ይፍጠሩ፣ ይገምግሙ እና ያስተዳድሩ።",
    manageCompetitions: "ውድድሮችን ያስተዳድሩ",
    manageLUBCompetitions: "የLUB ውድድሮችን ያስተዳድሩ",
    selectProduct: "ምርት ይምረጡ",
    chooseProduct: "የታተመ ምርት ይምረጡ",
    competitionTitle: "የውድድር ርዕስ",
    enterCompetitionTitle: "የውድድሩን ርዕስ ያስገቡ",
    competitionDescription: "የውድድሩ መግለጫ",
    startDate: "የመጀመሪያ ቀን እና ሰዓት",
    endDate: "የመጨረሻ ቀን እና ሰዓት",
    entryFee: "የመግቢያ ክፍያ (ብር)",
    competitionStatus: "የውድድር ሁኔታ",
    saveDraft: "የውድድር ረቂቅ ያስቀምጡ",
    competitionRecords: "የውድድር መዝገቦች እዚህ ይታያሉ።",
    competitionWorkspace: "የውድድር መፍጠሪያ እና አስተዳደሪያ ክፍል።",
    bidManagement: "የጨረታ አስተዳደር",
    reviewBids: "የቀረቡ ጨረታዎችን እና ሁኔታቸውን ይመልከቱ።",
    manageBids: "ጨረታዎችን ያስተዳድሩ",
    manageSubmittedBids: "የቀረቡ ጨረታዎችን ያስተዳድሩ",
    loadingBidsAdmin: "ጨረታዎች በመጫን ላይ...",
    paymentManagement: "የክፍያ አስተዳደር",
    reviewPayments: "የክፍያ መዝገቦችን እና የማረጋገጫ ሁኔታን ይመልከቱ።",
    managePayments: "ክፍያዎችን ያስተዳድሩ",
    paymentMonitoring: "የክፍያ ክትትል",
    totalPayments: "ጠቅላላ ክፍያዎች",
    pending: "በመጠባበቅ ላይ",
    paid: "ተከፍሏል",
    failed: "አልተሳካም",
    simulated: "የሙከራ ማስመሰያ",
    paymentRecords: "የክፍያ መዝገቦች እዚህ ይታያሉ።",
    competitionDetails: "የውድድር ዝርዝሮች",
    loadingDetails: "የውድድሩ ዝርዝሮች በመጫን ላይ...",
    welcomeBack: "እንኳን ተመለሱ",
    signIn: "ወደ LUB መለያዎ ይግቡ።",
    mobileEmail: "የሞባይል ቁጥር ወይም ኢሜይል አድራሻ",
    enterFullName: "ሙሉ ስምዎን ያስገቡ",
    enterMobileEmail: "+251 9XX XXX XXX ወይም email@example.com",
    forgotPassword: "የይለፍ ቃል ረሱ?",
    password: "የይለፍ ቃል",
    enterPassword: "የይለፍ ቃልዎን ያስገቡ",
    newPassword: "አዲስ የይለፍ ቃል",
    enterNewPassword: "አዲስ የይለፍ ቃል ያስገቡ",
    confirmPassword: "አዲሱን የይለፍ ቃል ያረጋግጡ",
    confirmNewPassword: "አዲሱን የይለፍ ቃል እንደገና ያስገቡ",
    savePassword: "አዲስ የይለፍ ቃል ያስቀምጡ",
    secureAuth: "ደህንነቱ የተጠበቀ የመለያ ማረጋገጫ።",
    noRealMoney: "በእውነተኛ ገንዘብ ክፍያ ገና አልተከፈተም።",
    close: "ዝጋ",
    languageEnglish: "የእንግሊዝኛ ቋንቋ ተመርጧል።",
    languageAmharic: "የአማርኛ ቋንቋ ተመርጧል።",
    // Admin messages
    databaseUnavailable: "የዳታቤዝ ግንኙነት አይገኝም።",
    invalidCompetitionDetails: "እባክዎ ሁሉንም የውድድር መረጃዎች ያረጋግጡ።",
    draftNotUpdated: "የሚዛመድ ረቂቅ ውድድር አልተዘመነም። ID እና ሁኔታውን ያረጋግጡ።",
    draftUpdated: "የውድድር ረቂቁ በተሳካ ሁኔታ ተዘምኗል።",
    draftSaved: "የውድድር ረቂቁ በተሳካ ሁኔታ ተቀምጧል።",
    saveCompetitionError: "ውድድሩን ማስቀመጥ አልተቻለም፦ ",
    invalidProductInfo: "እባክዎ ትክክለኛ የምርት መረጃ ያስገቡ።",
    saveProductError: "ምርቱን ማስቀመጥ አልተቻለም፦ ",
    productUpdated: "ምርቱ በተሳካ ሁኔታ ተዘምኗል።",
    productAdded: "ምርቱ በተሳካ ሁኔታ ተጨምሯል።",
    unexpectedProductError: "ምርቱን በማስቀመጥ ላይ ያልተጠበቀ ስህተት ተፈጥሯል።",
    loadingProducts: "ምርቶች በመጫን ላይ...",
    noProductsFound: "ምንም ምርት አልተገኘም።",
    estimatedValue: "ግምታዊ ዋጋ፦",
    status: "ሁኔታ፦",
    linkedCompetitions: "የተያያዙ ውድድሮች",
    competitionNumber: "ውድድር #",
    untitled: "ርዕስ የሌለው",
    unknown: "ያልታወቀ",
    noLinkedCompetitions: "የተያያዙ ውድድሮች የሉም።",
    edit: "አርትዕ",
    delete: "ሰርዝ",
    unableLoadProducts: "ምርቶችን መጫን አልተቻለም። የአስተዳዳሪ ፈቃድን ያረጋግጡ።",
    confirmFinalize: "ይህን ውድድር ማጠናቀቅ ይፈልጋሉ?\n\nዳታቤዙ የክፍያ ማረጋገጫን በመፈተሽ አሸናፊውን ያስላል።\n\nይህ እርምጃ መመለስ አይቻልም።",
    invalidCompetitionId: "ትክክለኛ ያልሆነ የውድድር ID።",
    noFinalizationResult: "የውድድር ማጠናቀቂያ ውጤት አልተመለሰም።",
    winningBid: "ውድድሩ ተጠናቋል። አሸናፊው ጨረታ መጠን፦ ",
    noQualifyingBid: "ውድድሩ ተጠናቋል። ብቁ የሆነ አንድ ብቻ የተጫረተ መጠን አልተገኘም።",
    reviewCompetitionResult: "ውድድሩ ተጠናቋል። እባክዎ ውጤቱን ይመልከቱ።",
    finalizeError: "ውድድሩን ማጠናቀቅ አልተቻለም፦ ",
    competitionLoaded: "ውድድሩ ለማስተካከያ ተጭኗል።",
    loadCompetitionError: "ውድድሩን መጫን አልተቻለም፦ ",
    confirmPublish: "ይህን ውድድር ማተም ይፈልጋሉ?\n\nንቁ ውድድር ሆኖ ለህዝብ ይታያል።",
    competitionNotPublished: "ውድድሩ አልታተመም። የአሁኑን ሁኔታ ያረጋግጡ።",
    competitionPublished: "ውድድሩ በተሳካ ሁኔታ ታትሟል።",
    publishCompetitionError: "ውድድሩን ማተም አልተቻለም፦ ",
    productLoaded: "ምርቱ ለማስተካከያ ተጭኗል።",
    unableLoadProduct: "ምርቱን ለማስተካከያ መጫን አልተቻለም።",
    confirmDeleteProduct: "ይህን ምርት መሰረዝ ይፈልጋሉ?",
    productLinkedError: "ይህ ምርት ከሚከተሉት ውድድሮች ጋር ተያይዟል፤ መሰረዝ አይቻልም፦ ",
    productDeleted: "ምርቱ በተሳካ ሁኔታ ተሰርዟል።",
    deleteProductError: "ምርቱን መሰረዝ አልተቻለም፦ ",

        promotionsTitle:"የLUB ማስተዋወቂያዎች", promotionsSubtitle:"ስጦታዎች፣ ማበረታቻዎች እና ልዩ ሽልማቶች።", promotionManagement:"የማስተዋወቂያ አስተዳደር", promotionManagementDesc:"የመነሻ ገጽ ማስተዋወቂያዎችን ያስተዳድሩ።", managePromotions:"ማስተዋወቂያዎችን ያስተዳድሩ", promotionBoard:"የማስተዋወቂያ ሰሌዳ", promotionBoardDesc:"ማስተዋወቂያዎችን ይፍጠሩ፣ ጊዜ ይመድቡ እና ያትሙ።",
loadingPublishedProducts: "የታተሙ ምርቶች በመጫን ላይ...",
    choosePublishedProduct: "የታተመ ምርት ይምረጡ",
    publishedProductsLoadError: "የታተሙ ምርቶችን መጫን አልተቻለም።",
    noCompetitionsFound: "ምንም ውድድር አልተገኘም።",
    closes: "የሚዘጋበት ጊዜ",
    notScheduled: "ገና አልተወሰነም",
    publish: "አትም",
    finalizeCompetition: "ውድድሩን አጠናቅቅ",
    competitionFinalized: "ውድድሩ ተጠናቋል።",
    // Bid management
    loadingBids: "የቀረቡ ጨረታዎች በመጫን ላይ...",
    noBidsFound: "ምንም የቀረበ ጨረታ አልተገኘም።",
    notEligible: "ብቁ አይደለም",
    reportUnavailable: "ሪፖርቱ አይገኝም",
    unclassified: "ያልተመደበ",
    totalSubmittedBids: "ጠቅላላ የቀረቡ ጨረታዎች",
    eligibleBids: "ብቁ ጨረታዎች",
    uniqueAmounts: "አንድ ጊዜ ብቻ የቀረቡ መጠኖች",
    duplicateAmounts: "በተደጋጋሚ የቀረቡ መጠኖች",
    searchBids: "ጨረታ፣ ተጠቃሚ ወይም ውድድር ይፈልጉ...",
    allBids: "ሁሉም ጨረታዎች",
    pendingPayments: "በመጠባበቅ ላይ ያሉ ክፍያዎች",
    paidPayments: "የተከፈሉ ክፍያዎች",
    failedPayments: "ያልተሳኩ ክፍያዎች",
    cancelledPayments: "የተሰረዙ ክፍያዎች",
    uniqueBids: "አንድ ጊዜ ብቻ የቀረቡ ጨረታዎች",
    duplicateBids: "በተደጋጋሚ የቀረቡ ጨረታዎች",
    refreshBids: "ጨረታዎችን አድስ",
    bidId: "የጨረታ ID፦",
    competition: "ውድድር፦",
    userId: "የተጠቃሚ ID፦",
    bidAmount: "የጨረታ መጠን፦",
    bidStatus: "የጨረታ ሁኔታ፦",
    paymentStatus: "የክፍያ ሁኔታ፦",
    paymentProvider: "የክፍያ አቅራቢ፦",
    paymentReference: "የክፍያ ማጣቀሻ፦",
    verifiedAt: "የተረጋገጠበት ጊዜ፦",
    classification: "ምደባ፦",
    dateSubmitted: "የቀረበበት ቀን፦",
    noPaymentRecord: "የክፍያ መዝገብ የለም",
    notSelected: "አልተመረጠም",
    notVerified: "አልተረጋገጠም",
    notAvailable: "አይገኝም",
    unableLoadBids: "የጨረታ አስተዳደር መዝገቦችን መጫን አልተቻለም።",
    checkAdminDatabase: "እባክዎ የአስተዳዳሪ ፈቃድን እና የዳታቤዝ ግንኙነትን ያረጋግጡ።",

    // Payment records labels only
    loadingPayments: "የክፍያ መዝገቦች በመጫን ላይ...",
    searchPayments: "የክፍያ ID ወይም የጨረታ ID ይፈልጉ",
    allStatuses: "ሁሉም ሁኔታዎች",
    pending: "በመጠባበቅ ላይ",
    paid: "ተከፍሏል",
    failed: "አልተሳካም",
    cancelled: "ተሰርዟል",
    simulatedTest: "የሙከራ ክፍያ",
    refreshPayments: "ክፍያዎችን አድስ",
    noPaymentRecords: "የሚዛመድ የክፍያ መዝገብ አልተገኘም።",
    paymentId: "የክፍያ ID፦",
    amount: "መጠን፦",
    provider: "አቅራቢ፦",
    unselected: "አልተመረጠም",
    batchId: "የቡድን ID፦",
    singleBid: "ነጠላ ጨረታ",
    simulation: "የሙከራ ሁኔታ፦",
    testPayment: "የሙከራ ክፍያ",
    notSimulated: "በሙከራ አልተሰራም",
    created: "የተፈጠረበት፦",
    unableLoadPayments: "ክፍያዎችን መጫን አልተቻለም። የአስተዳዳሪ ፈቃድን ያረጋግጡ።",

    // Other messages
    enterRegisteredEmail: "የይለፍ ቃል ለመቀየር የተመዘገቡበትን ኢሜይል ያስገቡ።",
    passwordResetSent: "የይለፍ ቃል መቀየሪያ ኢሜይል ተልኳል። የገቢ መልዕክት ሳጥንዎን ይመልከቱ።",
    passwordResetFailed: "የይለፍ ቃል መቀየሪያ ኢሜይል መላክ አልተቻለም።",
    competitionFormSubmitted: "የውድድር ቅጹ ተልኳል።",
    paymentWorkspaceUnavailable: "የክፍያ አስተዳደር ቦታው አይገኝም።",
    bidWorkspaceUnavailable: "የጨረታ አስተዳደር ቦታው አይገኝም።",
    enterConfirmPassword: "አዲሱን የይለፍ ቃል ያስገቡና ያረጋግጡ።",
    authorizedAdministrator: "ፈቃድ ያለው አስተዳዳሪ",
    thinkSmart: "በጥበብ ያስቡ።",
    bidSmart: "በጥበብ ይጫረቱ።",
    winFair: "በፍትሃዊነት ያሸንፉ።",
    exploreCompetitions: "ውድድሮችን ይመልከቱ →",
    learnHowItWorks: "አሰራሩን ይረዱ",
    transparentRules: "ግልጽ ደንቦች",
    ethiopianBirr: "የኢትዮጵያ ብር",
    lubEthiopia: "LUB ኢትዮጵያ",
    lowestUniqueBid: "ዝቅተኛ ልዩ ጨረታ",
    fairCompetitions: "ፍትሃዊ ውድድሮች",
    madeForEthiopia: "ለኢትዮጵያ የተዘጋጀ"

  }
};

function lubT(key, language) {
  const lang = language || $("#language")?.value || "en";
  return lubTranslations[lang]?.[key] ??
         lubTranslations.en[key] ??
         key;
}

function applyTranslations(language) {
  const lang = language === "am" ? "am" : "en";
  const translations = lubTranslations[lang];

  document.documentElement.lang = lang;

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const key = element.getAttribute("data-i18n");
    if (translations[key]) {
      element.textContent = translations[key];
    }
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
    const key = element.getAttribute("data-i18n-placeholder");
    if (translations[key]) {
      element.placeholder = translations[key];
    }
  });

  document.querySelectorAll("[data-i18n-aria-label]").forEach(element => {
    const key = element.getAttribute("data-i18n-aria-label");
    if (translations[key]) {
      element.setAttribute("aria-label", translations[key]);
    }
  });
}



  
function handleLanguageChange() {
  const language = $("#language")?.value || "en";

  document.documentElement.lang = language;

  try {
    localStorage.setItem("lubLanguage", language);
  } catch (error) {
    console.warn("Language preference could not be saved.");
  }

  if (typeof applyTranslations === "function") {
    applyTranslations(language);
  }

  showToast(lubT(
    language === "am" ? "languageAmharic" : "languageEnglish",
    language
  ));
}
// =========================================
    $("#adminPromotionForm")?.addEventListener("submit",saveAdminPromotion);
    ["adminPromotionTitleEn","adminPromotionTitleAm","adminPromotionDescriptionEn","adminPromotionDescriptionAm","adminPromotionImage","adminPromotionTheme","adminPromotionStyle","adminPromotionGraphic"].forEach(id=>$("#"+id)?.addEventListener("input",promotionDesignPreview));
    ["adminPromotionTheme","adminPromotionStyle","adminPromotionGraphic"].forEach(id=>$("#"+id)?.addEventListener("change",promotionDesignPreview));
    $("#savePromotionDraft")?.addEventListener("click",()=>saveAdminPromotion(null,"draft"));
    promotionDesignPreview();
    $("#adminPromotionsBtn")?.addEventListener("click",async()=>{const m=$("#adminPromotionManager");const open=m.style.display==="none"||getComputedStyle(m).display==="none";m.style.display=open?"block":"none";if(open)await loadAdminPromotions();});
    $("#refreshPromotionsBtn")?.addEventListener("click",loadAdminPromotions);
    $("#cancelPromotionEdit")?.addEventListener("click",()=>{$("#adminPromotionForm").reset();$("#adminPromotionId").value="";});
    $("#adminPromotionsList")?.addEventListener("click",e=>{const x=e.target.closest(".edit-admin-promotion"),p=e.target.closest(".pause-admin-promotion"),b=e.target.closest(".publish-admin-promotion"),d=e.target.closest(".delete-admin-promotion");if(x)editAdminPromotion(x.dataset.id);else if(p)setAdminPromotionStatus(p.dataset.id,"paused");else if(b)setAdminPromotionStatus(b.dataset.id,"published");else if(d)deleteAdminPromotion(d.dataset.id);});
// ADMIN PRODUCT MANAGEMENT FUNCTIONS
// =========================================
// =========================================
// ADMIN COMPETITION MANAGEMENT FUNCTIONS
// =========================================

// =========================================
// LOAD PUBLISHED PRODUCTS FOR COMPETITIONS
// =========================================

async function loadCompetitionProducts() {
  const client = db();
  const select = $("#adminCompetitionProduct");

  if (!client || !select) return;

  select.innerHTML =
    `<option value="">${lubT("loadingPublishedProducts")}</option>`;

  try {
    const { data, error } = await client
      .from("products")
      .select("id, name")
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (error) throw error;

    select.innerHTML =
      `<option value="">${lubT("choosePublishedProduct")}</option>`;

    (data || []).forEach(product => {
      const option = document.createElement("option");
      option.value = product.id;
      option.textContent = product.name;
      select.appendChild(option);
    });

  } catch (error) {
    console.error("Competition products error:", error);

    select.innerHTML =
      `<option value="">${lubT("unableLoadProducts")}</option>`;

    showToast(lubT("publishedProductsLoadError"));
  }
}


// =========================================
// LOAD ADMIN COMPETITIONS
// =========================================

async function loadAdminCompetitions() {
  const client = db();
  const list = $("#adminCompetitionsList");

  if (!client || !list) return;

  list.textContent = lubT("loadingCompetitions");

  try {
    const { data, error } = await client
      .from("competitions")
      .select(`
        id,
        product_id,
        title,
        description,
        status,
        start_time,
        end_time,
        bid_price
      `)
      .order("start_time", { ascending: false });

    if (error) throw error;

    list.replaceChildren();

    if (!data || data.length === 0) {
      list.textContent = lubT("noCompetitionsFound");
      return;
    }

    data.forEach(competition => {
      const item = document.createElement("div");
      item.className = "account-card";

      const title = document.createElement("h4");
      title.textContent =
        competition.title || lubT("untitled");

      const status = document.createElement("p");
      status.textContent =
        lubT("status") + ": " + competition.status;

      const fee = document.createElement("p");
      fee.textContent =
        lubT("entryFee") + ": " +
        formatETB(competition.bid_price);

      const endDate = document.createElement("p");
      endDate.textContent =
        lubT("closes") + ": " +
        (competition.end_time
          ? new Date(competition.end_time).toLocaleString()
          : lubT("notScheduled"));

      item.append(title, status, fee, endDate);

      if (competition.status === "draft") {
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "edit-admin-competition";
        editButton.textContent = lubT("edit");
        editButton.dataset.id = competition.id;

        const publishButton = document.createElement("button");
        publishButton.type = "button";
        publishButton.className = "publish-admin-competition";
        publishButton.textContent = lubT("publish");
        publishButton.dataset.id = competition.id;

        item.append(editButton, publishButton);
      }

      const expired =
        competition.end_time &&
        new Date(competition.end_time).getTime() <= Date.now();

      if (
        competition.status === "active" &&
        expired
      ) {
        const finalizeButton = document.createElement("button");
        finalizeButton.type = "button";
        finalizeButton.className =
          "finalize-admin-competition";
        finalizeButton.textContent =
          lubT("finalizeCompetition");
        finalizeButton.dataset.id = competition.id;

        item.appendChild(finalizeButton);
      }

      if (competition.status === "completed") {
        const completedLabel = document.createElement("p");
        completedLabel.textContent =
          lubT("competitionFinalized");

        item.appendChild(completedLabel);
      }

      list.appendChild(item);
    });

  } catch (error) {
    console.error("Admin competition loading error:", error);

    list.textContent = lubT("loadCompetitionError");

    showToast(
      lubT("loadCompetitionError") + error.message
    );
  }
}



async function saveAdminCompetition() {
  const client = db();

  if (!client) {
    showToast(lubT("databaseUnavailable"));
    return;
  }

  const productId = Number(
    $("#adminCompetitionProduct")?.value
  );

  const title = $("#adminCompetitionTitle")?.value.trim();
  const description =
    $("#adminCompetitionDescription")?.value.trim();

  const startValue = $("#adminCompetitionStart")?.value;
  const endValue = $("#adminCompetitionEnd")?.value;

  const bidPrice = Number(
    $("#adminCompetitionBidPrice")?.value
  );

  const startTime = new Date(startValue);
  const endTime = new Date(endValue);

  if (
    !Number.isInteger(productId) ||
    productId <= 0 ||
    !title ||
    !description ||
    !startValue ||
    !endValue ||
    !Number.isFinite(bidPrice) ||
    bidPrice < 1 ||
    !/^\d+(\.\d{1,2})?$/.test(
      $("#adminCompetitionBidPrice")?.value.trim() || ""
    ) ||
    !Number.isFinite(startTime.getTime()) ||
    !Number.isFinite(endTime.getTime()) ||
    endTime <= startTime
  ) {
    showToast(lubT("invalidCompetitionDetails"));
    return;
  }

  const competitionId =
    $("#adminCompetitionId")?.value.trim();

  const competition = {
    product_id: productId,
    title,
    description,
    start_time: startTime.toISOString(),
    end_time: endTime.toISOString(),
    bid_price: bidPrice,
    status: "draft"
  };

  try {
    let result;

    if (competitionId) {
      result = await client
        .from("competitions")
        .update(competition)
        .eq("id", competitionId)
        .eq("status", "draft")
        .select("id, product_id, title, status")
        .maybeSingle();

      if (result.error) throw result.error;

      if (!result.data) {
        throw new Error(lubT("draftNotUpdated"));
      }
    } else {
      result = await client
        .from("competitions")
        .insert(competition)
        .select("id, product_id, title, status")
        .single();

      if (result.error) throw result.error;
    }

    console.log("Saved competition row:", result.data);

    showToast(
      competitionId
        ? lubT("draftUpdated")
        : lubT("draftSaved")
    );

    $("#adminCompetitionForm")?.reset();

    if ($("#adminCompetitionId")) {
      $("#adminCompetitionId").value = "";
    }

    await loadAdminCompetitions();
    await loadAdminProducts();

  } catch (error) {
    console.error("Competition save error:", error);
    showToast(lubT("saveCompetitionError") + error.message);
  }
}



async function saveAdminProduct() {
  const client = db();

  if (!client) {
    alert(lubT("databaseUnavailable"));
    return;
  }

  const productId = $("#adminProductId")?.value.trim();
  const name = $("#adminProductName")?.value.trim();
  const description = $("#adminProductDescription")?.value.trim();
  const imageUrl = $("#adminProductImage")?.value.trim();
  const imageFile = $("#adminProductImageFile")?.files?.[0];
  const estimatedValue = Number($("#adminProductValue")?.value);
  const status = $("#adminProductStatus")?.value;

  if (!name || !description || !Number.isFinite(estimatedValue) || estimatedValue <= 0) {
    alert(lubT("invalidProductInfo"));
    return;
  }

  if (imageFile && (
    !["image/jpeg", "image/png", "image/webp"].includes(imageFile.type) ||
    imageFile.size > 5 * 1024 * 1024
  )) {
    alert("Choose a JPG, PNG or WebP image smaller than 5 MB.");
    return;
  }

  try {
    let finalImageUrl = imageUrl || null;

    if (imageFile) {
      const extension = imageFile.type === "image/png" ? "png"
        : imageFile.type === "image/webp" ? "webp" : "jpg";
      const filePath = `products/${Date.now()}-${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await client.storage
        .from("product-images")
        .upload(filePath, imageFile, {
          cacheControl: "3600",
          contentType: imageFile.type,
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = client.storage
        .from("product-images")
        .getPublicUrl(filePath);
      finalImageUrl = publicUrlData.publicUrl;
    }

    const productData = {
      name,
      description,
      image_url: finalImageUrl,
      estimated_value: estimatedValue,
      status
    };

    let result;

    if (productId) {
      result = await client
        .from("products")
        .update(productData)
        .eq("id", productId);
    } else {
      result = await client
        .from("products")
        .insert([productData]);
    }

    if (result.error) {
      console.error("Product save error:", result.error);
      alert(lubT("saveProductError") + result.error.message);
      return;
    }

    $("#adminProductForm")?.reset();
    if ($("#adminProductId")) $("#adminProductId").value = "";
    const preview = $("#adminProductImagePreview");
    if (preview) preview.style.display = "none";

    alert(productId ? lubT("productUpdated") : lubT("productAdded"));
    await loadAdminProducts();

  } catch (error) {
    console.error("Product save error:", error);
    alert("Product save/upload failed: " + (error.message || "Unknown error"));
  }
}


async function editAdminProduct(id) {
  const client = db();

  if (!client || !id) {
    showToast(lubT("databaseUnavailable"));
    return;
  }

  try {
    const { data: product, error } = await client
      .from("products")
      .select("id, name, description, image_url, estimated_value, status")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    if (!product) throw new Error(lubT("unableLoadProduct"));

    $("#adminProductId").value = String(product.id);
    $("#adminProductName").value = product.name || "";
    $("#adminProductDescription").value = product.description || "";
    $("#adminProductImage").value = product.image_url || "";
    $("#adminProductValue").value = product.estimated_value ?? "";
    $("#adminProductStatus").value = product.status || "draft";

    const fileInput = $("#adminProductImageFile");
    if (fileInput) fileInput.value = "";

    const preview = $("#adminProductImagePreview");
    const previewImg = $("#adminProductImagePreviewImg");

    if (preview && previewImg && product.image_url) {
      previewImg.src = product.image_url;
      preview.style.display = "block";
    } else if (preview && previewImg) {
      previewImg.removeAttribute("src");
      preview.style.display = "none";
    }

    $("#adminProductForm")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    showToast(lubT("productLoaded"));

  } catch (error) {
    console.error("Product edit error:", error);
    showToast(lubT("unableLoadProduct") + " " + (error.message || ""));
  }
}


async function loadAdminProducts() {
  const client = db();
  const list = $("#adminProductsList");

  if (!client || !list) return;

  list.innerHTML = `<p>${lubT("loadingProducts")}</p>`;

  try {
    const { data: products, error } = await client
      .from("products")
      .select("id, name, description, image_url, estimated_value, status, created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!products || products.length === 0) {
      list.innerHTML = `<p>${lubT("noProductsFound")}</p>`;
      return;
    }

    const productIds = products.map(product => product.id);

    const { data: competitions, error: competitionError } =
      await client
        .from("competitions")
        .select("id, product_id, title, status")
        .in("product_id", productIds);

    if (competitionError) throw competitionError;

    const linkedCompetitions = competitions || [];

    list.innerHTML = products.map(product => {
      const linked = linkedCompetitions.filter(
        competition => String(competition.product_id) === String(product.id)
      );

      return `
        <div class="admin-product-item">
          ${product.image_url ? `
            <img
              src="${escapeHTML(product.image_url)}"
              alt="${escapeHTML(product.name || lubT("unknown"))}"
              class="admin-product-image"
            >
          ` : ""}

          <h4>${escapeHTML(product.name || "")}</h4>

          <p>${escapeHTML(product.description || "")}</p>

          <p>${lubT("estimatedValue")}
            ${formatETB(product.estimated_value)}
          </p>

          <p>${lubT("status")}
            ${escapeHTML(product.status || "")}
          </p>

          <div class="linked-competitions">
            <strong>${lubT("linkedCompetitions")} (${linked.length})</strong>

            ${
              linked.length
                ? linked.map(competition => `
                    <p>
                      ${lubT("competitionNumber")}${escapeHTML(competition.id)}:
                      ${escapeHTML(competition.title || lubT("untitled"))}
                      — <span class="competition-status status-${escapeHTML(
                        String(competition.status || "unknown").toLowerCase()
                      )}">
                        ${escapeHTML(competition.status || lubT("unknown"))}
                      </span>
                    </p>
                  `).join("")
                : `<p>${lubT("noLinkedCompetitions")}</p>`
            }
          </div>

          <button type="button"
            class="edit-admin-product"
            data-id="${escapeHTML(product.id)}">
            ${lubT("edit")}
          </button>

          <button type="button"
            class="delete-admin-product"
            data-id="${escapeHTML(product.id)}">
            ${lubT("delete")}
          </button>
        </div>
      `;
    }).join("");

  } catch (error) {
    console.error("Admin product loading error:", error);
    list.innerHTML =
      `<p>${lubT("unableLoadProducts")}</p>`;
  }
}



async function finalizeAdminCompetition(id) {
  const client = db();

  if (!client || !id) {
    showToast(lubT("databaseUnavailable"));
    return;
  }

  const competitionId = Number(id);

  if (!Number.isSafeInteger(competitionId) || competitionId <= 0) {
    showToast(lubT("invalidCompetitionId"));
    return;
  }

  const confirmed = confirm(
    lubT("confirmFinalize")
  );

  if (!confirmed) return;

  try {
    const { data, error } = await client.rpc(
      "lub_finalize_competition_secure",
      {
        p_competition_id: competitionId
      }
    );

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    if (!result) {
      throw new Error(lubT("noFinalizationResult"));
    }

    if (result.result_status === "WINNER_FOUND") {
      showToast(
        lubT("winningBid") +
        formatETB(result.winning_amount)
      );
    } else if (result.result_status === "NO_WINNER") {
      showToast(lubT("noQualifyingBid"));
    } else {
      showToast(lubT("reviewCompetitionResult"));
    }

    await loadAdminCompetitions();

  } catch (error) {
    console.error("Competition finalization error:", error);

    showToast(
      lubT("finalizeError") +
      (error.message || lubT("unknown"))
    );
  }
}

// =========================================
// EDIT ADMIN COMPETITION
// =========================================

// =========================================
// EDIT ADMIN COMPETITION
// =========================================
async function editAdminCompetition(id) {
  const client = db();

  if (!client || !id) {
    showToast(lubT("databaseUnavailable"));
    return;
  }

  try {
    const { data, error } = await client
      .from("competitions")
      .select("*")
      .eq("id", id)
      .eq("status", "draft")
      .single();

    if (error) throw error;

    await loadCompetitionProducts();

    $("#adminCompetitionId").value = data.id;
    $("#adminCompetitionProduct").value = data.product_id;
    $("#adminCompetitionTitle").value = data.title || "";
    $("#adminCompetitionDescription").value =
      data.description || "";

    const toLocalDateTime = value => {
      if (!value) return "";

      const date = new Date(value);
      const offset = date.getTimezoneOffset();

      return new Date(
        date.getTime() - offset * 60000
      ).toISOString().slice(0, 16);
    };

    $("#adminCompetitionStart").value =
      toLocalDateTime(data.start_time);

    $("#adminCompetitionEnd").value =
      toLocalDateTime(data.end_time);

    $("#adminCompetitionBidPrice").value =
      data.bid_price ?? "";

    $("#adminCompetitionManager").style.display = "block";

    showToast(lubT("competitionLoaded"));

    $("#adminCompetitionForm")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch (error) {
    console.error("Edit competition error:", error);
    showToast(
      lubT("loadCompetitionError") + error.message
    );
  }
}

// =========================================
// PUBLISH ADMIN COMPETITION
// =========================================

async function publishAdminCompetition(id) {
  const client = db();

  if (!client || !id) {
    showToast(lubT("databaseUnavailable"));
    return;
  }

  const competitionId = Number(id);

  if (
    !Number.isSafeInteger(competitionId) ||
    competitionId <= 0
  ) {
    showToast(lubT("invalidCompetitionId"));
    return;
  }

  const confirmed = confirm(
    lubT("confirmPublish")
  );

  if (!confirmed) return;

  try {
    const { data, error } = await client
      .from("competitions")
      .update({ status: "active" })
      .eq("id", competitionId)
      .eq("status", "draft")
      .select("id, status")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error(
        lubT("competitionNotPublished")
      );
    }

    showToast(lubT("competitionPublished"));

    await loadAdminCompetitions();

  } catch (error) {
    console.error("Publish competition error:", error);
    showToast(
      lubT("publishCompetitionError") + error.message
    );
  }
}

async function deleteAdminProduct(id) {
  const client = db();

  if (!client || !id) return;

  const confirmed = confirm(
    lubT("confirmDeleteProduct")
  );

  if (!confirmed) return;

  try {
    const { data: competitions, error: checkError } = await client
      .from("competitions")
      .select("id")
      .eq("product_id", id)
      .limit(1);

    if (checkError) throw checkError;

    if (competitions && competitions.length > 0) {
      const competitionIds = competitions
        .map(item => item.id)
        .join(", ");

      showToast(
        lubT("productLinkedError") + competitionIds
      );
      return;
    }

    const { error } = await client
      .from("products")
      .delete()
      .eq("id", id);

    if (error) throw error;

    showToast(lubT("productDeleted"));
    await loadAdminProducts();

  } catch (error) {
    console.error("Product deletion error:", error);
    showToast(
      lubT("deleteProductError") + error.message
    );
  }
}

// =========================================

// LUB PROMOTION BOARD
function promoDate(v){if(!v)return null;const d=new Date(v);return isNaN(d)?null:d.toISOString();}
function promoDateText(v){return v?new Date(v).toLocaleString():"";}
async function loadAdminPromotions(){const l=$("#adminPromotionsList"),c=db();if(!l||!c)return;l.textContent="Loading promotions...";try{const {data,error}=await c.from("lub_promotions").select("*").order("created_at",{ascending:false});if(error)throw error;if(!data?.length){l.textContent="No promotions yet.";return;}l.innerHTML=data.map(p=>'<article class="admin-promotion-item">'+(p.image_url?'<img src="'+escapeHTML(p.image_url)+'" alt="">':'<div class="admin-promotion-placeholder">LUB</div>')+'<div><b>'+escapeHTML(p.title_en)+'</b><p>'+escapeHTML(p.description_en||"")+'</p><small>'+escapeHTML(p.status)+' · '+Number(p.free_bid_quantity||0)+' free bids · '+escapeHTML(promoDateText(p.starts_at))+'</small><div class="admin-promotion-item-actions"><button class="edit-admin-promotion" data-id="'+p.id+'">Edit</button>'+(p.status==="published"?'<button class="pause-admin-promotion" data-id="'+p.id+'">Pause</button>':'<button class="publish-admin-promotion" data-id="'+p.id+'">Publish</button>')+'<button class="delete-admin-promotion" data-id="'+p.id+'">Delete</button></div></div></article>').join("");}catch(e){l.textContent="Promotions unavailable: "+e.message;}}
function promotionDesignPreview(){const card=$("#adminPromotionPreview");if(!card)return;const title=$("#adminPromotionTitleAm").value.trim()||$("#adminPromotionTitleEn").value.trim()||"Your announcement title";const message=$("#adminPromotionDescriptionAm").value.trim()||$("#adminPromotionDescriptionEn").value.trim()||"Your announcement message will appear here.";const theme=$("#adminPromotionTheme").value,style=$("#adminPromotionStyle").value,graphic=$("#adminPromotionGraphic").value,img=$("#adminPromotionImage").value.trim();card.className="lub-promotion-card promotion-theme-"+theme+" promotion-style-"+style;card.innerHTML=(img?'<img src="'+escapeHTML(img)+'" alt="">':'<div class="lub-promotion-art">'+graphic+'</div>')+'<div class="lub-promotion-content"><span>ANNOUNCEMENT</span><h3>'+escapeHTML(title)+'</h3><p>'+escapeHTML(message)+'</p></div>';}
async function saveAdminPromotion(e,forceStatus){if(e)e.preventDefault();const c=db(),id=$("#adminPromotionId").value,s=promoDate($("#adminPromotionStart").value),z=promoDate($("#adminPromotionEnd").value),status=forceStatus||$("#adminPromotionStatus").value||"published";const title=$("#adminPromotionTitleEn").value.trim(),amTitle=$("#adminPromotionTitleAm").value.trim();const row={title_en:title,title_am:amTitle||null,description_en:$("#adminPromotionDescriptionEn").value.trim(),description_am:$("#adminPromotionDescriptionAm").value.trim()||null,image_url:$("#adminPromotionImage").value.trim()||null,promotion_type:$("#adminPromotionType").value||"announcement",design_theme:$("#adminPromotionTheme").value,design_style:$("#adminPromotionStyle").value,graphic_symbol:$("#adminPromotionGraphic").value,free_bid_quantity:Number($("#adminPromotionFreeBids").value||0),free_bid_expiry_days:Number($("#adminPromotionExpiry").value||0),eligible_audience:$("#adminPromotionAudience").value.trim()||null,starts_at:s,ends_at:z,status};if(!title||(s&&z&&new Date(z)<=new Date(s)))return showToast("Enter an announcement title and check the dates.");try{const q=id?await c.from("lub_promotions").update(row).eq("id",id):await c.from("lub_promotions").insert(row);if(q.error)throw q.error;$("#adminPromotionForm").reset();$("#adminPromotionId").value="";promotionDesignPreview();await loadAdminPromotions();await loadPublicPromotions();showToast(status==="published"?"Announcement published.":"Draft saved.");}catch(x){showToast("Promotion save failed: "+x.message);}}
async function editAdminPromotion(id){const {data,error}=await db().from("lub_promotions").select("*").eq("id",id).single();if(error||!data)return;const v={adminPromotionId:data.id,adminPromotionTitleEn:data.title_en,adminPromotionTheme:data.design_theme||"gold",adminPromotionStyle:data.design_style||"modern",adminPromotionGraphic:data.graphic_symbol||"🎁",adminPromotionTitleAm:data.title_am,adminPromotionDescriptionEn:data.description_en,adminPromotionDescriptionAm:data.description_am,adminPromotionImage:data.image_url,adminPromotionType:data.promotion_type,adminPromotionFreeBids:data.free_bid_quantity,adminPromotionExpiry:data.free_bid_expiry_days,adminPromotionAudience:data.eligible_audience,adminPromotionStart:data.starts_at?new Date(data.starts_at).toISOString().slice(0,16):"",adminPromotionEnd:data.ends_at?new Date(data.ends_at).toISOString().slice(0,16):"",adminPromotionStatus:data.status};Object.entries(v).forEach(([k,x])=>{if($("#"+k))$("#"+k).value=x??"";});promotionDesignPreview();}
async function setAdminPromotionStatus(id,status){const {error}=await db().from("lub_promotions").update({status}).eq("id",id);if(error)return showToast(error.message);await loadAdminPromotions();await loadPublicPromotions();}
async function deleteAdminPromotion(id){if(!confirm("Delete this promotion?"))return;const {error}=await db().from("lub_promotions").delete().eq("id",id);if(error)return showToast(error.message);await loadAdminPromotions();await loadPublicPromotions();}
async function loadPublicPromotions(){const s=$("#publicPromotions"),l=$("#publicPromotionList"),fallback=$("#heroSloganDefault"),c=db();if(!s||!l||!c)return;try{const n=new Date().toISOString(),{data,error}=await c.from("lub_promotions").select("id,title_en,title_am,description_en,description_am,image_url,design_theme,design_style,graphic_symbol").eq("status","published").or("starts_at.is.null,starts_at.lte."+n).or("ends_at.is.null,ends_at.gt."+n).order("created_at",{ascending:false});if(error)throw error;const am=document.documentElement.lang==="am";const cards=(data||[]).map(p=>{const title=am?(p.title_am||p.title_en):p.title_en;const rawMessage=am?(p.description_am||""):(p.description_en||"");const message=rawMessage.trim().toLocaleLowerCase()===String(title||"").trim().toLocaleLowerCase()?"":rawMessage;const media=p.image_url?'<img class="lub-promotion-led-image" src="'+escapeHTML(p.image_url)+'" alt="">':'<div class="lub-promotion-led-art">'+escapeHTML(p.graphic_symbol||"🎁")+'</div>';return {theme:p.design_theme||"gold",style:p.design_style||"modern",media,content:'<h3>'+escapeHTML(title||"")+'</h3>'+(message?'<p>'+escapeHTML(message)+'</p>':'')};});cards.push({theme:"gold",style:"modern",media:'<div class="lub-promotion-led-art lub-slogan-art">🏆</div>',content:'<div class="lub-slogan-words"><strong>Bid Smart.</strong><strong>Think Smart.</strong><strong>Win Fair.</strong></div>'});l.innerHTML=cards.map((p,i)=>'<article class="lub-promotion-card lub-promotion-led-slide promotion-theme-'+escapeHTML(p.theme)+' promotion-style-'+escapeHTML(p.style)+'" style="--promo-index:'+i+';--promo-count:'+cards.length+';animation-duration:'+(cards.length*5)+'s;animation-delay:-'+(i*5)+'s">'+p.media+'<div class="lub-promotion-content">'+p.content+'</div></article>').join("");if(fallback)fallback.style.display="none";l.style.display="block";s.classList.add("has-live-promotion");}catch(e){console.error(e);l.innerHTML="";l.style.display="none";s.classList.remove("has-live-promotion");if(fallback)fallback.style.display="";}}

// ADMIN BID MONITORING
// =========================================



async function loadAdminBids() {
  const client = db();
  const list = $("#adminBidsList");

  if (!client || !list) return;

  list.innerHTML = `<p>${lubT("loadingBids")}</p>`;

  try {
    const { data: bids, error: bidsError } = await client
      .from("bids")
      .select("id, competition_id, user_id, bid_amount, status, created_at")
      .order("created_at", { ascending: false });

    if (bidsError) throw bidsError;

    if (!bids || bids.length === 0) {
      list.innerHTML = `<p>${lubT("noBidsFound")}</p>`;
      return;
    }

    const bidIds = bids.map(bid => bid.id);

    const { data: payments, error: paymentsError } = await client
      .from("payment_transactions")
      .select("id, bid_id, status, provider, verified_at, provider_reference")
      .in("bid_id", bidIds);

    if (paymentsError) throw paymentsError;

    const paymentByBid = new Map(
      (payments || []).map(payment => [
        String(payment.bid_id),
        payment
      ])
    );

    const competitionIds = [
      ...new Set(bids.map(bid => String(bid.competition_id)))
    ];

    const reports = await Promise.all(
      competitionIds.map(async competitionId => {
        const { data, error } = await client.rpc(
          "lub_bid_report",
          { p_competition_id: competitionId }
        );

        if (error) {
          console.error(
            "Bid report error for competition:",
            competitionId,
            error
          );

          return {
            competitionId,
            available: false,
            amounts: new Map()
          };
        }

        const amounts = new Map(
          (data || []).map(item => [
            Number(item.bid_amount).toFixed(2),
            item.bid_result
          ])
        );

        return {
          competitionId,
          available: true,
          amounts
        };
      })
    );

    const reportByCompetition = new Map(
      reports.map(report => [
        report.competitionId,
        report
      ])
    );

    const records = bids.map(bid => {
      const payment = paymentByBid.get(String(bid.id));

      const paymentStatus = payment
        ? String(payment.status).toLowerCase()
        : "missing";

      const eligible =
        String(bid.status).toLowerCase() === "accepted" &&
        paymentStatus === "paid" &&
        Boolean(payment.verified_at);

      let classification = "NOT ELIGIBLE";

      if (eligible) {
        const report = reportByCompetition.get(
          String(bid.competition_id)
        );

        if (!report || !report.available) {
          classification = "REPORT UNAVAILABLE";
        } else {
          classification =
            report.amounts.get(
              Number(bid.bid_amount).toFixed(2)
            ) || "UNCLASSIFIED";
        }
      }

      return {
        bid,
        payment,
        paymentStatus,
        eligible,
        classification
      };
    });

    const totalBids = records.length;
    const eligibleBids = records.filter(item => item.eligible).length;
    const uniqueBids = records.filter(
      item => item.classification === "UNIQUE"
    ).length;
    const duplicateBids = records.filter(
      item => item.classification === "DUPLICATE"
    ).length;

    list.innerHTML = `
      <div class="admin-bid-summary">
        <div class="activity-record">
          <p>${lubT("totalSubmittedBids")}</p>
          <h3>${totalBids}</h3>
        </div>

        <div class="activity-record">
          <p>${lubT("eligibleBids")}</p>
          <h3>${eligibleBids}</h3>
        </div>

        <div class="activity-record">
          <p>${lubT("uniqueAmounts")}</p>
          <h3>${uniqueBids}</h3>
        </div>

        <div class="activity-record">
          <p>${lubT("duplicateAmounts")}</p>
          <h3>${duplicateBids}</h3>
        </div>
      </div>

      <div class="admin-bid-filters">
        <input
          type="search"
          id="adminBidSearch"
          placeholder="${lubT("searchBids")}"
        >

        <select id="adminBidFilter">
          <option value="all">${lubT("allBids")}</option>
          <option value="eligible">${lubT("eligibleBids")}</option>
          <option value="pending">${lubT("pendingPayments")}</option>
          <option value="paid">${lubT("paidPayments")}</option>
          <option value="failed">${lubT("failedPayments")}</option>
          <option value="cancelled">${lubT("cancelledPayments")}</option>
          <option value="unique">${lubT("uniqueBids")}</option>
          <option value="duplicate">${lubT("duplicateBids")}</option>
        </select>

        <button type="button" id="adminBidRefresh">
          ${lubT("refreshBids")}
        </button>
      </div>

      <div id="adminBidRecords"></div>
    `;

    const recordsContainer = $("#adminBidRecords");

    recordsContainer.innerHTML = records.map(item => {
      const bid = item.bid;
      const payment = item.payment;

      const paymentLabel = payment
        ? item.paymentStatus.toUpperCase()
        : lubT("noPaymentRecord");

      const provider = payment?.provider || lubT("notSelected");

      const verified = payment?.verified_at
        ? new Date(payment.verified_at).toLocaleString()
        : lubT("notVerified");

      const reference =
        payment?.provider_reference || lubT("notAvailable");

      const date = bid.created_at
        ? new Date(bid.created_at).toLocaleString()
        : lubT("notAvailable");

      const classificationLabels = {
        "NOT ELIGIBLE": lubT("notEligible"),
        "REPORT UNAVAILABLE": lubT("reportUnavailable"),
        "UNCLASSIFIED": lubT("unclassified"),
        "UNIQUE": lubT("uniqueBids"),
        "DUPLICATE": lubT("duplicateBids")
      };

      const classificationLabel =
        classificationLabels[item.classification] ||
        item.classification;

      const searchText = [
        bid.id,
        bid.competition_id,
        bid.user_id,
        bid.bid_amount,
        bid.status,
        paymentLabel,
        provider,
        item.classification
      ].join(" ").toLowerCase();

      return `
        <div
          class="activity-record admin-bid-record"
          data-payment="${escapeHTML(item.paymentStatus)}"
          data-classification="${escapeHTML(item.classification.toLowerCase())}"
          data-eligible="${item.eligible}"
          data-search="${escapeHTML(searchText)}"
        >
          <p>${lubT("bidId")}: <strong>${escapeHTML(bid.id)}</strong></p>

          <p>
            ${lubT("competition")}:
            <strong>${escapeHTML(bid.competition_id)}</strong>
          </p>

          <p>
            ${lubT("userId")}:
            <strong>${escapeHTML(bid.user_id || lubT("notAvailable"))}</strong>
          </p>

          <p>
            ${lubT("bidAmount")}:
            <strong>${formatETB(bid.bid_amount)}</strong>
          </p>

          <p>
            ${lubT("bidStatus")}:
            <strong>${escapeHTML(bid.status)}</strong>
          </p>

          <p>
            ${lubT("paymentStatus")}:
            <strong>${escapeHTML(paymentLabel)}</strong>
          </p>

          <p>
            ${lubT("paymentProvider")}:
            ${escapeHTML(provider)}
          </p>

          <p>
            ${lubT("paymentReference")}:
            ${escapeHTML(reference)}
          </p>

          <p>
            ${lubT("verifiedAt")}:
            ${escapeHTML(verified)}
          </p>

          <p>
            ${lubT("classification")}:
            <strong>${escapeHTML(classificationLabel)}</strong>
          </p>

          <p>${lubT("dateSubmitted")}: ${escapeHTML(date)}</p>
        </div>
      `;
    }).join("");

    const searchInput = $("#adminBidSearch");
    const filterSelect = $("#adminBidFilter");

    function applyBidFilters() {
      const searchTerm = searchInput.value.trim().toLowerCase();
      const filter = filterSelect.value;

      recordsContainer
        .querySelectorAll(".admin-bid-record")
        .forEach(record => {
          const matchesSearch =
            record.dataset.search.includes(searchTerm);

          let matchesFilter = true;

          if (filter === "eligible") {
            matchesFilter = record.dataset.eligible === "true";
          } else if (filter === "unique") {
            matchesFilter =
              record.dataset.classification === "unique";
          } else if (filter === "duplicate") {
            matchesFilter =
              record.dataset.classification === "duplicate";
          } else if (
            ["pending", "paid", "failed", "cancelled"].includes(filter)
          ) {
            matchesFilter = record.dataset.payment === filter;
          }

          record.style.display =
            matchesSearch && matchesFilter ? "" : "none";
        });
    }

    searchInput.addEventListener("input", applyBidFilters);
    filterSelect.addEventListener("change", applyBidFilters);

    $("#adminBidRefresh").addEventListener("click", () => {
      loadAdminBids();
    });

  } catch (error) {
    console.error("Admin bid management error:", error);

    list.innerHTML = `
      <p>${lubT("unableLoadBids")}</p>
      <p>${lubT("checkAdminDatabase")}</p>
    `;
  }
}


// =========================================
// ADMIN PAYMENT MONITORING — READ ONLY
// =========================================


async function loadAdminPayments() {
  const client = db();
  const list = $("#adminPaymentsList");

  if (!client || !list) return;

  list.innerHTML = `<p>${lubT("loadingPayments")}</p>`;

  try {
    const { data, error } = await client
      .from("payment_transactions")
      .select("id, bid_id, batch_id, user_id, amount, currency, provider, status, verified_at, simulated_at, created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    adminPaymentRecords = data || [];

    const payments = adminPaymentRecords;

    const totalCount = $("#paymentTotalCount");
    const pendingCount = $("#paymentPendingCount");
    const paidCount = $("#paymentPaidCount");
    const failedCount = $("#paymentFailedCount");
    const simulatedCount = $("#paymentSimulatedCount");

    if (totalCount) totalCount.textContent = payments.length;

    if (pendingCount) {
      pendingCount.textContent =
        payments.filter(p => p.status === "pending").length;
    }

    if (paidCount) {
      paidCount.textContent =
        payments.filter(p => p.status === "paid").length;
    }

    if (failedCount) {
      failedCount.textContent =
        payments.filter(p => p.status === "failed").length;
    }

    if (simulatedCount) {
      simulatedCount.textContent =
        payments.filter(p => p.status === "simulated").length;
    }

    list.innerHTML = `
      <div class="payment-tools">
        <input
          type="search"
          id="adminPaymentSearch"
          placeholder="${lubT("searchPayments")}"
        >

        <select id="adminPaymentStatusFilter">
          <option value="all">${lubT("allStatuses")}</option>
          <option value="pending">${lubT("pending")}</option>
          <option value="paid">${lubT("paid")}</option>
          <option value="failed">${lubT("failed")}</option>
          <option value="cancelled">${lubT("cancelled")}</option>
          <option value="simulated">${lubT("simulatedTest")}</option>
        </select>

        <button type="button" id="refreshAdminPayments">
          ${lubT("refreshPayments")}
        </button>
      </div>

      <div id="adminPaymentRecords"></div>
    `;

    const search = $("#adminPaymentSearch");
    const filter = $("#adminPaymentStatusFilter");
    const records = $("#adminPaymentRecords");
    const refresh = $("#refreshAdminPayments");

    function renderPayments() {
      const query = search.value.trim().toLowerCase();
      const status = filter.value;

      const filtered = payments.filter(payment => {
        const matchesSearch =
          String(payment.id).toLowerCase().includes(query) ||
          String(payment.bid_id).toLowerCase().includes(query);

        const matchesStatus =
          status === "all" || payment.status === status;

        return matchesSearch && matchesStatus;
      });

      if (filtered.length === 0) {
        records.innerHTML =
          `<p>${lubT("noPaymentRecords")}</p>`;
        return;
      }

      records.innerHTML = filtered.map(payment => `
        <div class="activity-record">
          <p>${lubT("paymentId")}: ${escapeHTML(payment.id)}</p>
          <p>${lubT("bidId")}: ${escapeHTML(payment.bid_id)}</p>
          <p>${lubT("userId")}: ${escapeHTML(payment.user_id)}</p>

          <p>${lubT("amount")}:
            <strong>
              ${escapeHTML(payment.amount)}
              ${escapeHTML(payment.currency || "ETB")}
            </strong>
          </p>

          <p>${lubT("provider")}:
            ${escapeHTML(payment.provider || lubT("unselected"))}
          </p>

          <p>${lubT("batchId")}:
            ${escapeHTML(payment.batch_id || lubT("singleBid"))}
          </p>

          <p>${lubT("simulation")}:
            <strong>
              ${payment.status === "simulated"
                ? lubT("testPayment")
                : lubT("notSimulated")}
            </strong>
          </p>

          <p>${lubT("paymentStatus")}:
            <strong>${escapeHTML(payment.status)}</strong>
          </p>

          <p>${lubT("verifiedAt")}:
            ${payment.verified_at
              ? escapeHTML(new Date(payment.verified_at).toLocaleString())
              : lubT("notVerified")}
          </p>

          <p>${lubT("created")}:
            ${escapeHTML(new Date(payment.created_at).toLocaleString())}
          </p>
        </div>
      `).join("");
    }

    search.addEventListener("input", renderPayments);
    filter.addEventListener("change", renderPayments);
    refresh.addEventListener("click", loadAdminPayments);

    renderPayments();

  } catch (error) {
    console.error("Admin payment monitoring error:", error);
    list.innerHTML =
      `<p>${lubT("unableLoadPayments")}</p>`;
  }
}

    // =========================================
  // EVENT LISTENERS
  // =========================================

  function initializeEventListeners() {
    console.log("LUB EVENT LISTENERS INITIALIZED");

    $("#notificationsFolder")?.addEventListener("toggle", async event => {
      if (!event.target.open) return;
      const result = await db()?.auth.getUser();
      if (result?.data?.user) await loadMyNotifications(result.data.user.id);
    });
    $("#refreshNotificationsBtn")?.addEventListener("click", async event => {
      event.preventDefault();
      const result = await db()?.auth.getUser();
      if (result?.data?.user) await loadMyNotifications(result.data.user.id);
    });
    $("#myNotificationsList")?.addEventListener("click", event => {
      const button = event.target.closest(".mark-notification-read");
      if (button) markLubNotificationRead(button.dataset.notificationId);
    });

    // =========================================
    // AUTHENTICATION FORM
    // =========================================

    $("#authForm")?.addEventListener("submit", async event => {
      event.preventDefault();
      await handleModalSubmit();
    });

    $("#passwordResetForm")?.addEventListener(
      "submit",
      handlePasswordReset
    );

    // FORGOT PASSWORD EVENT
    $("#forgotPasswordBtn")?.addEventListener("click", async () => {
      try {
        const client = db();

        if (!client) {
          throw new Error(lubT("databaseUnavailable"));
        }

        const identifier =
          $("#phoneInput")?.value.trim() || "";

        const isEmail =
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);

        if (!isEmail) {
          showToast(lubT("enterRegisteredEmail"));
          return;
        }

        const { error } =
          await client.auth.resetPasswordForEmail(
            identifier.toLowerCase(),
            {
              redirectTo:
                "https://tarikumakebo00-oss.github.io/Lub-website/"
            }
          );

        if (error) throw error;

        showToast(lubT("passwordResetSent"));

      } catch (error) {
        console.error("Password reset error:", error);
        showToast(
          error.message || lubT("passwordResetFailed")
        );
      }
    });

    // =========================================
    // PRODUCT FORM EVENTS
    // =========================================

    $("#adminProductForm")?.addEventListener(
      "submit",
      async event => {
        event.preventDefault();
        await saveAdminProduct();
      }
    );

    $("#adminProductImageFile")?.addEventListener("change", event => {
      const file = event.target.files?.[0];
      const preview = $("#adminProductImagePreview");
      const previewImg = $("#adminProductImagePreviewImg");
      if (!file || !preview || !previewImg) return;
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size > 5 * 1024 * 1024) {
        alert("Choose a JPG, PNG or WebP image smaller than 5 MB.");
        event.target.value = "";
        preview.style.display = "none";
        return;
      }
      previewImg.src = URL.createObjectURL(file);
      preview.style.display = "block";
    });

    // =========================================
    // COMPETITION FORM EVENTS
    // =========================================

    $("#adminCompetitionForm")?.addEventListener(
      "submit",
      async event => {
        event.preventDefault();

        console.log("COMPETITION FORM SUBMITTED");
        showToast(lubT("competitionFormSubmitted"));

        await saveAdminCompetition();
      }
    );

    $("#cancelProductEdit")?.addEventListener("click", () => {
      $("#adminProductForm")?.reset();

      if ($("#adminProductId")) {
        $("#adminProductId").value = "";
      }
    });

    // =========================================
    // MAIN CLICK EVENTS
    // =========================================

    document.addEventListener("click", async event => {
      if (!(event.target instanceof Element)) return;

      const target = event.target;

      // REGISTER
      if (target.closest("#registerBtn")) {
        openModal("register");
        return;
      }

      // LOGIN
      if (target.closest("#loginBtn")) {
        openModal("login");
        return;
      }

      // ACCOUNT
      if (target.closest("#accountBtn")) {
        try {
          const { data, error } = await db().auth.getUser();

          if (error) throw error;

          if (data?.user) {
            updateAccountDashboard(data.user);
          } else {
            openModal("login");
          }

        } catch (error) {
          console.error("Account error:", error);
          openModal("login");
        }

        return;
      }

      // CLOSE LOGIN / REGISTER MODAL
      if (target.closest("#closeModal")) {
        closeModal();
        return;
      }

      if (target.id === "modalBackdrop") {
        closeModal();
        return;
      }

      // LOGOUT — MEMBER AND ADMIN
      if (
        target.closest("#logoutBtn") ||
        target.closest("#adminLogoutBtn")
      ) {
        event.preventDefault();
        await logout();
        return;
      }

      // VIEW COMPETITION DETAILS
      const viewButton =
        target.closest(".view-competition-btn");

      if (viewButton) {
        showCompetitionDetails(viewButton.dataset.id);
        return;
      }

      const bidNowButton = target.closest(".bid-now-btn");
      if (bidNowButton) {
        showCompetitionDetails(bidNowButton.dataset.id, true);
        return;
      }

      const liveCompetitionStep = target.closest("[data-live-competition-step]");
      if (liveCompetitionStep) {
        showLiveCompetitionSlide(
          liveCompetitionSlideIndex + Number(liveCompetitionStep.dataset.liveCompetitionStep)
        );
        resetLiveCompetitionSlideTimer();
        return;
      }

      const resultsStep = target.closest("[data-results-step]");
      if (resultsStep) {
        showResultSlide(Number(resultsStep.dataset.resultsStep));
        resetResultSlideTimer();
        return;
      }

      // CLOSE COMPETITION DETAILS
      if (target.closest("#closeCompetitionDetails")) {
        closeCompetitionDetails();
        return;
      }

      if (target.id === "competitionDetailsModal") {
        closeCompetitionDetails();
        return;
      }

      // ENTER COMPETITION
      const enterButton =
        target.closest(".enter-competition-btn");

      if (enterButton) {
        closeCompetitionDetails();

        try {
          const { data, error } = await db().auth.getUser();

          if (error) throw error;

          if (data?.user) {
            updateAccountDashboard(data.user);
          } else {
            openModal("login");
          }

        } catch (error) {
          console.error("Competition entry error:", error);
          openModal("login");
        }

        return;
      }

      // PRODUCT BUTTON
      const productButton = target.closest(".view-btn");

      if (productButton) {
        handleProductButton(productButton);
        return;
      }

      // PAYMENT PROVIDER
      const providerButton =
        target.closest("[data-provider]");

      if (providerButton) {
        handlePaymentProvider(providerButton);
        return;
      }

      // EDIT AND DELETE ADMIN PRODUCT
      const editButton =
        target.closest(".edit-admin-product");

      const deleteButton =
        target.closest(".delete-admin-product");

      if (editButton) {
        await editAdminProduct(editButton.dataset.id);
        return;
      }

      if (deleteButton) {
        await deleteAdminProduct(deleteButton.dataset.id);
        return;
      }

      // PRODUCT FILTER
      const filterButton = target.closest(".filter");

      if (filterButton) {
        filterProducts(filterButton);
        return;
      }

      // ADMIN PAYMENT MANAGEMENT
      if (target.closest("#adminPaymentsBtn")) {
        const manager = $("#adminPaymentsManager");

        if (!manager) {
          showToast(lubT("paymentWorkspaceUnavailable"));
          return;
        }

        manager.style.display =
          getComputedStyle(manager).display === "none"
            ? "block"
            : "none";

        if (manager.style.display === "block") {
          await loadAdminPayments();
        }

        return;
      }

      // ADMIN BID MANAGEMENT
      if (target.closest("#adminBidsBtn")) {
        const manager = $("#adminBidsManager");

        if (!manager) {
          showToast(lubT("bidWorkspaceUnavailable"));
          return;
        }

        manager.style.display =
          getComputedStyle(manager).display === "none"
            ? "block"
            : "none";

        if (manager.style.display === "block") {
          await loadAdminBids();
        }

        return;
      }

      // OPEN RULES & REGULATIONS PAGE
      if (
        target.closest("#rulesNavLink") ||
        target.closest("#mobileRulesBtn")
      ) {
        event.preventDefault();

        $("#publicHome")?.style.setProperty("display", "none");
        $("#myAccount")?.style.setProperty("display", "none");
        $("#adminDashboard")?.style.setProperty("display", "none");

        const rulesPage = $("#rulesPage");

        if (rulesPage) {
          rulesPage.style.display = "block";
          rulesPage.scrollIntoView({ behavior: "smooth" });
        }

        $("#mainNavigation")?.classList.remove("open");
        $("#menuBtn")?.setAttribute("aria-expanded", "false");

        return;
      }

      // MOBILE BOTTOM NAVIGATION
      const bottomNavLink = target.closest(
        ".lub-bottom-nav a:not(#mobileRulesBtn)"
      );

      if (bottomNavLink) {
        event.preventDefault();

        const destinationId =
          bottomNavLink.getAttribute("href");

        const destination =
          document.querySelector(destinationId);

        if (!destination) return;

        $("#myAccount")?.style.setProperty("display", "none");
        $("#adminDashboard")?.style.setProperty("display", "none");
        $("#rulesPage")?.style.setProperty("display", "none");

        $("#publicHome")?.style.setProperty("display", "");
        $("#publicHeader")?.style.setProperty("display", "");
        $("#publicFooter")?.style.setProperty("display", "");

        bottomNavLink.parentElement
          .querySelectorAll("a")
          .forEach(link => link.classList.remove("active"));

        bottomNavLink.classList.add("active");

        destination.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });

        return;
      }

      // MOBILE MENU
      if (target.closest("#menuBtn")) {
        toggleMobileMenu();
        return;
      }

      // CLOSE MOBILE MENU AND RETURN FROM RULES PAGE
      if (target.closest("#mainNavigation a")) {
        const rulesPage = $("#rulesPage");

        if (rulesPage) {
          rulesPage.style.display = "none";
        }

        const publicHome = $("#publicHome");

        if (publicHome) {
          publicHome.style.display = "";
        }

        $("#mainNavigation")?.classList.remove("open");
        $("#menuBtn")?.setAttribute("aria-expanded", "false");

        if ($("#menuBtn")) {
          $("#menuBtn").textContent = "☰";
        }

        return;
      }
    });

    // =========================================
    // LANGUAGE SELECTION
    // =========================================

    const languageSelector = $("#language");

    if (languageSelector) {
      let savedLanguage = "en";

      try {
        savedLanguage =
          localStorage.getItem("lubLanguage") || "en";

      } catch (error) {
        console.warn("Could not load saved language.");
      }

      if (!["en", "am"].includes(savedLanguage)) {
        savedLanguage = "en";
      }

      languageSelector.value = savedLanguage;

      languageSelector.addEventListener(
        "change",
        handleLanguageChange
      );

      applyTranslations(savedLanguage);
    }

    // =========================================
    // ADMIN COMPETITION LIST EVENTS
    // =========================================

    $("#adminCompetitionsList")?.addEventListener(
      "click",
      async event => {
        if (!(event.target instanceof Element)) return;

        const editButton =
          event.target.closest(".edit-admin-competition");

        const publishButton =
          event.target.closest(".publish-admin-competition");

        const finalizeButton =
          event.target.closest(".finalize-admin-competition");

        if (editButton) {
          await editAdminCompetition(editButton.dataset.id);
          return;
        }

        if (publishButton) {
          await publishAdminCompetition(publishButton.dataset.id);
          return;
        }

        if (finalizeButton) {
          await finalizeAdminCompetition(finalizeButton.dataset.id);
        }
      }
    );

    // CANCEL COMPETITION EDIT
    $("#cancelCompetitionEdit")?.addEventListener(
      "click",
      () => {
        $("#adminCompetitionForm")?.reset();

        const competitionId = $("#adminCompetitionId");

        if (competitionId) {
          competitionId.value = "";
        }
      }
    );

    // =========================================
    // ADMIN PRODUCT MANAGEMENT
    // =========================================

    $("#adminProductsBtn")?.addEventListener("click", () => {
      const manager = $("#adminProductManager");

      if (!manager) return;

      manager.style.display =
        manager.style.display === "none" ||
        getComputedStyle(manager).display === "none"
          ? "block"
          : "none";

      if (manager.style.display === "block") {
        loadAdminProducts();
      }
    });

    // =========================================
    // ADMIN COMPETITION MANAGEMENT
    // =========================================

    $("#adminCompetitionsBtn")?.addEventListener(
      "click",
      () => {
        const manager = $("#adminCompetitionManager");

        if (!manager) {
          showToast(lubT("loadCompetitionError"));
          return;
        }

        manager.style.display =
          getComputedStyle(manager).display === "none"
            ? "block"
            : "none";

        if (manager.style.display === "block") {
          loadCompetitionProducts();
          loadAdminCompetitions();
        }
      }
    );
  }


  // =========================================
  // SUPABASE AUTHENTICATION
  // =========================================

  async function initializeAuthentication() {
    const client = db();

    if (!client) {
      console.error("Supabase client is missing.");
      showToast(lubT("databaseUnavailable"));
      return;
    }

    // SHOW PASSWORD RECOVERY
    function showPasswordRecovery() {
      const backdrop = $("#modalBackdrop");
      const authForm = $("#authForm");
      const resetForm = $("#passwordResetForm");
      const resetMessage = $("#passwordResetMessage");

      if (backdrop) {
        backdrop.classList.add("open");
        backdrop.setAttribute("aria-hidden", "false");
      }

      if (authForm) {
        authForm.style.display = "none";
      }

      if (resetForm) {
        resetForm.style.display = "block";
      }

      if (resetMessage) {
        resetMessage.style.display = "block";
        resetMessage.textContent =
          lubT("enterConfirmPassword");
      }
    }

    // UPDATE USER ACCESS
    async function updateUserAccess(user) {
      const adminDashboard = $("#adminDashboard");

      if (!user) {
        if (adminDashboard) {
          adminDashboard.style.display = "none";
        }

        await updateAccountDashboard(null);
        return;
      }

      try {
        const { data: isAdmin, error } =
          await client.rpc("is_active_admin");

        if (error) throw error;

        if (isAdmin === true) {
          if (adminDashboard) {
            adminDashboard.style.display = "block";
          }

          const accountDashboard = $("#myAccount");

          if (accountDashboard) {
            accountDashboard.style.display = "none";
          }

          const publicHome = $("#publicHome");
          const publicHeader = $("#publicHeader");
          const publicFooter = $("#publicFooter");

          if (publicHome) {
            publicHome.style.display = "none";
          }

          if (publicHeader) {
            publicHeader.style.display = "none";
          }

          if (publicFooter) {
            publicFooter.style.display = "none";
          }

          const status = $("#adminAccessStatus");

          if (status) {
            status.textContent =
              lubT("authorizedAdministrator");
          }

          console.log("LUB ADMIN: Loading bid monitoring...");
          await loadAdminBids();

          console.log("LUB ADMIN: Loading payment monitoring...");
          await loadAdminPayments();

          return;
        }

        if (adminDashboard) {
          adminDashboard.style.display = "none";
        }

        await updateAccountDashboard(user);

      } catch (error) {
        console.error(
          "Admin authorization check failed:",
          error
        );

        if (adminDashboard) {
          adminDashboard.style.display = "none";
        }

        await updateAccountDashboard(user);
      }
    }

    // AUTHENTICATION STATE
    try {
      client.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") {
          showPasswordRecovery();
          return;
        }

        if (event === "SIGNED_IN" && session?.user) {
          setTimeout(() => {
            void updateUserAccess(session.user);
          }, 0);

          return;
        }

        setTimeout(() => {
          void updateUserAccess(session?.user || null);
        }, 0);
      });

      const { data, error } =
        await client.auth.getUser();

      if (
        error &&
        error.name !== "AuthSessionMissingError"
      ) {
        console.warn(
          "Authentication check:",
          error.message
        );
      }

      await updateUserAccess(data?.user || null);

    } catch (error) {
      console.error(
        "Authentication initialization error:",
        error
      );

      await updateUserAccess(null);
    }
  }


  // =========================================
  // START LUB
  // =========================================

  async function initializeLUB() {
    initializeEventListeners();

    await initializeAuthentication();

    await loadActiveCompetitions(
      "#publicActiveCompetitionList"
    );

    await loadPublicCompetitionResults();
    await loadPublicPromotions();

    startCountdowns();
  }

  // =========================================
  // DOCUMENT READY
  // =========================================

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initializeLUB
    );

  } else {
    initializeLUB();
  }

})();