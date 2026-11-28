// Client-side JavaScript for banking app redirection with payment details
window.handleSubmit = function (name, email, phone) {
  const form = document.getElementById("checkout-form");
  if (!name || !email) {
    alert("Please fill in your name and email address.");
    return false;
  }
  const data = new FormData(form);
  fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      packageSlug: window.packageSlug,
      name: name,
      email: email,
      phone: phone || "",
    }),
  })
    .then(async (res) => {
      const data = await res.json();
      if (!res.ok || !data.ok) {
        alert(data.error || "Could not create order.");
        return;
      }
      window.location.href =
        "/checkout/" + window.packageSlug + "?step=pay&reference=" + data.order.reference;
    })
    .catch((err) => alert("Error: " + err));
  return false;
};

window.confirmPaid = function () {
  const form = document.getElementById("checkout-form");
  if (!form) return;
  const name = form.querySelector('input[name="name"]').value;
  const email = form.querySelector('input[name="email"]').value;
  const phone = form.querySelector('input[name="phone"]').value;
  fetch("/api/orders/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      reference: window.orderReference,
      name: name,
      email: email,
      phone: phone,
    }),
  })
    .then(async (res) => {
      const data = await res.json();
      if (!res.ok || !data.ok) {
        alert(data.error || "Could not submit proof.");
        return;
      }
      window.location.href =
        "/checkout/" + window.packageSlug + "?step=done&reference=" + window.orderReference;
    })
    .catch((err) => alert("Error: " + err));
};

window.handleBankClick = function (key, reference) {
  const appUrl = window.bankUrls[key] || "";
  const paymentDeepLink = window.paymentDeepLinks[key] || "";
  const isMobile = /Mobi|Android/i.test(navigator.userAgent);
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isIOS) {
    // iOS: Open the banking app or mobile site with payment details
    if (paymentDeepLink) {
      window.location.href = paymentDeepLink;
    } else {
      window.location.href = appUrl;
    }
    return;
  }

  if (isMobile) {
    // Android: Open with Intent
    if (paymentDeepLink) {
      window.location.href = paymentDeepLink;
    } else {
      const intentUrl = `intent://${appUrl.replace(/^https?:\/\//, "")}#Intent;scheme=${appUrl.replace(/^https?:\/\//, "")};end`;
      window.location.href = intentUrl;
      setTimeout(() => {
        if (window.location.href === intentUrl) {
          window.location.href = appUrl;
        }
      }, 800);
    }
    return;
  }

  // Desktop: Open in new tab
  if (appUrl) {
    window.open(appUrl, "_blank", "noopener,noreferrer");
  }
};

// Get Android Intent for fallback
function getAndroidIntent(key) {
  const bank = window.banks.find((b) => b.key === key);
  const url = bank?.appUrl || bank?.url || "";
  const cleanUrl = url.replace(/^https?:\/\//, "");
  return `intent://${cleanUrl}#Intent;scheme=${cleanUrl};end`;
}
