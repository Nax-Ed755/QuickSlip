const formatNaira = (amount) =>
  "₦" + Math.round(amount).toLocaleString("en-NG");

// --- 1. LIGHT / DARK THEME TOGGLE ---
const themeBtn = document.getElementById("theme-toggle");
if (localStorage.getItem("quickSlipTheme") === "dark") {
  document.body.classList.add("dark-mode");
  themeBtn.textContent = "☀️";
}

themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("dark-mode");
  const isDark = document.body.classList.contains("dark-mode");
  themeBtn.textContent = isDark ? "☀️" : "🌙";
  localStorage.setItem("quickSlipTheme", isDark ? "dark" : "light");
});

// --- 2. TAB SWITCHING ---
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

// --- 3. SINGLE ITEM PREVIEW & MULTI-ITEM CART ---
let cart = JSON.parse(localStorage.getItem("quickSlipCart")) || [];

function previewSingleItem() {
  const cost = parseFloat(document.getElementById("cost-price").value) || 0;
  const extra = parseFloat(document.getElementById("extra-cost").value) || 0;
  const margin = parseFloat(document.getElementById("profit-percent").value) || 0;
  const qty = Math.max(1, parseInt(document.getElementById("item-qty").value) || 1);

  const unitBase = cost + extra;
  const unitProfit = unitBase * (margin / 100);
  const unitSell = unitBase + unitProfit;

  document.getElementById("single-item-price").textContent = formatNaira(unitSell * qty);
  document.getElementById("single-item-profit").textContent = formatNaira(unitProfit * qty);

  return { cost, extra, margin, qty, unitSell, unitProfit };
}

["cost-price", "extra-cost", "profit-percent", "item-qty"].forEach((id) => {
  document.getElementById(id).addEventListener("input", previewSingleItem);
});

document.getElementById("add-to-cart-btn").addEventListener("click", () => {
  const name = document.getElementById("item-name").value.trim() || `Item #${cart.length + 1}`;
  const { cost, extra, margin, qty, unitSell, unitProfit } = previewSingleItem();

  if (unitSell <= 0) {
    showStatus("Enter a cost price before adding an item!");
    return;
  }

  cart.push({
    name,
    qty,
    cost,
    extra,
    margin,
    unitSell,
    totalSell: unitSell * qty,
    totalProfit: unitProfit * qty
  });

  document.getElementById("item-name").value = "";
  document.getElementById("item-qty").value = "1";
  document.getElementById("cost-price").value = "";
  document.getElementById("extra-cost").value = "";
  previewSingleItem();
  saveAndRenderCart();
});

function saveAndRenderCart() {
  localStorage.setItem("quickSlipCart", JSON.stringify(cart));
  const list = document.getElementById("cart-list");
  document.getElementById("cart-count").textContent = cart.length;

  if (!cart.length) {
    list.innerHTML = "<li class='hint'>Your slip is empty. Add 1 or more products above!</li>";
  } else {
    list.innerHTML = "";
    cart.forEach((item, index) => {
      const li = document.createElement("li");
      li.className = "history-item";
      li.innerHTML = `
        <div class="history-info">
          <strong>${item.qty}× ${item.name}</strong>
          <span>Total: ${formatNaira(item.totalSell)} • Profit: ${formatNaira(item.totalProfit)}</span>
        </div>
        <div class="history-actions">
          <button onclick="removeCartItem(${index})">×</button>
        </div>
      `;
      list.appendChild(li);
    });
  }
  calculateSlipTotals();
}

window.removeCartItem = (index) => {
  cart.splice(index, 1);
  saveAndRenderCart();
};

document.getElementById("clear-cart-btn").addEventListener("click", () => {
  cart = [];
  saveAndRenderCart();
});

// --- 4. CALCULATE SLIP GRAND TOTALS ---
function calculateSlipTotals() {
  const delivery = parseFloat(document.getElementById("delivery-fee").value) || 0;
  const includeLevy = document.getElementById("add-stamp-duty").checked;

  let activeItems = cart;
  if (cart.length === 0) {
    const typedName = document.getElementById("item-name").value.trim() || "Order Item";
    const { qty, unitSell, unitProfit } = previewSingleItem();
    if (unitSell > 0) {
      activeItems = [{ name: typedName, qty, unitSell, totalSell: unitSell * qty, totalProfit: unitProfit * qty }];
    }
  }

  const itemsSubtotal = activeItems.reduce((sum, item) => sum + item.totalSell, 0);
  const totalProfit = activeItems.reduce((sum, item) => sum + item.totalProfit, 0);

  const preLevyTotal = itemsSubtotal + delivery;
  const levy = includeLevy && preLevyTotal >= 10000 ? 50 : 0;
  const customerTotal = preLevyTotal + levy;

  document.getElementById("cart-subtotal").textContent = formatNaira(itemsSubtotal);
  document.getElementById("net-profit").textContent = formatNaira(totalProfit);
  document.getElementById("customer-total").textContent = formatNaira(customerTotal);

  return { activeItems, itemsSubtotal, totalProfit, delivery, levy, customerTotal };
}

["delivery-fee", "add-stamp-duty"].forEach((id) => {
  document.getElementById(id).addEventListener("input", calculateSlipTotals);
});

// --- 5. COPY MULTI-ITEM WHATSAPP QUOTE ---
document.getElementById("copy-btn").addEventListener("click", () => {
  const { activeItems, delivery, levy, customerTotal } = calculateSlipTotals();
  if (!activeItems.length) {
    showStatus("Add at least one item first!");
    return;
  }

  const bank = JSON.parse(localStorage.getItem("quickSlipBank")) || {};
  const storeTitle = bank.businessName ? `*${bank.businessName.toUpperCase()}*` : "*ORDER INVOICE*";

  const itemLines = activeItems
    .map((item) => `• ${item.qty}× ${item.name} — ${formatNaira(item.totalSell)}`)
    .join("\n");

  let bankSection = "";
  if (bank.bankName && bank.accountNumber) {
    bankSection =
      `\n*PAYMENT DETAILS* 🏦\n` +
      `• Bank: ${bank.bankName}\n` +
      `• Account No: ${bank.accountNumber}\n` +
      `• Name: ${bank.accountName || ""}\n`;
  }

  const quoteText =
    `${storeTitle} 🧾\n` +
    `${itemLines}\n` +
    `• Delivery: ${formatNaira(delivery)}\n` +
    (levy > 0 ? `• Bank Levy: ${formatNaira(levy)}\n` : "") +
    `\n*TOTAL TO PAY: ${formatNaira(customerTotal)}*\n` +
    bankSection +
    `\nKindly send payment receipt once done!`;

  navigator.clipboard.writeText(quoteText).then(() => {
    showStatus("Multi-item WhatsApp quote copied! ✅");
  });
});
// --- 6. OFFICIAL RECEIPT GENERATOR (WITH LOGO, THEMES, PAID STAMP & LEDGER LOG) ---
let slipStatus = "DUE";

document.querySelectorAll(".status-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".status-pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    slipStatus = pill.dataset.status;
  });
});

const RECEIPT_THEMES = {
  emerald:  { bg1: "#064e3b", bg2: "#022c22", head1: "#047857", head2: "#064e3b", accent: "#047857", notch: "#043927" },
  navy:     { bg1: "#1e3a8a", bg2: "#0f172a", head1: "#1d4ed8", head2: "#1e3a8a", accent: "#1d4ed8", notch: "#172554" },
  noir:     { bg1: "#18181b", bg2: "#09090b", head1: "#27272a", head2: "#18181b", accent: "#b45309", notch: "#121215" },
  burgundy: { bg1: "#881337", bg2: "#4c0519", head1: "#be123c", head2: "#881337", accent: "#be123c", notch: "#6b0f2b" }
};

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

document.getElementById("share-receipt-btn").addEventListener("click", async () => {
  const { activeItems, itemsSubtotal, totalProfit, delivery, levy, customerTotal } = calculateSlipTotals();
  if (!activeItems.length) {
    showStatus("Add at least one item to generate a receipt!");
    return;
  }

  const isPaid = slipStatus === "PAID";
  const bank = JSON.parse(localStorage.getItem("quickSlipBank")) || {};
  const theme = RECEIPT_THEMES[bank.receiptTheme || "emerald"] || RECEIPT_THEMES.emerald;
  const businessName = bank.businessName || bank.accountName || "QUICKSLIP STORE";
  const slipRef = "QS-" + Math.floor(100000 + Math.random() * 900000);
  const dateStr = new Date().toLocaleDateString("en-NG", {
    day: "numeric", month: "short", year: "numeric"
  });

  if (isPaid) {
    logSaleToLedger(slipRef, activeItems, itemsSubtotal, totalProfit);
  }

  const logoImg = await loadImage(bank.logoData);
  const showBankBox = !isPaid && bank.bankName && bank.accountNumber;
  const headerH = logoImg ? 195 : 145;
  const itemRowHeight = 44;
  const itemsBlockHeight = activeItems.length * itemRowHeight;
  const bankBlockHeight = showBankBox ? 165 : 20;
  const canvasWidth = 680;
  const canvasHeight = 375 + headerH + itemsBlockHeight + bankBlockHeight;

  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext("2d");

  const bgGrad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  bgGrad.addColorStop(0, theme.bg1);
  bgGrad.addColorStop(1, theme.bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, canvasWidth - 36, canvasHeight - 36);

  const cardX = 40;
  const cardY = 40;
  const cardW = canvasWidth - 80;
  const cardH = canvasHeight - 80;

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 24);
  ctx.fill();

  const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  headerGrad.addColorStop(0, theme.head1);
  headerGrad.addColorStop(1, theme.head2);
  ctx.fillStyle = headerGrad;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, headerH, [24, 24, 0, 0]);
  ctx.fill();

  let headerCursor = cardY + 20;

  if (logoImg) {
    const r = 28;
    const cx = canvasWidth / 2;
    const cy = headerCursor + r;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    headerCursor += 66;
  }

  ctx.fillStyle = isPaid ? "#34d399" : "#fbbf24";
  ctx.beginPath();
  ctx.roundRect(canvasWidth / 2 - 95, headerCursor, 190, 26, 13);
  ctx.fill();

  ctx.fillStyle = "#064e3b";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(isPaid ? "✓ PAID IN FULL" : "⏳ PAYMENT DUE", canvasWidth / 2, headerCursor + 17);

  headerCursor += 56;
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(businessName.toUpperCase().slice(0, 26), canvasWidth / 2, headerCursor);

  headerCursor += 28;
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = "15px sans-serif";
  ctx.fillText(dateStr + "   •   Ref: " + slipRef, canvasWidth / 2, headerCursor);

  let y = cardY + headerH + 45;
  ctx.fillStyle = "#64748b";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText(isPaid ? "TOTAL AMOUNT PAID" : "TOTAL AMOUNT PAYABLE", canvasWidth / 2, y);

  y += 52;
  ctx.fillStyle = theme.accent;
  ctx.font = "bold 50px sans-serif";
  ctx.fillText(formatNaira(customerTotal), canvasWidth / 2, y);

  y += 32;
  ctx.fillStyle = theme.notch;
  ctx.beginPath();
  ctx.arc(cardX, y, 16, 0, Math.PI * 2);
  ctx.arc(cardX + cardW, y, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(cardX + 26, y);
  ctx.lineTo(cardX + cardW - 26, y);
  ctx.stroke();
  ctx.setLineDash([]);

  y += 38;
  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText("ITEM DESCRIPTION", cardX + 32, y);
  ctx.textAlign = "right";
  ctx.fillText("AMOUNT", cardX + cardW - 32, y);

  y += 32;
  activeItems.forEach((item) => {
    ctx.textAlign = "left";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 18px sans-serif";
    const label = (item.qty + "× " + item.name).slice(0, 30);
    ctx.fillText(label, cardX + 32, y);

    ctx.textAlign = "right";
    ctx.fillStyle = theme.accent;
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(formatNaira(item.totalSell), cardX + cardW - 32, y);
    y += itemRowHeight;
  });

  ctx.strokeStyle = "#f1f5f9";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 32, y - 16);
  ctx.lineTo(cardX + cardW - 32, y - 16);
  ctx.stroke();

  y += 14;
  const drawFeeRow = (label, val) => {
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = "17px sans-serif";
    ctx.fillText(label, cardX + 32, y);

    ctx.textAlign = "right";
    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 17px sans-serif";
    ctx.fillText(val, cardX + cardW - 32, y);
    y += 34;
  };

  drawFeeRow("Delivery / Rider Fee", formatNaira(delivery));
  if (levy > 0) drawFeeRow("Electronic Transfer Levy", formatNaira(levy));

  if (showBankBox) {
    y += 10;
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cardX + 28, y, cardW - 56, 130, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = theme.accent;
    ctx.font = "bold 13px sans-serif";
    ctx.fillText("TRANSFER PAYMENT TO:", cardX + 48, y + 30);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(bank.accountNumber + "  •  " + bank.bankName.toUpperCase(), cardX + 48, y + 66);

    ctx.fillStyle = "#475569";
    ctx.font = "17px sans-serif";
    ctx.fillText(bank.accountName || businessName, cardX + 48, y + 98);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("⚡ Generated with QuickSlip NG", canvasWidth / 2, cardY + cardH - 22);

  canvas.toBlob(async (blob) => {
    const fileName = "QuickSlip-" + slipRef + ".png";
    const file = new File([blob], fileName, { type: "image/png" });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: businessName + " Receipt",
          text: isPaid ? "Payment received! Here is your official receipt." : "Here is your order slip."
        });
        showStatus(isPaid ? "Paid receipt shared & logged to Daily Ledger! ✅" : "Order slip shared! 📲");
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }

    const link = document.createElement("a");
    link.download = fileName;
    link.href = URL.createObjectURL(blob);
    link.click();
    showStatus(isPaid ? "Paid receipt saved & logged to Daily Ledger! ✅" : "Official receipt image downloaded! ✨");
  }, "image/png");
});
// --- 7. DAILY SALES & PROFIT LEDGER ---
let salesLedger = JSON.parse(localStorage.getItem("quickSlipLedger")) || [];

function logSaleToLedger(ref, items, revenue, profit) {
  const todayKey = new Date().toISOString().slice(0, 10);
  const summary = items.map((i) => i.qty + "× " + i.name).join(", ");
  salesLedger.unshift({ ref: ref, date: todayKey, summary: summary, revenue: revenue, profit: profit });
  localStorage.setItem("quickSlipLedger", JSON.stringify(salesLedger));
  renderLedger();
}

function renderLedger() {
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayEntries = salesLedger.filter((entry) => entry.date === todayKey);

  const todayRev = todayEntries.reduce((s, e) => s + e.revenue, 0);
  const todayProf = todayEntries.reduce((s, e) => s + e.profit, 0);

  document.getElementById("today-revenue").textContent = formatNaira(todayRev);
  document.getElementById("today-profit").textContent = formatNaira(todayProf);

  const list = document.getElementById("ledger-list");
  list.innerHTML = salesLedger.length ? "" : "<li class='hint'>No completed sales logged yet.</li>";

  salesLedger.forEach((entry, index) => {
    const li = document.createElement("li");
    li.className = "history-item";
    li.innerHTML =
      '<div class="history-info">' +
        '<strong>' + entry.summary + '</strong>' +
        '<span>' + entry.date + ' • Sale: ' + formatNaira(entry.revenue) + ' • Profit: ' + formatNaira(entry.profit) + '</span>' +
      '</div>' +
      '<div class="history-actions">' +
        '<button onclick="deleteLedgerEntry(' + index + ')">×</button>' +
      '</div>';
    list.appendChild(li);
  });
}

window.deleteLedgerEntry = (index) => {
  salesLedger.splice(index, 1);
  localStorage.setItem("quickSlipLedger", JSON.stringify(salesLedger));
  renderLedger();
};

document.getElementById("clear-ledger-btn").addEventListener("click", () => {
  salesLedger = [];
  localStorage.removeItem("quickSlipLedger");
  renderLedger();
});

// --- 8. SAVED QUICK-ADD PRODUCT PRESETS ---
let savedPresets = JSON.parse(localStorage.getItem("quickSlipPresets")) || [];

function renderPresets() {
  const list = document.getElementById("history-list");
  list.innerHTML = savedPresets.length ? "" : "<li class='hint'>Save frequent products to add them to slips in 1 tap.</li>";

  savedPresets.forEach((item, index) => {
    const li = document.createElement("li");
    li.className = "history-item";
    li.innerHTML =
      '<div class="history-info">' +
        '<strong>' + item.name + '</strong>' +
        '<span>Unit Sell: ' + formatNaira(item.unitSell) + '</span>' +
      '</div>' +
      '<div class="history-actions">' +
        '<button onclick="quickAddPreset(' + index + ')">+ Slip</button>' +
        '<button onclick="deletePreset(' + index + ')">×</button>' +
      '</div>';
    list.appendChild(li);
  });
}

window.quickAddPreset = (index) => {
  const p = savedPresets[index];
  cart.push({
    name: p.name,
    qty: 1,
    cost: p.cost,
    extra: p.extra,
    margin: p.margin,
    unitSell: p.unitSell,
    totalSell: p.unitSell,
    totalProfit: p.unitProfit
  });
  saveAndRenderCart();
  showStatus("Added " + p.name + " to slip!");
};

window.deletePreset = (index) => {
  savedPresets.splice(index, 1);
  localStorage.setItem("quickSlipPresets", JSON.stringify(savedPresets));
  renderPresets();
};

document.getElementById("save-preset-btn").addEventListener("click", () => {
  const name = document.getElementById("item-name").value.trim();
  const { cost, extra, margin, unitSell, unitProfit } = previewSingleItem();
  if (!name || unitSell <= 0) {
    showStatus("Type an item name & cost price first to save a preset!");
    return;
  }
  savedPresets.unshift({ name: name, cost: cost, extra: extra, margin: margin, unitSell: unitSell, unitProfit: unitProfit });
  localStorage.setItem("quickSlipPresets", JSON.stringify(savedPresets));
  renderPresets();
  showStatus("Saved to Quick-Add products! 💾");
});

document.getElementById("clear-history-btn").addEventListener("click", () => {
  savedPresets = [];
  localStorage.removeItem("quickSlipPresets");
  renderPresets();
});

// --- 9. POS AGENT CALCULATOR ---
["pos-type", "pos-amount", "pos-customer-fee", "pos-terminal-fee"].forEach((id) => {
  document.getElementById(id).addEventListener("input", () => {
    const amount = parseFloat(document.getElementById("pos-amount").value) || 0;
    const customerFee = parseFloat(document.getElementById("pos-customer-fee").value) || 0;
    const terminalFee = parseFloat(document.getElementById("pos-terminal-fee").value) || 0;

    document.getElementById("pos-total-collect").textContent = formatNaira(amount + customerFee);
    document.getElementById("pos-deduction").textContent = "-" + formatNaira(terminalFee);
    document.getElementById("pos-net-profit").textContent = formatNaira(customerFee - terminalFee);
  });
});
// --- 10. STORE BRANDING, AUTO-COMPRESSED LOGO & LIVE THEMES ---
let uploadedLogoData = "";

function persistStoreProfile(showMsg) {
  const bankData = {
    receiptTheme: document.getElementById("receipt-theme").value,
    logoData: uploadedLogoData,
    businessName: document.getElementById("business-name").value.trim(),
    bankName: document.getElementById("bank-name").value.trim(),
    accountNumber: document.getElementById("account-number").value.trim(),
    accountName: document.getElementById("account-name").value.trim()
  };
  try {
    localStorage.setItem("quickSlipBank", JSON.stringify(bankData));
    if (showMsg) {
      const status = document.getElementById("bank-status");
      status.textContent = showMsg;
      setTimeout(() => (status.textContent = ""), 3000);
    }
  } catch (e) {
    alert("Image too large for browser storage. Please pick a smaller logo.");
  }
}

// Auto-resize & compress logo to 200x200px so large phone photos always save
document.getElementById("logo-upload").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    const tempImg = new Image();
    tempImg.onload = () => {
      const size = 200;
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const cx = c.getContext("2d");

      // Center-crop square
      const minSide = Math.min(tempImg.width, tempImg.height);
      const sx = (tempImg.width - minSide) / 2;
      const sy = (tempImg.height - minSide) / 2;
      cx.drawImage(tempImg, sx, sy, minSide, minSide, 0, 0, size, size);

      uploadedLogoData = c.toDataURL("image/png", 0.85);
      document.getElementById("logo-preview-img").src = uploadedLogoData;
      document.getElementById("logo-preview-wrap").style.display = "block";
      persistStoreProfile("Logo uploaded & saved! ✅");
    };
    tempImg.src = reader.result;
  };
  reader.readAsDataURL(file);
});

document.getElementById("remove-logo-btn").addEventListener("click", () => {
  uploadedLogoData = "";
  document.getElementById("logo-upload").value = "";
  document.getElementById("logo-preview-wrap").style.display = "none";
  persistStoreProfile("Logo removed.");
});

// Save Receipt Card Theme immediately when changed
document.getElementById("receipt-theme").addEventListener("change", () => {
  persistStoreProfile("Receipt theme updated! 🎨");
});

function loadBankDetails() {
  const bank = JSON.parse(localStorage.getItem("quickSlipBank")) || {};
  document.getElementById("receipt-theme").value = bank.receiptTheme || "emerald";
  document.getElementById("business-name").value = bank.businessName || "";
  document.getElementById("bank-name").value = bank.bankName || "";
  document.getElementById("account-number").value = bank.accountNumber || "";
  document.getElementById("account-name").value = bank.accountName || "";
  if (bank.logoData) {
    uploadedLogoData = bank.logoData;
    document.getElementById("logo-preview-img").src = uploadedLogoData;
    document.getElementById("logo-preview-wrap").style.display = "block";
  }
}

document.getElementById("save-bank-btn").addEventListener("click", () => {
  persistStoreProfile("Store branding & bank details saved! ✅");
});

function showStatus(msg) {
  const status = document.getElementById("copy-status");
  status.textContent = msg;
  setTimeout(() => (status.textContent = ""), 3500);
}
// --- 12. BUILT-IN USER GUIDE MODAL ---
const guideModal = document.getElementById("guide-modal");

document.getElementById("help-open-btn").addEventListener("click", () => {
  guideModal.style.display = "flex";
});

const closeGuideModal = () => {
  guideModal.style.display = "none";
  localStorage.setItem("quickSlipSeenGuide", "true");
};

document.getElementById("help-close-btn").addEventListener("click", closeGuideModal);
document.getElementById("guide-got-it-btn").addEventListener("click", closeGuideModal);

guideModal.addEventListener("click", (e) => {
  if (e.target === guideModal) closeGuideModal();
});

// Show guide automatically on a visitor's very first open
if (!localStorage.getItem("quickSlipSeenGuide")) {
  guideModal.style.display = "flex";
}

// --- 11. PWA SERVICE WORKER ---
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// Initialize App
previewSingleItem();
saveAndRenderCart();
renderPresets();
renderLedger();
loadBankDetails();
