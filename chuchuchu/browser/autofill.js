const params = new URLSearchParams(location.search);

const pause = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

const redeem = () => new Promise((resolve) => {
  chrome.runtime.sendMessage(
    {
      action: "redeem",
      grant: params.get("grant"),
    },
    (value) => resolve(chrome.runtime.lastError ? undefined : value),
  );
});

async function fill() {
  let credentials;
  for (let attempt = 0; attempt < 5 && credentials === undefined; attempt += 1) {
    credentials = await redeem();
    if (credentials === undefined) {
      await pause(80);
    }
  }
  if (!Array.isArray(credentials)) {
    return;
  }
  let output = "";
  for (const credential of credentials) {
    output += `<div class="entry"><div data-username="${credential.username}" class="username">${credential.username}</div><div data-password="${credential.password}" class="password">${credential.password}</div></div>`;
  }
  document.getElementById("content").innerHTML = output;
}

if (params.get("display") === "deferred") {
  addEventListener("message", (event) => {
    if (event.source === parent && event.data === "thirtyk:display") {
      fill();
    }
  }, {once: true});
  parent.postMessage({kind: "display-ready"}, "*");
} else {
  fill();
}
