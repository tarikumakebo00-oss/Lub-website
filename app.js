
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
    const amount = Number(value);
    if (!Number.isFinite(amount)) return "0 ETB";

    return new Intl.NumberFormat("en-ET", {
      maximumFractionDigits: 0
    }).format(amount) + " ETB";
  }

  function normalizePhone(value) {
    let phone = String(value || "").trim().replace(/[\s()-]/g, "");

    if (phone.startsWith("09") || phone.startsWith("07")) {
      phone = "+251" + phone.substring(1);
    } else if (phone.startsWith("251")) {
      phone = "+" + phone;
    }

    return phone;
  }

  function getErrorMessage(error) {
    return error?.message || "Something went wrong. Please try again.";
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
    const client = db();

    if (!client) {
      showToast("Connection error. Please check the Supabase configuration.");
      return;
    }

    const name = $("#nameInput")?.value.trim() || "";
    const phone = normalizePhone($("#phoneInput")?.value);
    const password = $("#passwordInput")?.value || "";
    const submit = $("#modalSubmit");

    const registering = currentAuthMode === "register";

    if (registering && !name) {
      showToast("Please enter your full name.");
      return;
    }

    if (!phone) {
      showToast("Please enter your phone number.");
      return;
    }

    if (!password || password.length < 6) {
      showToast("Password must contain at least 6 characters.");
      return;
    }

    if (submit) {
      submit.disabled = true;
      submit.textContent = "Please wait...";
    }

    try {
      let result;

      if (registering) {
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

      if (registering) {
        closeModal();

        if (result.data?.session) {
          await updateAccountDashboard(result.data.user);
          showToast("Your LUB account has been created.");
        } else {
          showToast("Registration submitted. Follow the phone verification instructions if required.");
        }
      } else {
        closeModal();
        await updateAccountDashboard(result.data.user);
        showToast("Login successful.");
      }

    } catch (error) {
      console.error("LUB authentication error:", error);
      showToast(getErrorMessage(error));
    } finally {
      if (submit) {
        submit.disabled = false;
        submit.textContent = registering ? "Create Account" : "Login";
      }
    }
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
      set(".seconds", seconds);

      if (endTime <= Date.now()) {
        const label = $(".countdown-label", clock);
        if (label) label.textContent = "Competition closed";
      }
    });
  }

  function startCountdowns() {
    if (countdownInterval) clearInterval(countdownInterval);

    updateCountdowns();

    countdownInterval = setInterval(updateCountdowns, 1000);
  }

  // =========================================
  // ACTIVE COMPETITIONS
  // =========================================

  async function loadActiveCompetitions(targetSelector) {
    const container = $(targetSelector);
    if (!container) return;

    const client = db();

    if (!client) {
      container.innerHTML = "<p>Database connection is unavailable.</p>";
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
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (!data || data.length === 0) {
        container.innerHTML = "<p>No active competitions at the moment.</p>";
        return;
      }

      container.innerHTML = data.map(competition => {
        const product = competition.products || {};

        const image = product.image_url
          ? `<img src="${escapeHTML(product.image_url)}" alt="${escapeHTML(product.name || "LUB product")}" loading="lazy">`
          : `<div class="product-placeholder">LUB</div>`;

        return `
          <article class="competition-card">
            <div class="competition-image">
              ${image}
            </div>

            <div class="competition-info">
              <span class="featured-label">★ FEATURED COMPETITION</span>

              <h3>${escapeHTML(competition.title || product.name || "LUB Competition")}</h3>

              <p>${escapeHTML(product.name || "")}</p>

              <div class="competition-price">
                <span>Estimated Value</span>
                <strong>${formatETB(product.estimated_value)}</strong>
              </div>

              <div class="competition-price">
                <span>Entry Fee</span>
                <strong>${formatETB(competition.bid_price)}</strong>
              </div>

              <div class="countdown-clock"
                   data-end-time="${escapeHTML(competition.end_time || "")}">
                <div><strong class="days">00</strong><span>DAYS</span></div>
                <div><strong class="hours">00</strong><span>HOURS</span></div>
                <div><strong class="minutes">00</strong><span>MINUTES</span></div>
                <div><strong class="seconds">00</strong><span>SECONDS</span></div>
              </div>

              <button
                type="button"
                class="gold-btn view-competition-btn"
                data-id="${escapeHTML(competition.id)}">
                View Competition Details
              </button>
            </div>
          </article>
        `;
      }).join("");

      startCountdowns();

    } catch (error) {
      console.error("Competition loading error:", error);
      container.innerHTML = "<p>Unable to load competitions. Please refresh the page.</p>";
    }
  }

  // =========================================
  // COMPETITION DETAILS AND RULES
  // =========================================

  async function showCompetitionDetails(id) {
    const client = db();
    const modal = $("#competitionDetailsModal");
    const content = $("#competitionDetailsContent");

    if (!client || !modal || !content) return;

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
          products (
            name,
            description,
            image_url,
            estimated_value
          )
        `)
        .eq("id", id)
        .single();

      if (error) throw error;

      const product = data.products || {};

      const image = product.image_url
        ? `<img class="details-image" src="${escapeHTML(product.image_url)}" alt="${escapeHTML(product.name || "Product")}">`
        : "";

      content.innerHTML = `
        ${image}

        <h2>${escapeHTML(data.title || product.name || "LUB Competition")}</h2>

        <p>${escapeHTML(data.description || product.description || "")}</p>

        <div class="details-prices">
          <p>Estimated Value: <strong>${formatETB(product.estimated_value)}</strong></p>
          <p>Entry Fee: <strong>${formatETB(data.bid_price)}</strong></p>
        </div>

        <h3>Rules and Regulations</h3>

        <div class="rules-language">
          <h4>English</h4>
          <ol>
            <li>Each valid bid must be a whole number of at least 1 ETB.</li>
            <li>Every bid amount must be unique to qualify as a winning bid.</li>
            <li>If more than one participant submits the same amount, that amount is not unique.</li>
            <li>The lowest amount submitted exactly once is the winning bid.</li>
            <li>Competition results are announced after the competition closes.</li>
            <li>The winner is announced after verification.</li>
          </ol>

          <h4>አማርኛ</h4>
          <ol>
            <li>እያንዳንዱ ትክክለኛ ጨረታ ቢያንስ 1 ብር መሆን አለበት።</li>
            <li>ለማሸነፍ የጨረታ መጠኑ አንድ ጊዜ ብቻ መቀረብ አለበት።</li>
            <li>ተመሳሳይ መጠን ከአንድ በላይ ከቀረበ ልዩ አይሆንም።</li>
            <li>አነስተኛው አንድ ጊዜ ብቻ የቀረበ ጨረታ አሸናፊ ይሆናል።</li>
            <li>ውጤቱ ውድድሩ ከተዘጋ በኋላ ይገለጻል።</li>
            <li>አሸናፊው ከማረጋገጫ በኋላ ይገለጻል።</li>
          </ol>
        </div>
        <section class="lub-payment-section">
          <h3>Choose Your Payment Method</h3>
          <p>Select your preferred payment provider.</p>

          <div class="lub-payment-list">
            <button type="button" class="lub-payment-option" data-provider="telebirr">
              <strong>Telebirr</strong>
              <span>Coming Soon</span>
            </button>

            <button type="button" class="lub-payment-option" data-provider="m_pesa">
              <strong>M-Pesa</strong>
              <span>Coming Soon</span>
            </button>

            <button type="button" class="lub-payment-option" data-provider="cbe_birr">
              <strong>CBE Birr</strong>
              <span>Coming Soon</span>
            </button>

            <button type="button" class="lub-payment-option" data-provider="cbe">
              <strong>Commercial Bank of Ethiopia</strong>
              <span>Coming Soon</span>
            </button>

            <button type="button" class="lub-payment-option" data-provider="awash">
              <strong>Awash Bank</strong>
              <span>Coming Soon</span>
            </button>

            <button type="button" class="lub-payment-option" data-provider="boa">
              <strong>Bank of Abyssinia (BOA)</strong>
              <span>Coming Soon</span>
            </button>

            <button type="button" class="lub-payment-option" data-provider="dashen">
              <strong>Dashen Bank</strong>
              <span>Coming Soon</span>
            </button>
          </div>
        </section>


        <p class="demo-notice">
          Prototype notice: Real-money bidding and payment processing are not enabled.
        </p>

        <button
          type="button"
          class="gold-btn enter-competition-btn"
          data-id="${escapeHTML(data.id)}">
          Continue to Account
        </button>
      `;

    } catch (error) {
      console.error("Competition details error:", error);
      content.innerHTML = "<p>Unable to load competition details.</p>";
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
        container.innerHTML = "<p>No completed results yet.</p>";
        return;
      }

      container.innerHTML = data.map(result => `
        <div class="result-item">
          <h3>${escapeHTML(result.competition_title || "LUB Competition")}</h3>
          <p>Winning Bid: <strong>${formatETB(result.winning_bid_amount)}</strong></p>
          <p>Announced: ${
            result.announced_at
              ? escapeHTML(new Date(result.announced_at).toLocaleDateString())
              : "Not available"
          }</p>
        </div>
      `).join("");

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

  function handleLanguageChange() {
    const language = $("#language")?.value;

    if (language === "am") {
      showToast("Amharic page translation is being prepared. Competition rules are available in both languages.");
    }
  }

  // =========================================
  // EVENT LISTENERS
  // =========================================

  function initializeEventListeners() {

    // Authentication form: submit only once.
    $("#authForm")?.addEventListener("submit", async event => {
      event.preventDefault();
      await handleModalSubmit();
    });

    document.addEventListener("click", event => {
      if (!(event.target instanceof Element)) return;

      const target = event.target;

      if (target.closest("#registerBtn")) {
        openModal("register");
        return;
      }

      if (target.closest("#loginBtn")) {
        openModal("login");
        return;
      }

      if (target.closest("#accountBtn")) {
        db()?.auth.getUser().then(({ data }) => {
          if (data?.user) {
            updateAccountDashboard(data.user);
          } else {
            openModal("login");
          }
        });
        return;
      }

      if (target.closest("#closeModal")) {
        closeModal();
        return;
      }

      if (target.id === "modalBackdrop") {
        closeModal();
        return;
      }

      if (target.closest("#logoutBtn")) {
        logout();
        return;
      }

      const viewButton = target.closest(".view-competition-btn");

      if (viewButton) {
        showCompetitionDetails(viewButton.dataset.id);
        return;
      }

      if (target.closest("#closeCompetitionDetails")) {
        closeCompetitionDetails();
        return;
      }

      if (target.id === "competitionDetailsModal") {
        closeCompetitionDetails();
        return;
      }

      const enterButton = target.closest(".enter-competition-btn");

      if (enterButton) {
        closeCompetitionDetails();

        db()?.auth.getUser().then(({ data }) => {
          if (data?.user) {
            updateAccountDashboard(data.user);
          } else {
            openModal("login");
          }
        });
        return;
      }

      const productButton = target.closest(".view-btn");

      if (productButton) {
        handleProductButton(productButton);
        return;
      }

      const providerButton = target.closest("[data-provider]");

      if (providerButton) {
        handlePaymentProvider(providerButton);
        return;
      }

      const filterButton = target.closest(".filter");

      if (filterButton) {
        filterProducts(filterButton);
        return;
      }

      if (target.closest("#menuBtn")) {
        toggleMobileMenu();
        return;
      }

      if (target.closest("#mainNavigation a")) {
        $("#mainNavigation")?.classList.remove("open");
        $("#menuBtn")?.setAttribute("aria-expanded", "false");
        if ($("#menuBtn")) $("#menuBtn").textContent = "☰";
      }
    });

    $("#language")?.addEventListener("change", handleLanguageChange);
  }

  // =========================================
  // SUPABASE AUTHENTICATION
  // =========================================

  async function initializeAuthentication() {
    const client = db();

    if (!client) {
      console.error("Supabase client is missing.");
      showToast("Database connection is not configured.");
      return;
    }

    try {
      const { data, error } = await client.auth.getUser();

      if (error && error.name !== "AuthSessionMissingError") {
        console.warn("Authentication check:", error.message);
      }

      await updateAccountDashboard(data?.user || null);

      client.auth.onAuthStateChange((_event, session) => {
        void updateAccountDashboard(session?.user || null);
      });

    } catch (error) {
      console.error("Authentication initialization error:", error);
      await updateAccountDashboard(null);
    }
  }

  // =========================================
  // START LUB
  // =========================================

  async function initializeLUB() {
    initializeEventListeners();

    await initializeAuthentication();

    await loadActiveCompetitions("#publicActiveCompetitionList");

    await loadPublicCompetitionResults();

    startCountdowns();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeLUB);
  } else {
    initializeLUB();
  }

})();
