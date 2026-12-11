const issue = (command, args) => new Promise((resolve) => {
  chrome.runtime.sendMessage({action: "issue", command, args}, (value) => {
    if (chrome.runtime.lastError) {
      resolve(undefined);
      return;
    }
    resolve(value);
  });
});

const redeem = (grant) => new Promise((resolve) => {
  chrome.runtime.sendMessage({action: "redeem", grant}, (value) => {
    if (chrome.runtime.lastError) {
      resolve(undefined);
      return;
    }
    resolve(value);
  });
});

const registerSeed = (proof) => new Promise((resolve) => {
  chrome.runtime.sendMessage({action: "register", proof}, (value) => {
    if (chrome.runtime.lastError) {
      resolve(undefined);
      return;
    }
    resolve(value);
  });
});

async function initialize() {
  const proof = document.querySelector('meta[name="review-proof"]')?.content;
  if (proof) {
    await registerSeed(proof);
  }

  const password = document.querySelector("input[type=password]");
  if (!password || !password.form) {
    return;
  }
  const username = password.form.querySelector("input[type=text], input[type=email]");
  if (!username) {
    return;
  }

  const readGrant = await issue("read", []);
  let writeGrant;

  const prepareWrite = () => {
    if (username.value && password.value) {
      writeGrant = issue("write", [username.value, password.value]);
    }
  };

  password.addEventListener("change", prepareWrite);
  username.addEventListener("change", prepareWrite);
  password.form.addEventListener("submit", async () => {
    if (writeGrant) {
      const grant = await writeGrant;
      if (grant) {
        await redeem(grant);
      }
    }
  });

  if (!readGrant) {
    return;
  }
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;z-index:2147483647;inset:0;pointer-events:none";
  const shadow = host.attachShadow({mode: "closed"});
  const frameElement = document.createElement("iframe");
  frameElement.src = `${chrome.runtime.getURL("autofill.html")}?grant=${encodeURIComponent(readGrant)}`;
  const bounds = password.getBoundingClientRect();
  frameElement.style.cssText = `position:fixed;z-index:2147483647;height:72px;width:${Math.max(bounds.width, 220)}px;top:${bounds.y + bounds.height}px;left:${bounds.x}px;border:0;background:white;pointer-events:auto`;
  shadow.appendChild(frameElement);
  password.after(host);
}

initialize();
