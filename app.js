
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

  let currentCompetition = null;
  let countdownInterval = null;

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

    setTimeout(() => {
      toast.classList.remove("show");
    }, 3000);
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
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "0 ETB";

    return amount.toLocaleString("en-US", {
      maximumFractionDigits: 0
    }) + " ETB";
  }

  function normalizePhone(phone) {
    let number = String(phone || "").replace(/\s+/g, "");

    if (number.startsWith("09") || number.startsWith("07")) {
      number = "+251" + number.substring(1);
    } else if (number.startsWith("251")) {
      number = "+" + number;
    }

    return number;
  }

  // =========================================
  // LOGIN AND REGISTRATION MODAL
  // =========================================

  function openModal(mode = "login", product = null) {
    const backdrop = $("#modalBackdrop");

    if (!backdrop) {
      showToast("Login window could not be opened. Please refresh the page.");
      return;
    }

    const title = $("#modalTitle");
    const description = $("#modalText");
    const nameLabel = $("#nameLabel");
    const phoneLabel = $("#phoneLabel");
    const passwordLabel = $("#passwordLabel");
    const submit = $("#modalSubmit");

    const nameInput = $("#nameInput");
    const phoneInput = $("#phoneInput");
    const passwordInput = $("#passwordInput");

    if (nameInput) nameInput.value = "";
    if (phoneInput) phoneInput.value = "";
    if (passwordInput) passwordInput.value = "";

    if (nameLabel) {
      nameLabel.style.display = mode === "register" ? "" : "none";
    }

    if (phoneLabel) phoneLabel.style.display = "";
    if (passwordLabel) passwordLabel.style.display = "";

    if (title) {
      title.textContent =
        mode === "register" ? "Create Your LUB Account" :
        mode === "product" ? "Welcome to LUB" :
        "Welcome Back";
    }

    if (description) {
      description.textContent =
        mode === "register"
          ? "Register for a LUB Ethiopia demo account."
          : mode === "product"
          ? "Please sign in to continue."
          : "Sign in to your LUB account.";
    }

    if (submit) {
      submit.textContent =
        mode === "register" ? "Create Account" :
        mode === "product" ? "Continue" :
        "Login";

      submit.dataset.mode = mode;
      submit.disabled = false;
    }

    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");

    setTimeout(() => {
      if (mode === "register" && nameInput) {
        nameInput.focus();
      } else if (phoneInput) {
        phoneInput.focus();
      }
    }, 100);

    currentCompetition = product || currentCompetition;
  }

  function closeModal() {
    const backdrop = $("#modalBackdrop");
    if (!backdrop) return;

    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
  }

  async function handleModalSubmit() {
    const client = db();
    if (!client) {
      showToast("Connection unavailable. Please refresh the page.");
      return;
    }

    const submit = $("#modalSubmit");
    const mode = submit?.dataset.mode || "login";

    const name = ($("#nameInput")?.value || "").trim();
    const phone = normalizePhone($("#phoneInput")?.value || "");
    const password = $("#passwordInput")?.value || "";

    if (mode === "register" && !name) {
      showToast("Please enter your full name.");
      return;
    }

    if (!phone) {
      showToast("Please enter your mobile number.");
      return;
    }

    if (password.length < 6) {
      showToast("Password must contain at least 6 characters.");
      return;
    }

    if (submit) {
      submit.disabled = true;
      submit.textContent = "Please wait...";
    }

    try {
      let result;

      if (mode === "register") {
        result = await client.auth.signUp({
          phone,
          password,
          options: {
            data: {
              full_name: name
            }
          }
        });
      } else {
        result = await client.auth.signInWithPassword({
          phone,
          password
        });
      }

      if (result.error) throw result.error;

      if (mode === "register" && !result.data.session) {
        closeModal();
        showToast(
          "Registration submitted. Follow the verification instructions if requested."
        );
        return;
      }

      closeModal();
      showToast(
        mode === "register"
          ? "Your LUB account has been created."
          : "Login successful."
      );

      await updateAccountDashboard(result.data.user);

    } catch (error) {
      console.error("Authentication error:", error);
      showToast(error.message || "Authentication failed.");
    } finally {
      if (submit) {
        submit.disabled = false;
        submit.textContent =
          mode === "register" ? "Create Account" :
          mode === "product" ? "Continue" :
          "Login";
      }
    }
  }

  // =========================================
  // ACCOUNT DASHBOARD
  // =========================================

  async function updateAccountDashboard(user = null) {
    const client = db();
    if (!client) return;

    if (!user) {
      const { data, error } = await client.auth.getUser();

      if (error) {
        console.error("Account lookup:", error);
        return;
      }

      user = data.user;
    }

    const account = $("#myAccount");
    const publicHeader = $("#publicHeader");
    const publicHome = $("#publicHome");
    const publicFooter = $("#publicFooter");

    if (!user) {
      if (account) account.style.display = "none";
      if (publicHeader) publicHeader.style.display = "";
      if (publicHome) publicHome.style.display = "";
      if (publicFooter) publicFooter.style.display = "";
      return;
    }

    if (account) account.style.display = "block";
    if (publicHeader) publicHeader.style.display = "none";
    if (publicHome) publicHome.style.display = "none";
    if (publicFooter) publicFooter.style.display = "none";

    const accountName = $("#accountName");
    const accountPhone = $("#accountPhone");
    const accountStatus = $("#accountStatus");

    if (accountName) {
      accountName.textContent =
        user.user_metadata?.full_name || "LUB Member";
    }

    if (accountPhone) {
      accountPhone.textContent = user.phone || "";
    }

    if (accountStatus) {
      accountStatus.textContent = "Registered";
    }

    loadActiveCompetitions("#activeCompetitionList");
  }

  async function logout() {
    const client = db();
    if (!client) return;

    const { error } = await client.auth.signOut();

    if (error) {
      showToast(error.message);
      return;
    }

    showToast("You have logged out.");
    await updateAccountDashboard(null);
    window.location.reload();
  }

  // =========================================
  // COMPETITION COUNTDOWN
  // =========================================

  function startCountdowns() {
    if (countdownInterval) {
      clearInterval(countdownInterval);
    }

    function update() {
      $$(".countdown-clock").forEach(clock => {
        const endValue = clock.dataset.end;
        if (!endValue) return;

        const end = new Date(endValue).getTime();
        const now = Date.now();
        let remaining = Math.max(0, end - now);

        const days = Math.floor(remaining / 86400000);
        remaining %= 86400000;

        const hours = Math.floor(remaining / 3600000);
        remaining %= 3600000;

        const minutes = Math.floor(remaining / 60000);
        remaining %= 60000;

        const seconds = Math.floor(remaining / 1000);

        const values = {
          ".days": days,
          ".hours": hours,
          ".minutes": minutes,
          ".seconds": seconds
        };

        Object.entries(values).forEach(([selector, value]) => {
          const element = $(selector, clock);
          if (element) {
            element.textContent = String(value).padStart(2, "0");
          }
        });
      });
    }

    update();
    countdownInterval = setInterval(update, 1000);
  }

  // =========================================
  // LOAD ACTIVE COMPETITIONS
  // =========================================

  async function loadActiveCompetitions(target = "#publicActiveCompetitionList") {
    const client = db();
    const container = $(target);

    if (!client || !container) return;

    const { data, error } = await client
      .from("competitions")
      .select(`
        id,
        product_id,
        title,
        description,
        start_time,
        end_time,
        status,
        bid_price,
        products (
          id,
          name,
          estimated_value,
          description,
          image_url
        )
      `)
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Competition loading error:", error);
      container.innerHTML =
        '<p class="empty-state">Unable to load competitions. Please try again later.</p>';
      return;
    }

    if (!data || data.length === 0) {
      container.innerHTML =
        '<p class="empty-state">No active competitions available right now.</p>';
      return;
    }

    container.innerHTML = data.map(competition => {
      const product = competition.products || {};
      const image = product.image_url || "";

      return `
        <article class="competition-item">
          <div class="featured-label">★ FEATURED COMPETITION</div>

          <div class="competition-image">
            ${
              image
                ? `<img src="${escapeHTML(image)}"
                    alt="${escapeHTML(product.name || "LUB product")}"
                    loading="lazy">`
                : `<div class="image-placeholder">LUB ETHIOPIA</div>`
            }
          </div>

          <div class="competition-info">
            <h3>${escapeHTML(competition.title)}</h3>

            <p class="product-name">
              ${escapeHTML(product.name || "LUB Product")}
            </p>

            <p class="estimated-value">
              Estimated value:
              <strong>${formatETB(product.estimated_value)}</strong>
            </p>

            <p class="entry-fee">
              Entry fee:
              <strong>${formatETB(competition.bid_price)}</strong>
            </p>

            <div class="countdown-clock"
                 data-end="${escapeHTML(competition.end_time)}">
              <div><strong class="days">00</strong><span>DAYS</span></div>
              <div><strong class="hours">00</strong><span>HOURS</span></div>
              <div><strong class="minutes">00</strong><span>MINUTES</span></div>
              <div><strong class="seconds">00</strong><span>SECONDS</span></div>
            </div>

            <p class="competition-close">
              Closes: ${escapeHTML(
                competition.end_time
                  ? new Date(competition.end_time).toLocaleString()
                  : "Not specified"
              )}
            </p>

            <button
              class="gold-btn view-competition-btn"
              type="button"
              data-id="${escapeHTML(competition.id)}">
              View Competition Details
            </button>
          </div>
        </article>
      `;
    }).join("");

    startCountdowns();
  }

  // =========================================
  // COMPETITION DETAILS
  // =========================================

  async function showCompetitionDetails(id) {
    const client = db();
    if (!client) return;

    const modal = $("#competitionDetailsModal");
    const content = $("#competitionDetailsContent");

    if (!modal || !content) {
      showToast("Competition details are unavailable.");
      return;
    }

    content.innerHTML = "<p>Loading competition details...</p>";

    modal.classList.add("open");
    modal.style.display = "flex";

    const { data, error } = await client
      .from("competitions")
      .select(`
        id,
        title,
        description,
        start_time,
        end_time,
        bid_price,
        products (
          name,
          estimated_value,
          image_url
        )
      `)
      .eq("id", id)
      .single();

    if (error || !data) {
      content.innerHTML =
        "<p>Unable to load competition details.</p>";
      console.error("Competition details:", error);
      return;
    }

    const product = data.products || {};

    content.innerHTML = `
      <div class="eyebrow dark">LUB ETHIOPIA</div>
      <h2>${escapeHTML(data.title)}</h2>

      ${
        product.image_url
          ? `<img src="${escapeHTML(product.image_url)}"
               alt="${escapeHTML(product.name || "Product")}"
               style="width:100%;max-height:240px;object-fit:contain;">`
          : ""
      }

      <h3>${escapeHTML(product.name || "LUB Product")}</h3>

      <p>${escapeHTML(data.description || "")}</p>

      <p>Estimated value:
        <strong>${formatETB(product.estimated_value)}</strong>
      </p>

      <p>Entry fee:
        <strong>${formatETB(data.bid_price)}</strong>
      </p>

      <hr>

      <h3>How LUB Works</h3>

      <p>
        Submit a whole-number bid of at least 1 ETB.
        Duplicate bid amounts are allowed, but duplicate amounts
        do not qualify to win.
      </p>

      <p>
        The winner is the participant with the lowest bid amount
        submitted exactly once.
      </p>

      <p>
        Results are published after the competition closes.
        The winner is announced after verification.
      </p>

      <hr>

      <h3>የጨዋታ ህጎች</h3>

      <p>
        ተሳታፊዎች ከ1 ብር ጀምሮ የተሟላ ቁጥር ያለው ጨረታ ማቅረብ ይችላሉ።
        ተመሳሳይ ጨረታዎች ሊኖሩ ይችላሉ፣ ግን ተመሳሳይ ጨረታ ለማሸነፍ አይበቃም።
      </p>

      <p>
        ውድድሩ ከተዘጋ በኋላ ውጤቱ ይታያል።
        አሸናፊው ከማረጋገጫ በኋላ ይገለጻል።
      </p>
<button
  class="gold-btn enter-competition-btn"
  type="button"
  data-id="${escapeHTML(data.id)}">
  ENTER COMPETITION
</button>

      <p class="demo-notice">
        DEMO ONLY — No real-money payments or paid bidding are enabled.
      </p>
    `;
  }

  function closeCompetitionDetails() {
    const modal = $("#competitionDetailsModal");
    if (!modal) return;

    modal.classList.remove("open");
    modal.style.display = "none";
  }

  // =========================================
  // PUBLIC COMPETITION RESULTS
  // =========================================

  async function loadPublicCompetitionResults() {
    const client = db();
    const container = $("#winners .result-panel");

    if (!client || !container) return;

    const { data, error } = await client.rpc(
      "lub_public_competition_results"
    );

    if (error) {
      console.error("Public results error:", error);
      container.innerHTML =
        "<p>Results are currently unavailable.</p>";
      return;
    }

    if (!data || data.length === 0) {
      container.innerHTML =
        "<p>No completed results yet.</p>";
      return;
    }

    container.innerHTML = data.map(result => `
      <div class="result-item">
        <h3>${escapeHTML(result.competition_title || "LUB Competition")}</h3>
        <p>Winning bid:
          <strong>${formatETB(result.winning_bid_amount)}</strong>
        </p>
        <p>Winner: ${escapeHTML(result.winner_name || "Verified winner")}</p>
      </div>
    `).join("");
  }

  // =========================================
  // BUTTONS AND PAGE INTERACTIONS
  // =========================================

  document.addEventListener("click", event => {
    const register = event.target.closest("#registerBtn");
    const login = event.target.closest("#loginBtn");
    const account = event.target.closest("#accountBtn");
    const close = event.target.closest("#closeModal");
    const logoutButton = event.target.closest("#logoutBtn");
    const details = event.target.closest(".view-competition-btn");
    const closeDetails = event.target.closest("#closeCompetitionDetails");
    const submit = event.target.closest("#modalSubmit");
const enterCompetition = event.target.closest(".enter-competition-btn");

    if (register) {
      event.preventDefault();
      openModal("register");
      return;
    }

    if (login) {
      event.preventDefault();
      openModal("login");
      return;
    }

    if (account) {
      event.preventDefault();

      db()?.auth.getUser().then(({ data }) => {
        if (data?.user) {
          updateAccountDashboard(data.user);
          $("#myAccount")?.scrollIntoView({ behavior: "smooth" });
        } else {
          openModal("login");
        }
      });

      return;
    }

    if (close) {
      closeModal();
      return;
    }

    if (logoutButton) {
      logout();
      return;
    }

    if (details) {
      showCompetitionDetails(details.dataset.id);
      return;
    }

    if (closeDetails) {
      closeCompetitionDetails();
      return;
    }
    
if (enterCompetition) {
  const content = $("#competitionDetailsContent");

  if (content) {
    content.innerHTML = `
      <h2>Choose Payment Provider</h2>
      <p>Select your preferred payment method for LUB.</p>

      <div class="lub-payment-list">

        <button class="lub-payment-option" type="button" data-provider="telebirr">
          <strong>Telebirr</strong>
          <span>COMING SOON</span>
        </button>

        <button class="lub-payment-option" type="button" data-provider="m_pesa">
          <strong>M-Pesa</strong>
          <span>COMING SOON</span>
        </button>

        <button class="lub-payment-option" type="button" data-provider="cbe_birr">
          <strong>CBE Birr</strong>
          <span>COMING SOON</span>
        </button>

        <button class="lub-payment-option" type="button" data-provider="cbe">
          <strong>Commercial Bank of Ethiopia</strong>
          <span>COMING SOON</span>
        </button>

        <button class="lub-payment-option" type="button" data-provider="awash">
          <strong>Awash Bank</strong>
          <span>COMING SOON</span>
        </button>

        <button class="lub-payment-option" type="button" data-provider="boa">
          <strong>Bank of Abyssinia (BOA)</strong>
          <span>COMING SOON</span>
        </button>

        <button class="lub-payment-option" type="button" data-provider="dashen">
          <strong>Dashen Bank</strong>
          <span>COMING SOON</span>
        </button>

      </div>

      <p class="demo-notice">
        Payment integrations are not active yet.
        No real payment can be made.
      </p>
    `;
  }

  return;
}

          <p class="demo-notice">
            DEMO ONLY — No real-money bidding or payment.
          </p>
        `;
      }
      return;
    }
    if (event.target.closest("#submitDemoBid")) {
  event.preventDefault();
  event.stopPropagation();
  event.preventDefault();
  event.stopPropagation();
      const input = $("#lubBidAmount");
      const amount = Number(input?.value);

      if (!input || !input.value.trim()) {
        alert("Please enter your bid amount.");
        return;
      }

      if (!Number.isInteger(amount) || amount < 1) {
        alert("Enter a whole-number bid of at least 1 ETB.");
        return;
      }

      alert("Demo bid accepted: " + amount + " ETB. No real payment was made.");
      return;
    }
    if (submit) {
      handleModalSubmit();
      return;
    }

    if (event.target.id === "modalBackdrop") {
      closeModal();
    }
  });

  // =========================================
  // AUTHENTICATION STATE
  // =========================================

  async function initializeAuthentication() {
    const client = db();

    if (!client) {
      console.error("LUB Supabase client was not initialized.");
      return;
    }

    const { data, error } = await client.auth.getUser();

    if (error) {
      console.error("Authentication initialization:", error);
    }

    await updateAccountDashboard(data?.user || null);

    client.auth.onAuthStateChange((event, session) => {
      updateAccountDashboard(session?.user || null);
    });
  }

  // =========================================
  // START APPLICATION
  // =========================================

  async function initializeLUB() {
    if (!db()) {
      console.error("LUB Supabase client was not initialized.");
      return;
    }

    await initializeAuthentication();

    loadActiveCompetitions("#publicActiveCompetitionList");
    loadPublicCompetitionResults();

    // Close buttons and modal defaults
    const detailsModal = $("#competitionDetailsModal");
    if (detailsModal) {
      detailsModal.style.display = "none";
    }

    const loginModal = $("#modalBackdrop");
    if (loginModal) {
      loginModal.setAttribute("aria-hidden", "true");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeLUB);
  } else {
    initializeLUB();
  }

})();
