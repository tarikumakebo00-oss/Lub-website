const $ = (s)=>document.querySelector(s);
const $$ = (s)=>document.querySelectorAll(s);
const backdrop=$("#modalBackdrop"), toast=$("#toast");
function showToast(message){toast.textContent=message;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2600)}
function openModal(mode="register", product=""){
  $("#modalTitle").textContent=mode==="login"?"Log in to LUB":mode==="product"?"Product preview":"Create your LUB account";
  $("#modalText").textContent=mode==="product"?`${product} is a sample catalogue item. Competition details and paid bidding are not active in this prototype.`:"This is a demonstration interface. Account creation and paid bidding are not connected yet.";
  $("#nameLabel").style.display=mode==="login"?"none":"block";
  $("#phoneLabel").style.display=mode==="login"?"none":"block";
$("#emailLabel").style.display="block";
$("#passwordLabel").style.display="block";
  $("#modalSubmit").textContent=mode==="product"?"Got it":"Continue";
  backdrop.classList.add("open");backdrop.setAttribute("aria-hidden","false");
}
function closeModal(){backdrop.classList.remove("open");backdrop.setAttribute("aria-hidden","true")}
$("#registerBtn").addEventListener("click",()=>openModal("register"));
$("#loginBtn").addEventListener("click",()=>openModal("login"));
$("#closeModal").addEventListener("click",closeModal);
backdrop.addEventListener("click",e=>{if(e.target===backdrop)closeModal()});
$("#modalSubmit").addEventListener("click", async () => {
  const mode = $("#modalTitle").textContent;
  const name = $("#nameInput").value.trim();
  const phone = $("#phoneInput").value.trim();
  const email = $("#emailInput").value.trim();
  const password = $("#passwordInput").value;

  if (!window.lubSupabase) {
    showToast("Supabase connection is unavailable.");
    return;
  }

  if (mode === "Create your LUB account") {") {
    if (!name || !phone || !email || password.length < 6) {
      showToast("Please complete all fields. Password must be at least 6 characters.");
      return;
    }

    const { data, error } = await window.lubSupabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          phone: phone
        }
      }
    });

    if (error) {
      showToast(error.message);
      return;
    }

    showToast("Registration submitted. Check your email to confirm your account.");
    closeModal();
  } else {
    const { error } = await window.lubSupabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      showToast(error.message);
      return;
    }

    showToast("Login successful.");
    closeModal();
  }
});
$$(".view-btn").forEach(btn=>btn.addEventListener("click",()=>openModal("product",btn.dataset.product)));
$$(".filter").forEach(btn=>btn.addEventListener("click",()=>{
  $$(".filter").forEach(b=>b.classList.remove("active"));btn.classList.add("active");
  $$(".product-card").forEach(card=>card.style.display=(btn.dataset.filter==="all"||card.dataset.category===btn.dataset.filter)?"":"none");
}));
$("#language").addEventListener("change",e=>{
  const lang=e.target.value;
  $$("[data-en]").forEach(el=>{el.textContent=el.dataset[lang]||el.dataset.en});
  showToast(lang==="am"?"የቋንቋ ማሳያ ተቀይሯል።":"Language changed.");
});
$("#menuBtn").addEventListener("click",()=>showToast("Use the page sections below to explore the prototype."));
