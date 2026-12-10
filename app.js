const $ = (s)=>document.querySelector(s);
const $$ = (s)=>document.querySelectorAll(s);
const backdrop=$("#modalBackdrop"), toast=$("#toast");
function showToast(message){toast.textContent=message;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),2600)}
function openModal(mode="register", product=""){
  $("#modalTitle").textContent=mode==="login"?"Log in to LUB":mode==="product"?"Product preview":"Create your LUB account";
  $("#modalText").textContent=mode==="product"?`${product} is a sample catalogue item. Competition details and paid bidding are not active in this prototype.`:"This is a demonstration interface. Account creation and paid bidding are not connected yet.";
  $("#nameLabel").style.display=mode==="login"?"none":"block";
  $("#phoneLabel").style.display="block";
  $("#modalSubmit").textContent=mode==="product"?"Got it":"Continue demo";
  backdrop.classList.add("open");backdrop.setAttribute("aria-hidden","false");
}
function closeModal(){backdrop.classList.remove("open");backdrop.setAttribute("aria-hidden","true")}
$("#registerBtn").addEventListener("click",()=>openModal("register"));
$("#loginBtn").addEventListener("click",()=>openModal("login"));
$("#closeModal").addEventListener("click",closeModal);
backdrop.addEventListener("click",e=>{if(e.target===backdrop)closeModal()});
$("#modalSubmit").addEventListener("click",()=>{closeModal();showToast("Demo only — account services are not connected yet.")});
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
