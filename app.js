const DATA_URL = "./data/order.json";

const DEMO_STATES = {
  matching: {
    step: 1,
    payment: "unpaid",
    title: "Подбираем товары",
    pill: "В работе",
    side: "Осталась 1 позиция",
    action: "Сейчас от вас действий не требуется.",
    actionRequired: false,
    description: "9 из 10 позиций подобраны. По одной позиции сотрудники уточняют предложение поставщика.",
    note: "Подбор ещё не завершён. Как только найдём предложение по последней позиции, состав и итоговую стоимость можно будет пересмотреть.",
    nextTitle: "Ожидаем подбор последней позиции",
    nextDescription: "Сотрудники уточняют предложение по позиции №10. После подбора можно будет проверить обновлённый состав и сумму заявки."
  },
  offer: {
    step: 2,
    payment: "unpaid",
    title: "Предложение по 9 позициям готово",
    pill: "Можно проверить",
    side: "1 позиция уточняется",
    action: "Проверьте состав предложения по девяти подобранным позициям. Десятая позиция пока не включена.",
    actionRequired: true,
    description: "Предложение и счёт подготовлены по девяти подобранным позициям. Десятая пока не включена в расчёт.",
    note: "Проверьте подобранные товары и текущий счёт. По позиции №10 предложение ещё не сформировано; после её подбора сумма заявки может измениться.",
    nextTitle: "Проверьте состав предложения",
    nextDescription: "Сейчас можно проверить девять подобранных позиций и скачать счёт. По десятой позиции подбор продолжается отдельно."
  },
  paid: {
    step: 3,
    payment: "paid",
    title: "Подобранные позиции передаются поставщикам",
    pill: "Передача в работу",
    side: "Оплата подтверждена · демо",
    action: "Действий по оплате больше не требуется. Девять позиций передаются поставщикам; десятая остаётся на подборе.",
    actionRequired: false,
    description: "В демонстрационном сценарии оплата подтверждена. Девять подобранных позиций передаются поставщикам; по десятой подбор продолжается отдельно.",
    note: "Оплата относится к текущему счёту на девять позиций. Позиция №10 не включена в счёт и остаётся на подборе.",
    nextTitle: "Поставщики подтверждают заказ",
    nextDescription: "После подтверждения доступности товаров появится информация о планируемой отгрузке. По позиции №10 подбор продолжается."
  },
  shipping: {
    step: 4,
    payment: "paid",
    title: "Отгрузка подобранных позиций запланирована",
    pill: "Готовится отгрузка",
    side: "9 позиций · 1 уточняется",
    action: "Дождитесь подтверждения фактической отгрузки. Десятая позиция в поставку не включена.",
    actionRequired: false,
    description: "Демонстрационный сценарий: поставщики готовят отгрузку девяти подобранных позиций. Десятая позиция в поставку пока не включена.",
    note: "Сроки отгрузки показаны по данным предложения для каждой позиции. По позиции №10 срок пока неизвестен.",
    nextTitle: "Ожидайте подтверждения отгрузки",
    nextDescription: "По девяти подобранным позициям ожидается отгрузка в сроки, указанные в таблице. Десятая позиция не включена в эту поставку."
  }
};

const TIMELINE_STEPS = [
  { title: "Заявка получена", detail: "Список принят" },
  { title: "Подбор товаров", detail: "Сопоставление позиций" },
  { title: "Предложение", detail: "Состав и расчёт" },
  { title: "Передача поставщикам", detail: "Подтверждение заказа" },
  { title: "Отгрузка", detail: "Подготовка поставки" }
];

const state = {
  order: null,
  activeFilter: "all",
  demoState: "matching"
};

const money = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const integer = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 0
});

function formatMoney(kopecks) {
  return money.format(kopecks / 100);
}

function formatCompactMoney(kopecks) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(kopecks / 100);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function getBreakdown(order) {
  const matched = order.items.filter((item) => item.status === "matched");
  const pending = order.items.filter((item) => item.status === "pending");
  const calculatedTotal = matched.reduce((sum, item) => sum + Number(item.lineTotalKopecks || 0), 0);
  return { matched, pending, calculatedTotal };
}

function validateData(order) {
  const errors = [];
  const isPositiveInteger = (value) => Number.isSafeInteger(value) && value > 0;
  const isMoneyValue = (value) => Number.isSafeInteger(value) && value > 0;

  if (!order || typeof order !== "object" || Array.isArray(order)) {
    return ["Корневое значение должно быть объектом."];
  }

  if (!/^\d+$/.test(String(order.number ?? ""))) errors.push("Некорректный номер заявки.");
  if (order.currency !== "RUB") errors.push("Поддерживается только валюта RUB.");
  if (!Array.isArray(order.items)) errors.push("Список товарных позиций отсутствует.");
  if (!isPositiveInteger(order.totalCount)) errors.push("Некорректное общее количество позиций.");
  if (!Number.isSafeInteger(order.processedCount) || order.processedCount < 0) errors.push("Некорректное количество подобранных позиций.");
  if (!isMoneyValue(order.totalKopecks)) errors.push("Некорректная сумма заявки.");
  if (!["unpaid", "paid"].includes(order.paymentStatus)) errors.push("Неизвестный статус оплаты.");

  if (!order.payer || typeof order.payer !== "object") errors.push("Реквизиты плательщика отсутствуют.");
  else {
    ["name", "inn", "kpp", "address", "email"].forEach((key) => {
      if (typeof order.payer[key] !== "string" || !order.payer[key].trim()) errors.push("Не заполнено поле плательщика: " + key + ".");
    });
    if (order.payer.isFictional !== true) errors.push("Учебные реквизиты должны быть явно помечены как фиктивные.");
  }

  if (!order.invoice || typeof order.invoice !== "object") errors.push("Данные счёта отсутствуют.");
  else {
    if (typeof order.invoice.number !== "string" || !order.invoice.number.trim()) errors.push("Не указан номер счёта.");
    if (order.invoice.isTraining !== true) errors.push("Счёт должен быть помечен как учебный.");
    if (typeof order.invoice.url !== "string" || !order.invoice.url.trim()) errors.push("Не указан путь к PDF-счёту.");
    else {
      try {
        const invoiceUrl = new URL(order.invoice.url, window.location.href);
        if (invoiceUrl.origin !== window.location.origin || !invoiceUrl.pathname.toLowerCase().endsWith(".pdf")) {
          errors.push("Путь к PDF должен вести на локальный PDF-файл проекта.");
        }
      } catch {
        errors.push("Некорректный путь к PDF-счёту.");
      }
    }
  }

  if (!Array.isArray(order.items)) return errors;
  if (order.items.length !== order.totalCount) errors.push("Количество строк не совпадает с totalCount.");

  const ids = new Set();
  let matchedCount = 0;
  let pendingCount = 0;
  let calculatedTotal = 0;

  order.items.forEach((item, index) => {
    const row = index + 1;
    if (!item || typeof item !== "object") {
      errors.push("Строка " + row + " должна быть объектом.");
      return;
    }
    if (!isPositiveInteger(item.id) || ids.has(item.id)) errors.push("Строка " + row + ": ID должен быть положительным и уникальным.");
    ids.add(item.id);

    if (typeof item.clientName !== "string" || !item.clientName.trim()) errors.push("Строка " + row + ": отсутствует исходное наименование.");
    if (!isPositiveInteger(item.quantity)) errors.push("Строка " + row + ": количество должно быть положительным целым числом.");
    if (typeof item.unit !== "string" || !item.unit.trim()) errors.push("Строка " + row + ": не указана единица измерения.");

    if (item.status === "matched") {
      matchedCount += 1;
      if (typeof item.supplierName !== "string" || !item.supplierName.trim()) errors.push("Строка " + row + ": не указано предложение поставщика.");
      if (typeof item.supplierSku !== "string" || !item.supplierSku.trim()) errors.push("Строка " + row + ": не указан артикул поставщика.");
      if (!isMoneyValue(item.unitPriceKopecks)) errors.push("Строка " + row + ": некорректная цена за единицу.");
      if (!isMoneyValue(item.lineTotalKopecks)) errors.push("Строка " + row + ": некорректная сумма строки.");
      if (isPositiveInteger(item.quantity) && isMoneyValue(item.unitPriceKopecks) && isMoneyValue(item.lineTotalKopecks)) {
        if (item.unitPriceKopecks * item.quantity !== item.lineTotalKopecks) errors.push("Строка " + row + ": сумма не равна цене, умноженной на количество.");
        calculatedTotal += item.lineTotalKopecks;
      }
      if (typeof item.shippingEta !== "string" || !item.shippingEta.trim()) errors.push("Строка " + row + ": не указан срок отгрузки.");
    } else if (item.status === "pending") {
      pendingCount += 1;
      if (item.supplierName != null || item.supplierSku != null || item.unitPriceKopecks != null || item.lineTotalKopecks != null) {
        errors.push("Строка " + row + ": неподобранная позиция не должна содержать предложение или цену.");
      }
      if (item.shippingEta != null) errors.push("Строка " + row + ": срок отгрузки неподобранной позиции должен оставаться неизвестным.");
    } else {
      errors.push("Строка " + row + ": неизвестный статус позиции.");
    }
  });

  if (matchedCount !== order.processedCount) errors.push("Количество подобранных строк не совпадает с processedCount.");
  if (pendingCount !== order.totalCount - order.processedCount) errors.push("Количество ожидающих строк не совпадает с расчётным.");
  if (calculatedTotal !== order.totalKopecks) errors.push("Сумма подобранных строк не совпадает с totalKopecks.");
  if (!Number.isSafeInteger(calculatedTotal)) errors.push("Сумма превышает безопасный диапазон чисел.");

  return errors;
}

function renderSummary(order) {
  const { matched, pending } = getBreakdown(order);
  const percent = order.totalCount > 0 ? Math.round((matched.length / order.totalCount) * 100) : 0;

  document.getElementById("order-number").textContent = order.number;
  document.getElementById("processed-count").textContent = integer.format(matched.length);
  document.getElementById("total-count").textContent = integer.format(order.totalCount);
  document.getElementById("pending-count").textContent = integer.format(pending.length);
  document.getElementById("total-amount").textContent = formatCompactMoney(order.totalKopecks);
  document.getElementById("progress-fill").style.width = percent + "%";
  document.getElementById("progress-label").textContent = percent + "% заявки";
  document.getElementById("nav-item-count").textContent = order.items.length;
  document.getElementById("invoice-number").textContent = order.invoice.number;
  document.getElementById("payer-name").textContent = order.payer.name;
  document.getElementById("payer-inn").textContent = order.payer.inn;
  document.getElementById("payer-kpp").textContent = order.payer.kpp;
  document.getElementById("payer-address").textContent = order.payer.address;

  const email = document.getElementById("payer-email");
  email.textContent = order.payer.email;
  email.href = "mailto:" + order.payer.email;

  document.getElementById("filter-all-count").textContent = order.items.length;
  document.getElementById("filter-matched-count").textContent = matched.length;
  document.getElementById("filter-pending-count").textContent = pending.length;
  document.getElementById("footer-matched-count").textContent = matched.length;
  document.getElementById("footer-pending-count").textContent = pending.length;
  document.getElementById("table-total").textContent = formatMoney(order.totalKopecks);
  document.getElementById("payment-amount").textContent = formatMoney(order.totalKopecks);
}

function renderTimeline(activeStep) {
  const timeline = document.getElementById("timeline");
  timeline.innerHTML = TIMELINE_STEPS.map((step, index) => {
    const status = index < activeStep ? "done" : index === activeStep ? "current" : "";
    const marker = index < activeStep ? "✓" : String(index + 1);
    let detail = step.detail;
    if (index === 1) detail = "9 из 10 подобраны";
    if (index === 2) detail = "Счёт на 9 позиций";
    if (index === 3) detail = "После оплаты";
    if (index === 4) detail = "По данным поставщика";
    return `
      <div class="timeline-step ${status}" ${index === activeStep ? 'aria-current="step"' : ""}>
        <span class="timeline-point">${marker}</span>
        <div><strong>${escapeHtml(step.title)}</strong><small>${escapeHtml(detail)}</small></div>
      </div>
    `;
  }).join("");
}

function renderDemoState() {
  const demo = DEMO_STATES[state.demoState];
  if (!demo) return;

  document.getElementById("current-status-title").textContent = demo.title;
  document.getElementById("current-status-description").textContent = demo.description;
  document.getElementById("current-status-side").textContent = demo.side;

  const statusPill = document.getElementById("current-status-pill");
  statusPill.textContent = demo.pill;
  statusPill.className = "status-pill " + (state.demoState === "shipping" ? "status-pill-green" : "status-pill-blue");

  const paymentPill = document.getElementById("payment-pill");
  const paymentStatus = state.demoState === "matching" && state.order
    ? state.order.paymentStatus
    : demo.payment;
  const paid = paymentStatus === "paid";
  paymentPill.textContent = paid ? "Оплачено · демо" : "Не оплачено";
  paymentPill.className = "status-pill " + (paid ? "status-pill-green" : "status-pill-amber");

  document.getElementById("payment-explainer").textContent = paid
    ? "Оплата переключена в демонстрационном сценарии. PDF остаётся исходным учебным счётом на 9 подобранных позиций."
    : "Счёт включает 9 подобранных позиций. Десятая позиция ожидает подбора и в документ не включена.";

  document.getElementById("process-note").querySelector("p").textContent = demo.note;
  document.getElementById("next-title").textContent = demo.nextTitle;
  document.getElementById("next-description").textContent = demo.nextDescription;
  const nextAction = document.getElementById("next-action");
  nextAction.textContent = demo.action;
  nextAction.classList.toggle("action-required", Boolean(demo.actionRequired));
  renderTimeline(demo.step);
}

function renderPosition(item) {
  const isPending = item.status === "pending";
  const index = String(item.id).padStart(2, "0");

  if (isPending) {
    return {
      desktop: `
        <tr class="pending-row">
          <td><div class="client-product"><span class="product-index">ПОЗИЦИЯ ${index}</span>${escapeHtml(item.clientName)}</div></td>
          <td><span class="pending-label">Ожидает подбора</span><div class="pending-product-text pending-product-note">Предложение поставщика уточняется</div></td>
          <td class="numeric"><span class="qty-value">${integer.format(item.quantity)} ${escapeHtml(item.unit)}</span></td>
          <td class="numeric"><span class="pending-amount">Будет определена<br>после подбора</span></td>
          <td class="numeric"><span class="pending-amount">Не включено<br>в итог</span></td>
          <td><span class="eta">Уточняется</span></td>
        </tr>
      `,
      mobile: `
        <article class="mobile-item pending-mobile">
          <div class="mobile-item-head">
            <div class="mobile-item-client"><span class="mobile-item-index">ПОЗИЦИЯ ${index} · ЗАПРОС ПОКУПАТЕЛЯ</span>${escapeHtml(item.clientName)}</div>
            <span class="pending-label">Ожидает подбора</span>
          </div>
          <div class="mobile-pending-copy">Поставщик ещё не подобран. Цена и сумма появятся после получения предложения. Позиция не включена в текущий счёт.</div>
          <div class="mobile-item-meta">
            <div><span class="mobile-meta-label">Количество</span><span class="mobile-meta-value">${integer.format(item.quantity)} ${escapeHtml(item.unit)}</span></div>
            <div><span class="mobile-meta-label">Цена</span><span class="mobile-meta-value">Уточняется</span></div>
            <div><span class="mobile-meta-label">Сумма</span><span class="mobile-meta-value">Не включена</span></div>
          </div>
        </article>
      `
    };
  }

  return {
    desktop: `
      <tr>
        <td><div class="client-product"><span class="product-index">ПОЗИЦИЯ ${index}</span>${escapeHtml(item.clientName)}</div></td>
        <td><span class="match-arrow">Предложено поставщиком ↓</span><div class="supplier-product">${escapeHtml(item.supplierName)}</div><span class="supplier-sku">${escapeHtml(item.supplierSku)}</span></td>
        <td class="numeric"><span class="qty-value">${integer.format(item.quantity)} ${escapeHtml(item.unit)}</span></td>
        <td class="numeric"><span class="price-value">${formatMoney(item.unitPriceKopecks)}</span></td>
        <td class="numeric"><span class="sum-value">${formatMoney(item.lineTotalKopecks)}</span></td>
        <td><span class="row-status">Подобрано</span><div class="eta eta-spaced">${escapeHtml(item.shippingEta || "Уточняется")}</div></td>
      </tr>
    `,
    mobile: `
      <article class="mobile-item">
        <div class="mobile-item-head">
          <div class="mobile-item-client"><span class="mobile-item-index">ПОЗИЦИЯ ${index} · ЗАПРОС ПОКУПАТЕЛЯ</span>${escapeHtml(item.clientName)}</div>
          <span class="row-status">Подобрано</span>
        </div>
        <div class="mobile-item-supplier-label">Предложение поставщика</div>
        <div class="mobile-item-supplier">${escapeHtml(item.supplierName)}<br><span class="supplier-sku">${escapeHtml(item.supplierSku)}</span></div>
        <div class="mobile-item-meta">
          <div><span class="mobile-meta-label">Количество</span><span class="mobile-meta-value">${integer.format(item.quantity)} ${escapeHtml(item.unit)}</span></div>
          <div><span class="mobile-meta-label">Цена за ед.</span><span class="mobile-meta-value">${formatMoney(item.unitPriceKopecks)}</span></div>
          <div><span class="mobile-meta-label">Сумма</span><span class="mobile-meta-value total">${formatMoney(item.lineTotalKopecks)}</span></div>
        </div>
        <div class="eta eta-mobile">Отгрузка: ${escapeHtml(item.shippingEta || "Уточняется")}</div>
      </article>
    `
  };
}

function renderPositions() {
  const items = state.order.items.filter((item) => {
    if (state.activeFilter === "all") return true;
    return item.status === state.activeFilter;
  });

  const desktop = [];
  const mobile = [];
  for (const item of items) {
    const rendered = renderPosition(item);
    desktop.push(rendered.desktop);
    mobile.push(rendered.mobile);
  }

  const tableBody = document.getElementById("items-table-body");
  const mobileList = document.getElementById("mobile-items");
  tableBody.innerHTML = desktop.join("");
  mobileList.innerHTML = mobile.join("");

  const empty = items.length === 0;
  if (empty) {
    tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">По выбранному фильтру позиций нет.</td></tr>';
    mobileList.innerHTML = '<div class="empty-state">По выбранному фильтру позиций нет.</div>';
  }
}

function setFilter(filter) {
  state.activeFilter = filter;
  document.querySelectorAll(".filter-button").forEach((button) => {
    const active = button.dataset.filter === filter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderPositions();
}

function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.toggle("error", type === "error");
  toast.classList.add("visible");
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => toast.classList.remove("visible"), 3200);
}

async function configureInvoiceLinks(order) {
  const invoiceUrl = order.invoice.url;
  const fileName = "Счёт-" + order.invoice.number.replace(/[^a-z0-9_-]/gi, "") + ".pdf";
  const links = [
    document.getElementById("heading-invoice-link"),
    document.getElementById("invoice-download"),
    document.getElementById("bottom-invoice-download"),
    document.getElementById("invoice-open")
  ];

  links.forEach((link) => {
    link.href = invoiceUrl;
    if (link.hasAttribute("download")) link.setAttribute("download", fileName);
    link.dataset.available = "false";
    link.setAttribute("aria-disabled", "true");
    link.addEventListener("click", (event) => {
      if (link.dataset.available !== "true") {
        event.preventDefault();
        showToast("PDF-счёт пока недоступен. Проверьте наличие файла в assets.", "error");
        return;
      }
      showToast(link.hasAttribute("download") ? "Скачивание учебного PDF-счёта началось." : "Открытие учебного PDF-счёта.");
    });
  });

  try {
    const response = await fetch(invoiceUrl, { method: "HEAD", cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const contentType = response.headers.get("content-type") || "";
    if (contentType && !contentType.toLowerCase().includes("application/pdf")) {
      throw new Error("Файл по указанному адресу не является PDF.");
    }
    links.forEach((link) => {
      link.dataset.available = "true";
      link.setAttribute("aria-disabled", "false");
    });
  } catch (error) {
    console.error("Invoice file check failed:", error);
    showToast("Не удалось проверить доступность PDF-счёта.", "error");
  }
}

function bindEvents() {
  document.getElementById("demo-state").addEventListener("change", (event) => {
    state.demoState = event.target.value;
    renderDemoState();
    showToast("Демонстрационное состояние обновлено.");
  });

  document.querySelectorAll(".filter-button").forEach((button) => {
    button.addEventListener("click", () => setFilter(button.dataset.filter));
  });

  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelectorAll("[data-nav]").forEach((item) => {
        item.classList.remove("active");
        item.removeAttribute("aria-current");
      });
      link.classList.add("active");
      link.setAttribute("aria-current", "location");
    });
  });

}

async function init() {
  try {
    const response = await fetch(DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("Не удалось загрузить учебные данные (" + response.status + ").");
    const order = await response.json();
    const validationErrors = validateData(order);
    if (validationErrors.length) {
      throw new Error("Учебные данные не прошли проверку: " + validationErrors.join(" "));
    }

    state.order = order;
    renderSummary(order);
    renderPositions();
    renderDemoState();
    bindEvents();
    await configureInvoiceLinks(order);

    console.info("Order data validation passed:", {
      request: order.number,
      items: order.items.length,
      matched: order.processedCount,
      pending: order.totalCount - order.processedCount,
      totalKopecks: order.totalKopecks
    });
  } catch (error) {
    console.error(error);
    document.querySelector(".content").innerHTML = `
      <section class="panel error-panel">
        <div class="section-overline">ОШИБКА ЗАГРУЗКИ</div>
        <h1 class="error-title">Не удалось открыть заявку</h1>
        <p class="error-message">${escapeHtml(error.message)}</p>
        <p class="error-hint">Запустите проект через локальный HTTP-сервер. Не открывайте index.html напрямую через file://.</p>
      </section>
    `;
  }
}

document.addEventListener("DOMContentLoaded", init);
