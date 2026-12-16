
/* ==========================================
   LUB ETHIOPIA - MAIN APPLICATION
========================================== */

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const backdrop = $("#modalBackdrop");
const toast = $("#toast");

/* ==========================================
   GENERAL HELPERS
========================================== */

function showToast(message) {
  if (!toast) {
    alert(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => toast.classList.remove("show"), 3000);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function normalizePhone(value) {
  let phone = value.replace(/[\s()-]/g, "");

  if (/^0[79]\d{8}$/.test(phone)) {
    phone = "+251" + phone.substring(1);
  }

  if (/^251[79]\d{8}$/.test(phone)) {
    phone = "+" + phone;
  }

  return phone;
}

function formatETB(value) {
  if (value === null || value === undefined || value === "") {
    return "Not available";
  }

  const amount = Number(value);

  return Number.isFinite(amount)
    ? amount.toLocaleString("en-US") + " ETB"
    : "Not available";
}

/* ==========================================
   MODAL
========================================== */

function openModal(mode = "register", product = "") {
  if (!backdrop) return;

  const isLogin = mode === "login";
  const isProduct = mode === "product";

  $("#modalTitle").textContent = isLogin
    ? "Log in to LUB"
    : isProduct
      ? "Product preview"
      : "Create your LUB account";

  $("#modalText").textContent = isProduct
    ? `${product} is a sample catalogue item. Paid bidding is not active yet.`
    : "Use your phone number and password to access LUB.";

  $("#nameLabel").style.display =
    isLogin || isProduct ? "none" : "block";

  $("#phoneLabel").style.display = isProduct ? "none" : "block";
  $("#passwordLabel").style.display = isProduct ? "none" : "block";

  const emailLabel = $("#emailLabel");
  if (emailLabel) emailLabel.style.display = "none";

  $("#modalSubmit").textContent = isProduct
    ? "Got it"
    : isLogin
      ? "Log in"
      : "Create account";

  backdrop.dataset.mode = mode;
  backdrop.classList.add("open");
  backdrop.setAttribute("aria-hidden", "false");
}

function closeModal() {
  if (!backdrop) return;

  backdrop.classList.remove("open");
  backdrop.setAttribute("aria-hidden", "true");
}

/* ==========================================
   HEADER BUTTONS
========================================== */

$("#registerBtn")?.addEventListener("click", () => {
  openModal("register");
});

$("#loginBtn")?.addEventListener("click", () => {
  openModal("login");
});

$("#accountBtn")?.addEventListener("click", () => {
  $("#myAccount")?.scrollIntoView({ behavior: "smooth" });
});

$("#closeModal")?.addEventListener("click", closeModal);

backdrop?.addEventListener("click", (event) => {
  if (event.target === backdrop) closeModal();
});

/* ==========================================
   SUPABASE LOGIN AND REGISTRATION
========================================== */

$("#modalSubmit")?.addEventListener("click", async () => {
  const mode = backdrop?.dataset.mode;

  if (mode === "product") {
    closeModal();
    return;
  }

  if (!window.lubSupabase) {
    showToast("Supabase connection is unavailable.");
    return;
  }

  const name = $("#nameInput")?.value.trim() || "";
  const phone = normalizePhone($("#phoneInput")?.value.trim() || "");
  const password = $("#passwordInput")?.value || "";

  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    showToast("Enter a valid phone number, e.g. +251911234567.");
    return;
  }

  if (password.length < 6) {
    showToast("Password must contain at least 6 characters.");
    return;
  }

  if (mode === "register" && !name) {
    showToast("Please enter your full name.");
    return;
  }

  const button = $("#modalSubmit");
  if (!button) return;

  button.disabled = true;

  try {
    if (mode === "register") {
      const { data, error } =
        await window.lubSupabase.auth.signUp({
          phone,
          password,
          options: {
            data: { full_name: name }
          }
        });

      if (error) throw error;

      if (!data.session) {
        showToast(
          "Account created. Phone confirmation may be required."
        );
        return;
      }

      showToast("LUB account created successfully!");
      closeModal();
      await updateAccountDashboard();

    } else if (mode === "login") {
      const { data, error } =
        await window.lubSupabase.auth.signInWithPassword({
          phone,
          password
        });

      if (error) throw error;

      if (!data.session) {
        showToast("Login was not completed. Please try again.");
        return;
      }

      showToast("Login successful!");
      closeModal();
      await updateAccountDashboard();
    }

  } catch (error) {
    console.error("Authentication error:", error);
    showToast(error.message || "Something went wrong.");

  } finally {
    button.disabled = false;
  }
});

/* ==========================================
   PRODUCT PREVIEW
========================================== */

$$(".view-btn").forEach((button) => {
  button.addEventListener("click", () => {
    openModal("product", button.dataset.product || "LUB Product");
  });
});

/* ==========================================
   PRODUCT FILTERS
========================================== */

$$(".filter").forEach((button) => {
  button.addEventListener("click", () => {
    $$(".filter").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");

    $$(".product-card").forEach((card) => {
      card.style.display =
        button.dataset.filter === "all" ||
        card.dataset.category === button.dataset.filter
          ? ""
          : "none";
    });
  });
});

/* ==========================================
   LANGUAGE SELECTOR
========================================== */

$("#language")?.addEventListener("change", (event) => {
  const lang = event.target.value;

  $$("[data-en]").forEach((element) => {
    element.textContent =
      element.dataset[lang] || element.dataset.en;
  });

  showToast(
    lang === "am"
      ? "የቋንቋ ማሳያ ተቀይሯል።"
      : "Language changed."
  );
});

/* ==========================================
   MOBILE MENU
========================================== */

$("#menuBtn")?.addEventListener("click", () => {
  showToast("Use the page sections below to explore LUB.");
});

/* ==========================================
   ACCOUNT DASHBOARD
========================================== */

async function updateAccountDashboard() {
  if (!window.lubSupabase) {
    console.error("Supabase is not connected.");
    return;
  }

  const accountSection = $("#myAccount");
  const accountBtn = $("#accountBtn");
  const loginBtn = $("#loginBtn");
  const registerBtn = $("#registerBtn");

  if (!accountSection) return;

  try {
    const { data, error } =
      await window.lubSupabase.auth.getSession();

    if (error) throw error;

    const session = data.session;

    if (session) {
      const user = session.user;

      if ($("#publicHeader")) $("#publicHeader").hidden = true;
      if ($("#publicFooter")) $("#publicFooter").hidden = true;
      if ($("#publicHome")) $("#publicHome").hidden = true;

      accountSection.hidden = false;

      if ($("#accountName")) {
        $("#accountName").textContent =
          user.user_metadata?.full_name || "Not provided";
      }

      if ($("#accountPhone")) {
        $("#accountPhone").textContent =
          user.phone || "Not provided";
      }

      if ($("#accountStatus")) {
        $("#accountStatus").textContent = "Registered";
      }

      if (accountBtn) accountBtn.style.display = "inline-flex";
      if (loginBtn) loginBtn.style.display = "none";
      if (registerBtn) registerBtn.style.display = "none";

    } else {
      if ($("#publicHeader")) $("#publicHeader").hidden = false;
      if ($("#publicFooter")) $("#publicFooter").hidden = false;
      if ($("#publicHome")) $("#publicHome").hidden = false;

      accountSection.hidden = true;

      if (accountBtn) accountBtn.style.display = "none";
      if (loginBtn) loginBtn.style.display = "inline-flex";
      if (registerBtn) registerBtn.style.display = "inline-flex";
    }

  } catch (error) {
    console.error("Dashboard error:", error);
  }
}

/* ==========================================
   LOGOUT
========================================== */

$("#logoutBtn")?.addEventListener("click", async () => {
  if (!window.lubSupabase) return;

  const { error } = await window.lubSupabase.auth.signOut();

  if (error) {
    showToast(error.message);
    return;
  }

  showToast("You have logged out.");
  await updateAccountDashboard();
});

/* ==========================================
   AUTHENTICATION STATE
========================================== */

if (window.lubSupabase) {
  updateAccountDashboard();

  window.lubSupabase.auth.onAuthStateChange(() => {
    updateAccountDashboard();
  });
}

/* ==========================================
   ACTIVE COMPETITIONS
========================================== */

async function loadActiveCompetitions(
  target = "#activeCompetitionList"
) {
  const container = document.querySelector(target);

  if (!container) return;

  if (!window.lubSupabase) {
    container.innerHTML = "<p>Supabase connection unavailable.</p>";
    return;
  }

  container.innerHTML = "<p>Loading competitions...</p>";

  const { data, error } = await window.lubSupabase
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
    .eq("status", "active");

  if (error) {
    console.error("Competition loading error:", error);
    container.innerHTML = `<p>Error: ${escapeHTML(error.message)}</p>`;
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = "<p>No active competitions right now.</p>";
    return;
  }

  container.innerHTML = data.map((competition) => {
    const product = competition.products || {};

    return `
      <div class="competition-item">

        <div class="featured-label">
          ★ FEATURED COMPETITION
        </div>

        <h4>${escapeHTML(competition.title || "LUB Competition")}</h4>

        ${
          product.image_url
            ? `<img
                src="${escapeHTML(product.image_url)}"
                alt="${escapeHTML(product.name || "LUB Product")}"
                class="competition-image"
              >`
            : ""
        }

        <p>${escapeHTML(product.name || "Product information unavailable")}</p>

        <p>Estimated value: ${formatETB(product.estimated_value)}</p>

        <div class="entry-fee">
          <span>ENTRY FEE</span>
          <strong>${escapeHTML(competition.bid_price)} ETB</strong>
          <small>Per bid</small>
        </div>

        <div class="countdown" data-end="${escapeHTML(competition.end_time)}">
          <div class="countdown-label">TIME REMAINING</div>

          <div class="countdown-clock">
            <div><strong class="days">00</strong><span>DAYS</span></div>
            <div><strong class="hours">00</strong><span>HOURS</span></div>
            <div><strong class="minutes">00</strong><span>MINUTES</span></div>
            <div><strong class="seconds">00</strong><span>SECONDS</span></div>
          </div>
        </div>

        <p>Closes: ${
          competition.end_time
            ? new Date(competition.end_time).toLocaleString()
            : "Not announced"
        }</p>

        <button
          class="view-competition-btn"
          data-competition="${escapeHTML(competition.id)}"
          data-start="${escapeHTML(competition.start_time || "")}"
          data-status="${escapeHTML(competition.status)}"
        >
          View Competition Details
        </button>

      </div>
    `;
  }).join("");

  updateCompetitionCountdowns();
}

/* ==========================================
   COMPETITION DETAILS
========================================== */

document.addEventListener("click", (event) => {
  const button = event.target.closest(".view-competition-btn");

  if (button) {
    const card = button.closest(".competition-item");
    const modal = $("#competitionDetailsModal");
    const content = $("#competitionDetailsContent");

    if (!modal || !content || !card) return;

    const paragraphs = card.querySelectorAll("p");
    const image = card.querySelector("img");
    const start = button.dataset.start;

    content.innerHTML = `
      <h2>Competition Details</h2>

      ${
        image
          ? `<img
              src="${escapeHTML(image.src)}"
              alt="Competition product"
              style="width:100%;max-height:220px;object-fit:contain;"
            >`
          : ""
      }

      ${card.querySelector("h4")?.outerHTML || ""}

      ${paragraphs[0]?.outerHTML || ""}
      ${paragraphs[1]?.outerHTML || ""}
      ${paragraphs[2]?.outerHTML || ""}

      <p><strong>Competition ID:</strong>
        ${escapeHTML(button.dataset.competition)}
      </p>

      <p><strong>Start Time:</strong>
        ${start ? new Date(start).toLocaleString() : "Not announced"}
      </p>

      <p><strong>የመጀመሪያ ጊዜ:</strong>
        ${start ? new Date(start).toLocaleString() : "ገና አልተገለጸም"}
      </p>

      <p><strong>Status:</strong>
        ${escapeHTML(button.dataset.status)}
      </p>

      <p><strong>ሁኔታ:</strong>
        ${button.dataset.status === "active" ? "ንቁ" : "ያልነቃ"}
      </p>

      <h3>Competition Rules / የውድድር ሕጎች</h3>

      <ul>
        <li>Lowest unique bid wins. / ዝቅተኛው ልዩ ጨረታ ያሸንፋል።</li>
        <li>Duplicate bids do not qualify. / ተመሳሳይ ጨረታዎች አያሸንፉም።</li>
        <li>Results are announced after closing. / ውጤቱ ከውድድሩ መዝጊያ በኋላ ይገለጻል።</li>
        <li>Winner identity is revealed after verification. / አሸናፊው ከማረጋገጫ በኋላ ይፋ ይሆናል።</li>
      </ul>

      <h3>Terms & Conditions / ውሎችና መመሪያዎች</h3>

      <ul>
        <li>Participants must provide accurate account information.</li>
        <li>All bids must follow the published competition rules.</li>
        <li>Only a verified eligible participant can be confirmed as the winner.</li>
        <li>Competition results are subject to verification.</li>
        <li>This website is currently a demo environment. No real-money bidding or payments are authorized.</li>
      </ul>
    `;

    modal.style.display = "block";
    return;
  }

  if (
    event.target.id === "closeCompetitionDetails" ||
    event.target.id === "competitionDetailsModal"
  ) {
    const modal = $("#competitionDetailsModal");
    if (modal) modal.style.display = "none";
  }
});

/* ==========================================
   COUNTDOWN TIMER
========================================== */

function updateCompetitionCountdowns() {
  document.querySelectorAll(".countdown").forEach((timer) => {
    const endTime = new Date(timer.dataset.end).getTime();
    const remaining = endTime - Date.now();

    if (!Number.isFinite(endTime)) return;

    if (remaining <= 0) {
      timer.innerHTML =
        "<div class='countdown-label'>COMPETITION CLOSED</div>";
      return;
    }

    const days = Math.floor(remaining / 86400000);
    const hours = Math.floor((remaining % 86400000) / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);

    const values = {
      days,
      hours,
      minutes,
      seconds
    };

    Object.entries(values).forEach(([key, value]) => {
      const element = timer.querySelector("." + key);

      if (element) {
        element.textContent = String(value).padStart(2, "0");
      }
    });
  });
}

setInterval(updateCompetitionCountdowns, 1000);

/* ==========================================
   PUBLIC COMPETITION RESULTS
========================================== */

async function loadPublicCompetitionResults() {
  const resultsContainer = $("#winners .result-panel");

  if (!resultsContainer || !window.lubSupabase) return;

  resultsContainer.innerHTML = "<p>Loading competition results...</p>";

  try {
    const { data, error } = await window.lubSupabase
      .rpc("lub_public_competition_results");

    if (error) throw error;

    if (!data || data.length === 0) {
      resultsContainer.innerHTML = `
        <div class="result-lock">⌑</div>
        <b>No completed results yet</b>
        <span>
          Verified competition results will appear here after competitions close.
        </span>
      `;
      return;
    }

    resultsContainer.innerHTML = data.map((result) => `
      <div class="result-item">

        <div class="winner-badge">🏆 VERIFIED WINNER</div>

        <h3>${escapeHTML(result.competition_title)}</h3>

        ${
          result.product_image_url
            ? `<img
                src="${escapeHTML(result.product_image_url)}"
                alt="Competition product"
              >`
            : ""
        }

        <p>
          <strong>Product:</strong>
          ${escapeHTML(result.product_name || "LUB Product")}
        </p>

        <div class="winning-amount">
          <span>WINNING BID</span>
          <strong>${formatETB(result.winning_bid_amount)}</strong>
        </div>

        <p>
          <strong>Winner:</strong>
          <span class="winner-name">
            ${escapeHTML(result.winner_display_name || "Verified identity pending")}
          </span>
        </p>

        <p>
          <strong>Announced:</strong>
          ${
            result.announced_at
              ? new Date(result.announced_at).toLocaleDateString()
              : "Not available"
          }
        </p>

      </div>
    `).join("");

  } catch (error) {
    console.error("Results loading error:", error);

    resultsContainer.innerHTML =
      "<p>Unable to load competition results. Please try again later.</p>";
  }
}

/* ==========================================
   START APPLICATION
========================================== */

if (window.lubSupabase) {
  loadActiveCompetitions("#publicActiveCompetitionList");
  loadPublicCompetitionResults();
} else {
  console.error("LUB Supabase client was not initialized.");
}
