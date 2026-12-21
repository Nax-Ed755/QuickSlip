const formatNaira = (amount) =>
  "₦" + Math.round(amount).toLocaleString("en-NG");

// --- 1. TAB SWITCHING ---
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

// --- 2. SINGLE ITEM PREVIEW & MULTI-ITEM CART ---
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

// --- 3. CALCULATE SLIP GRAND TOTALS ---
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

// --- 4. COPY MULTI-ITEM WHATSAPP QUOTE ---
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
// --- 5. FANCIFUL CANVAS RECEIPT GENERATOR ---
document.getElementById("download-receipt-btn").addEventListener("click", () => {
  const { activeItems, delivery, levy, customerTotal } = calculateSlipTotals();
  if (!activeItems.length) {
    showStatus("Add at least one item to generate a receipt!");
    return;
  }

  const bank = JSON.parse(localStorage.getItem("quickSlipBank")) || {};
  const businessName = bank.businessName || bank.accountName || "QUICKSLIP STORE";
  const slipRef = "QS-" + Math.floor(100000 + Math.random() * 900000);
  const dateStr = new Date().toLocaleDateString("en-NG", {
    day: "numeric", month: "short", year: "numeric"
  });

  const itemRowHeight = 44;
  const itemsBlockHeight = activeItems.length * itemRowHeight;
  const bankBlockHeight = bank.accountNumber ? 165 : 20;
  const canvasWidth = 680;
  const canvasHeight = 520 + itemsBlockHeight + bankBlockHeight;

  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext("2d");

  const bgGrad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  bgGrad.addColorStop(0, "#064e3b");
  bgGrad.addColorStop(1, "#022c22");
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

  const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + 145);
  headerGrad.addColorStop(0, "#047857");
  headerGrad.addColorStop(1, "#064e3b");
  ctx.fillStyle = headerGrad;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, 145, [24, 24, 0, 0]);
  ctx.fill();

  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.roundRect(canvasWidth / 2 - 85, cardY + 22, 170, 26, 13);
  ctx.fill();

  ctx.fillStyle = "#064e3b";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("OFFICIAL ORDER SLIP", canvasWidth / 2, cardY + 39);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(businessName.toUpperCase().slice(0, 26), canvasWidth / 2, cardY + 84);

  ctx.fillStyle = "#a7f3d0";
  ctx.font = "15px sans-serif";
  ctx.fillText(`${dateStr}   •   Ref: ${slipRef}`, canvasWidth / 2, cardY + 114);

  let y = cardY + 190;
  ctx.fillStyle = "#64748b";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("TOTAL AMOUNT PAYABLE", canvasWidth / 2, y);

  y += 52;
  ctx.fillStyle = "#064e3b";
  ctx.font = "bold 50px sans-serif";
  ctx.fillText(formatNaira(customerTotal), canvasWidth / 2, y);

  y += 32;
  ctx.fillStyle = "#043927";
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
    const label = `${item.qty}× ${item.name}`.slice(0, 30);
    ctx.fillText(label, cardX + 32, y);

    ctx.textAlign = "right";
    ctx.fillStyle = "#047857";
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

  if (bank.bankName && bank.accountNumber) {
    y += 10;
    ctx.fillStyle = "#ecfdf5";
    ctx.strokeStyle = "#6ee7b7";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cardX + 28, y, cardW - 56, 130, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#059669";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText("TRANSFER PAYMENT TO:", cardX + 48, y + 30);

    ctx.fillStyle = "#064e3b";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(`${bank.accountNumber}  •  ${bank.bankName.toUpperCase()}`, cardX + 48, y + 66);

    ctx.fillStyle = "#047857";
    ctx.font = "17px sans-serif";
    ctx.fillText(bank.accountName || businessName, cardX + 48, y + 98);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("⚡ Generated with QuickSlip NG", canvasWidth / 2, cardY + cardH - 22);

  const link = document.createElement("a");
  link.download = `QuickSlip-${slipRef}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();

  showStatus("Fanciful receipt image downloaded! ✨");
});

// --- 6. SAVED QUICK-ADD PRODUCT PRESETS ---
let savedPresets = JSON.parse(localStorage.getItem("quickSlipPresets")) || [];

function renderPresets() {
  const list = document.getElementById("history-list");
  list.innerHTML = savedPresets.length ? "" : "<li class='hint'>Save frequent products to add them to slips in 1 tap.</li>";

  savedPresets.forEach((item, index) => {
    const li = document.createElement("li");
    li.className = "history-item";
    li.innerHTML = `
      <div class="history-info">
        <strong>${item.name}</strong>
        <span>Unit Sell: ${formatNaira(item.unitSell)}</span>
      </div>
      <div class="history-actions">
        <button onclick="quickAddPreset(${index})">+ Slip</button>
        <button onclick="deletePreset(${index})">×</button>
      </div>
    `;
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
  showStatus(`Added ${p.name} to slip!`);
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
  savedPresets.unshift({ name, cost, extra, margin, unitSell, unitProfit });
  localStorage.setItem("quickSlipPresets", JSON.stringify(savedPresets));
  renderPresets();
  showStatus("Saved to Quick-Add products! 💾");
});

document.getElementById("clear-history-btn").addEventListener("click", () => {
  savedPresets = [];
  localStorage.removeItem("quickSlipPresets");
  renderPresets();
});

// --- 7. POS AGENT CALCULATOR ---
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

// --- 8. BUSINESS & BANK PROFILE ---
function loadBankDetails() {
  const bank = JSON.parse(localStorage.getItem("quickSlipBank")) || {};
  document.getElementById("business-name").value = bank.businessName || "";
  document.getElementById("bank-name").value = bank.bankName || "";
  document.getElementById("account-number").value = bank.accountNumber || "";
  document.getElementById("account-name").value = bank.accountName || "";
}

document.getElementById("save-bank-btn").addEventListener("click", () => {
  const bankData = {
    businessName: document.getElementById("business-name").value.trim(),
    bankName: document.getElementById("bank-name").value.trim(),
    accountNumber: document.getElementById("account-number").value.trim(),
    accountName: document.getElementById("account-name").value.trim()
  };
  localStorage.setItem("quickSlipBank", JSON.stringify(bankData));
  const status = document.getElementById("bank-status");
  status.textContent = "Business & bank details saved! ✅";
  setTimeout(() => (status.textContent = ""), 3000);
});

function showStatus(msg) {
  const status = document.getElementById("copy-status");
  status.textContent = msg;
  setTimeout(() => (status.textContent = ""), 3000);
}

// --- 9. PWA SERVICE WORKER ---
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// Initialize App
previewSingleItem();
saveAndRenderCart();
renderPresets();
loadBankDetails();
