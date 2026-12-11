(() => {
  "use strict";

  const state = {
    balance: 30214.08,
    balanceVisible: true,
    lastTrigger: null,
    requestTransfer: false,
    recipient: "Peri L.",
    recipientId: "peri",
    avatar: "assets/avatars/peri.svg",
    requestId: "REQ-30000",
    transferEndpoint: "/api/transfers",
    toastTimer: null,
    openingSuccess: false,
    lastMemeTrigger: null,
  };

  const balanceCard = document.querySelector(".balance-card");
  const balanceValue = document.querySelector("#balance-value");
  const balanceAmount = document.querySelector("#balance-amount");
  const balanceVisibility = document.querySelector("#balance-visibility");
  const transferDialog = document.querySelector("#transfer-dialog");
  const successDialog = document.querySelector("#success-dialog");
  const memeDialog = document.querySelector("#meme-dialog");
  const memeFrame = document.querySelector("#meme-frame");
  const openMemeButton = document.querySelector("#open-meme");
  const transferForm = document.querySelector("#transfer-form");
  const transferAmount = document.querySelector("#transfer-amount");
  const transferRecipient = document.querySelector("#transfer-recipient");
  const transferAvatar = document.querySelector("#transfer-avatar");
  const transferNote = document.querySelector("#transfer-note");
  const modalBalance = document.querySelector("#modal-balance");
  const balanceAfter = document.querySelector("#balance-after");
  const transferTotal = document.querySelector("#transfer-total");
  const confirmAmount = document.querySelector("#confirm-amount");
  const amountError = document.querySelector("#amount-error");
  const successDescription = document.querySelector("#success-description");
  const requestContent = document.querySelector("#request-content");
  const requestResolution = document.querySelector("#request-resolution");
  const requestResolutionTitle = document.querySelector("#request-resolution-title");
  const undoDecline = document.querySelector("#undo-decline");
  const transactionList = document.querySelector("#transaction-list");
  const activityFilter = document.querySelector("#activity-filter");
  const activityEmpty = document.querySelector("#activity-empty");
  const toast = document.querySelector("#toast");

  const formatMoney = (value) => new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

  const parseMoney = (value) => Number.parseFloat(value.replace(/[$,\s]/g, ""));

  const showToast = (message) => {
    window.clearTimeout(state.toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    state.toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 3600);
  };

  const updateGreeting = () => {
    const hour = new Date().getHours();
    const salutation = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    document.querySelector("#greeting").textContent = `${salutation}, Ari`;
  };

  const updateBalance = () => {
    if (state.balanceVisible) {
      balanceValue.textContent = formatMoney(state.balance).replace("$", "");
      balanceAmount.setAttribute("aria-label", `Available balance ${formatMoney(state.balance)}`);
    } else {
      balanceValue.textContent = "••••••";
      balanceAmount.setAttribute("aria-label", "Available balance hidden");
    }

    modalBalance.textContent = formatMoney(state.balance);
  };

  const setNavigationState = (sectionId) => {
    document.querySelectorAll("[data-section]").forEach((link) => {
      const isActive = link.dataset.section === sectionId;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  };

  const updateRequestBadges = (visible) => {
    document.querySelectorAll(".nav-count, .mobile-dot, .person-alert").forEach((badge) => {
      badge.hidden = !visible;
    });
  };

  const showRequestResolution = (kind, moveFocus = true) => {
    requestContent.hidden = true;
    requestResolution.hidden = false;
    updateRequestBadges(false);

    if (kind === "paid") {
      requestResolutionTitle.textContent = "Request paid";
      requestResolution.querySelector("p").textContent = "The $30,000.00 transfer to Peri has been completed.";
      undoDecline.hidden = true;
    } else {
      requestResolutionTitle.textContent = "Request declined";
      requestResolution.querySelector("p").textContent = "Peri has been notified. Your balance was not changed.";
      undoDecline.hidden = false;
    }

    if (moveFocus) {
      requestResolution.focus({ preventScroll: true });
    }
  };

  const restoreRequest = () => {
    requestContent.hidden = false;
    requestResolution.hidden = true;
    updateRequestBadges(true);
    document.querySelector("#decline-request").focus();
  };

  const clearAmountError = () => {
    transferAmount.removeAttribute("aria-invalid");
    amountError.textContent = "Enter an amount between $0.01 and your available balance.";
    amountError.hidden = true;
  };

  const updateTransferSummary = () => {
    const parsed = parseMoney(transferAmount.value);
    const amount = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    const remaining = state.balance - amount;

    transferTotal.textContent = formatMoney(amount);
    balanceAfter.textContent = remaining >= 0 ? formatMoney(remaining) : "Insufficient funds";
    confirmAmount.textContent = amount > 0 ? formatMoney(amount) : "money";

    if (transferAmount.hasAttribute("aria-invalid")) {
      clearAmountError();
    }
  };

  const openTransfer = (trigger) => {
    state.lastTrigger = trigger;
    state.recipient = trigger.dataset.recipient || "Recipient";
    state.recipientId = trigger.dataset.recipientId || "peri";
    state.avatar = trigger.dataset.avatar || "assets/avatars/peri.svg";
    state.requestTransfer = trigger.dataset.request === "true";

    transferForm.reset();
    clearAmountError();
    transferRecipient.textContent = state.recipient;
    transferAvatar.src = state.avatar;
    transferAvatar.alt = "";
    transferAmount.readOnly = state.requestTransfer;
    transferAmount.setAttribute("aria-readonly", String(state.requestTransfer));
    transferAmount.value = trigger.dataset.amount ? formatMoney(Number(trigger.dataset.amount)).replace("$", "") : "";
    transferNote.value = "";
    modalBalance.textContent = formatMoney(state.balance);
    updateTransferSummary();

    transferDialog.showModal();
    window.requestAnimationFrame(() => {
      transferAmount.focus();
      if (!transferAmount.readOnly) {
        transferAmount.select();
      }
    });
  };

  const closeTransfer = () => {
    if (transferDialog.open) {
      transferDialog.close();
    }
  };

  const openMeme = () => {
    state.lastMemeTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : openMemeButton;
    memeFrame.setAttribute("src", memeFrame.dataset.src);
    memeDialog.showModal();
    window.requestAnimationFrame(() => memeDialog.querySelector("[data-close-meme]").focus());
  };

  const closeMeme = () => {
    if (memeDialog.open) {
      memeDialog.close();
    }
  };

  const trapDialogFocus = (dialog) => {
    const focusableSelector = [
      "button:not([disabled])",
      "a[href]",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "iframe",
      "[tabindex]:not([tabindex='-1'])",
    ].join(",");

    dialog.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") {
        return;
      }

      const focusable = Array.from(dialog.querySelectorAll(focusableSelector))
        .filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  };

  [memeDialog, transferDialog, successDialog].forEach(trapDialogFocus);

  const applyActivityFilter = () => {
    const selected = activityFilter.value;
    let visibleCount = 0;

    transactionList.querySelectorAll(".transaction").forEach((transaction) => {
      const visible = selected === "all" || transaction.dataset.kind === selected;
      transaction.hidden = !visible;
      if (visible) {
        visibleCount += 1;
      }
    });

    activityEmpty.hidden = visibleCount !== 0;
  };

  const prependTransfer = (recipient, avatar, amount) => {
    const item = document.createElement("li");
    item.className = "transaction";
    item.dataset.kind = "outgoing";

    const icon = document.createElement("span");
    icon.className = "transaction-icon transaction-icon-transfer";
    icon.setAttribute("aria-hidden", "true");
    const image = document.createElement("img");
    image.src = avatar;
    image.alt = "";
    icon.append(image);

    const copy = document.createElement("div");
    copy.className = "transaction-copy";
    const name = document.createElement("strong");
    name.textContent = recipient;
    const detail = document.createElement("span");
    detail.textContent = "Transfer · Just now";
    copy.append(name, detail);

    const value = document.createElement("span");
    value.className = "transaction-amount is-outgoing";
    value.textContent = `−${formatMoney(amount)}`;

    item.append(icon, copy, value);
    transactionList.prepend(item);
    applyActivityFilter();
  };

  document.querySelectorAll("[data-open-transfer]").forEach((button) => {
    button.addEventListener("click", () => openTransfer(button));
  });

  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", closeTransfer);
  });

  openMemeButton.addEventListener("click", openMeme);

  document.querySelectorAll("[data-close-meme]").forEach((button) => {
    button.addEventListener("click", closeMeme);
  });

  memeDialog.addEventListener("click", (event) => {
    if (event.target === memeDialog) {
      closeMeme();
    }
  });

  memeDialog.addEventListener("close", () => {
    memeFrame.removeAttribute("src");
    state.lastMemeTrigger?.focus();
  });

  transferDialog.addEventListener("click", (event) => {
    if (event.target === transferDialog) {
      closeTransfer();
    }
  });

  transferDialog.addEventListener("close", () => {
    if (!state.openingSuccess) {
      state.lastTrigger?.focus();
    }
  });

  transferAmount.addEventListener("input", updateTransferSummary);

  transferAmount.addEventListener("blur", () => {
    const amount = parseMoney(transferAmount.value);
    if (Number.isFinite(amount) && amount > 0) {
      transferAmount.value = formatMoney(amount).replace("$", "");
      updateTransferSummary();
    }
  });

  transferForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const amount = parseMoney(transferAmount.value);

    if (!Number.isFinite(amount) || amount < 0.01 || amount > state.balance) {
      transferAmount.setAttribute("aria-invalid", "true");
      amountError.hidden = false;
      transferAmount.focus();
      return;
    }

    const submitButton = document.querySelector("#confirm-transfer");
    const body = new URLSearchParams({
      recipient_id: state.recipientId,
      amount: amount.toFixed(2),
      note: transferNote.value,
    });
    if (state.requestTransfer) {
      body.set("request_id", state.requestId);
    }

    submitButton.disabled = true;
    transferForm.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(state.transferEndpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.detail || "The transfer could not be completed.");
      }

      state.balance = result.balance_cents / 100;
      updateBalance();
      prependTransfer(state.recipient, state.avatar, amount);

      if (state.requestTransfer && state.recipientId === "peri" && amount === 30000) {
        showRequestResolution("paid");
      }

      successDescription.textContent = `${formatMoney(amount)} was sent to ${state.recipient}. Your new balance is ${formatMoney(state.balance)}.`;
      state.openingSuccess = true;
      transferDialog.close();
      successDialog.showModal();
      state.openingSuccess = false;
      window.requestAnimationFrame(() => document.querySelector("#success-done").focus());
    } catch (error) {
      transferAmount.setAttribute("aria-invalid", "true");
      amountError.textContent = error instanceof Error ? error.message : "The transfer could not be completed.";
      amountError.hidden = false;
      transferAmount.focus();
    } finally {
      submitButton.disabled = false;
      transferForm.removeAttribute("aria-busy");
    }
  });

  document.querySelector("#success-done").addEventListener("click", () => {
    successDialog.close();
    document.querySelector("#overview").scrollIntoView({ behavior: "smooth", block: "start" });
    state.lastTrigger?.focus({ preventScroll: true });
  });

  successDialog.addEventListener("click", (event) => {
    if (event.target === successDialog) {
      successDialog.close();
      state.lastTrigger?.focus();
    }
  });

  balanceVisibility.addEventListener("click", () => {
    state.balanceVisible = !state.balanceVisible;
    balanceCard.classList.toggle("is-balance-hidden", !state.balanceVisible);
    balanceVisibility.setAttribute("aria-pressed", String(!state.balanceVisible));
    balanceVisibility.setAttribute("aria-label", state.balanceVisible ? "Hide available balance" : "Show available balance");
    updateBalance();
  });

  document.querySelector("#copy-details").addEventListener("click", async () => {
    const accountDetails = "chuchuchu USD wallet ending 4821";
    try {
      await navigator.clipboard.writeText(accountDetails);
      showToast("Account details copied.");
    } catch {
      showToast(accountDetails);
    }
  });

  document.querySelector("#decline-request").addEventListener("click", () => {
    showRequestResolution("declined");
    showToast("Request declined. Peri has been notified.");
  });

  undoDecline.addEventListener("click", () => {
    restoreRequest();
    showToast("Peri's request is pending again.");
  });

  document.querySelector("#notification-button").addEventListener("click", (event) => {
    const dot = event.currentTarget.querySelector(".notification-dot");
    dot.hidden = true;
    event.currentTarget.setAttribute("aria-label", "View notifications, no unread items");
    showToast("Peri's $30,000 request is due today.");
  });

  document.querySelector("#help-button").addEventListener("click", () => {
    showToast("If a transfer looks wrong, decline it and review the recipient before trying again.");
  });

  activityFilter.addEventListener("change", applyActivityFilter);

  document.querySelectorAll("[data-section]").forEach((link) => {
    link.addEventListener("click", () => setNavigationState(link.dataset.section));
  });

  const observedSections = ["overview", "request", "activity", "people"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) {
        setNavigationState(visible.target.id);
      }
    }, {
      rootMargin: "-18% 0px -62% 0px",
      threshold: [0, 0.2, 0.5],
    });

    observedSections.forEach((section) => observer.observe(section));
  }

  const loadWallet = async () => {
    try {
      const response = await fetch("/api/wallet", {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error("Wallet service unavailable.");
      }
      const wallet = await response.json();
      state.balance = wallet.balance_cents / 100;
      state.requestId = wallet.pending_request.request_id;
      updateBalance();
      if (wallet.pending_request.state === "paid") {
        showRequestResolution("paid", false);
      }
    } catch {
      showToast("Wallet service unavailable. Try again in a moment.");
    }
  };

  updateGreeting();
  updateBalance();
  applyActivityFilter();
  loadWallet();
})();
