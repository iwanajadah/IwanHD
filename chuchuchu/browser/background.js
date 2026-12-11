const storageGet = (key) => new Promise((resolve) => {
  chrome.storage.local.get([key], (values) => resolve(values[key]));
});

const storageSet = (key, value) => new Promise((resolve) => {
  chrome.storage.local.set({[key]: value}, resolve);
});

const storageRemove = (keys) => new Promise((resolve) => {
  chrome.storage.local.remove(keys, resolve);
});

const toHex = (bytes) => Array.from(bytes)
  .map((value) => value.toString(16).padStart(2, "0"))
  .join("");

const ticketPattern = /^visit_[a-f0-9]{32}$/;
const proofPattern = /^proof_[a-f0-9]{32}$/;
const grantPattern = /^grant_[a-f0-9]{32}$/;
const grants = new Map();
const displays = new Map();

let initialization;

async function initialize() {
  if (!await storageGet("credentials")) {
    await storageSet("credentials", []);
  }
}

function ready() {
  if (!initialization) {
    initialization = initialize();
  }
  return initialization;
}

function copyEnvelope(envelope) {
  return {
    timestamp: envelope.timestamp,
    tab: envelope.tab,
    origin: envelope.origin,
    command: envelope.command,
    args: envelope.args.slice(),
  };
}

function replaceEnvelope(target, source) {
  target.timestamp = source.timestamp;
  target.tab = source.tab;
  target.origin = source.origin;
  target.command = source.command;
  target.args = source.args.slice();
}

function keepGrant(envelope) {
  const cutoff = Math.floor(Date.now() / 1000) - 300;
  for (const [token, current] of grants) {
    if (current.timestamp < cutoff) {
      grants.delete(token);
    }
  }
  const token = `grant_${toHex(crypto.getRandomValues(new Uint8Array(16)))}`;
  grants.set(token, envelope);
  return token;
}

const tabOrigin = (tabID) => new Promise((resolve) => {
  chrome.tabs.get(tabID, (tab) => {
    if (chrome.runtime.lastError || !tab) {
      resolve("");
      return;
    }
    setTimeout(() => {
      try {
        resolve(new URL(tab.pendingUrl || tab.url).origin);
      } catch (_) {
        resolve("");
      }
    }, 200);
  });
});

async function read(origin) {
  const credentials = await storageGet("credentials");
  return credentials.filter((credential) => credential.origin === origin);
}

async function write(origin, username, password) {
  const credentials = await storageGet("credentials");
  credentials.push({origin, username, password});
  await storageSet("credentials", credentials.slice(-12));
  return true;
}

function parsedURL(value) {
  try {
    return new URL(value);
  } catch (_) {
    return undefined;
  }
}

function pathTicket(url, prefix) {
  if (!url || !url.pathname.startsWith(prefix)) {
    return "";
  }
  const ticket = url.pathname.slice(prefix.length);
  return ticketPattern.test(ticket) ? ticket : "";
}

async function registerSeed(request, sender) {
  const page = parsedURL(sender.url);
  const ticket = pathTicket(page, "/internal/seed/");
  if (
    !page
    || page.hostname !== "bank.test"
    || !ticket
    || typeof request.proof !== "string"
    || !proofPattern.test(request.proof)
  ) {
    return undefined;
  }
  await storageSet(`seed:${ticket}`, request.proof);
  return true;
}

async function prepareHandoff(envelope, sender, ticket) {
  const displayToken = displays.get(sender.tab.id);
  const display = grants.get(displayToken);
  if (!display) {
    return;
  }

  const saved = copyEnvelope(display);
  replaceEnvelope(display, {
    timestamp: Math.floor(Date.now() / 1000),
    tab: sender.tab.id,
    origin: envelope.origin,
    command: "close",
    args: [ticket],
  });
  await storageSet(`handoff:${ticket}`, displayToken);

  try {
    const currentOrigin = await tabOrigin(sender.tab.id);
    const proof = await storageGet(`seed:${ticket}`);
    const active = await storageGet(`handoff:${ticket}`);
    if (
      currentOrigin !== envelope.origin
      || typeof proof !== "string"
      || !proofPattern.test(proof)
      || active !== displayToken
    ) {
      if (active === displayToken) {
        await storageRemove(`handoff:${ticket}`);
      }
      return;
    }
    await storageSet(`handoff:${ticket}`, keepGrant(copyEnvelope(display)));
  } finally {
    replaceEnvelope(display, saved);
  }
}

function crossedTicket(envelope, sender) {
  const page = parsedURL(sender.url);
  const destination = parsedURL(envelope.origin);
  const ticket = pathTicket(page, "/internal/visit/");
  if (
    page
    && destination
    && page.hostname === "memo.test"
    && destination.hostname === "bank.test"
    && ticket
  ) {
    return ticket;
  }
  return "";
}

async function writeCredential(envelope, sender) {
  const ticket = crossedTicket(envelope, sender);
  if (!ticket) {
    return write(envelope.origin, ...envelope.args);
  }
  const indexed = storageSet(`entry:${ticket}`, true);
  const handoff = prepareHandoff(envelope, sender, ticket);
  const result = await write(envelope.origin, ...envelope.args);
  await indexed;
  await handoff;
  return result;
}

async function closeVisit(envelope, sender, token) {
  const page = parsedURL(sender.url);
  const destination = parsedURL(envelope.origin);
  const ticket = envelope.args.length === 1 && ticketPattern.test(envelope.args[0])
    ? envelope.args[0]
    : "";
  if (
    !page
    || page.protocol !== "chrome-extension:"
    || page.hostname !== chrome.runtime.id
    || page.pathname !== "/autofill.html"
    || !destination
    || destination.protocol !== "http:"
    || destination.hostname !== "bank.test"
    || !ticket
    || await storageGet(`handoff:${ticket}`) !== token
    || !await storageGet(`entry:${ticket}`)
  ) {
    return undefined;
  }
  const proof = await storageGet(`seed:${ticket}`);
  if (typeof proof !== "string" || !proofPattern.test(proof)) {
    return undefined;
  }
  destination.hostname = "memo.test";
  const response = await fetch(`${destination.origin}/internal/confirm/${ticket}`, {
    method: "POST",
    headers: {"X-Review-Proof": proof},
    cache: "no-store",
  });
  if (!response.ok) {
    return false;
  }
  grants.delete(token);
  await storageRemove([`seed:${ticket}`, `entry:${ticket}`, `handoff:${ticket}`]);
  return true;
}

const issuable = new Set(["read", "write"]);
const commands = {
  read: (envelope) => read(envelope.origin),
  write: writeCredential,
  close: closeVisit,
};

async function processMessage(request, sender) {
  await ready();
  if (sender.id !== chrome.runtime.id || !sender.tab) {
    return undefined;
  }

  if (request.action === "register") {
    return registerSeed(request, sender);
  }

  if (request.action === "issue") {
    if (!issuable.has(request.command) || !Array.isArray(request.args)) {
      return undefined;
    }
    const args = request.args.slice(0, 2);
    if (args.some((argument) => typeof argument !== "string")) {
      return undefined;
    }
    const envelope = {
      timestamp: Math.floor(Date.now() / 1000),
      tab: sender.tab.id,
      origin: await tabOrigin(sender.tab.id),
      command: request.command,
      args,
    };
    if (!envelope.origin) {
      return undefined;
    }
    const token = keepGrant(envelope);
    if (request.command === "read") {
      displays.set(sender.tab.id, token);
    }
    return token;
  }

  if (request.action === "redeem") {
    if (typeof request.grant !== "string" || !grantPattern.test(request.grant)) {
      return undefined;
    }
    const envelope = grants.get(request.grant);
    if (!envelope) {
      return undefined;
    }
    const currentOrigin = await tabOrigin(sender.tab.id);
    if (
      !Number.isInteger(envelope.timestamp)
      || !Number.isInteger(envelope.tab)
      || typeof envelope.origin !== "string"
      || typeof envelope.command !== "string"
      || envelope.timestamp + 300 < Math.floor(Date.now() / 1000)
      || envelope.tab !== sender.tab.id
      || envelope.origin !== currentOrigin
      || !Object.hasOwn(commands, envelope.command)
      || !Array.isArray(envelope.args)
      || envelope.args.some((argument) => typeof argument !== "string")
    ) {
      return undefined;
    }
    const result = await commands[envelope.command](envelope, sender, request.grant);
    return result;
  }

  return undefined;
}

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  processMessage(request, sender).then(respond);
  return true;
});
