require("dotenv").config();
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  ActivityType,
  EmbedBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} = require("discord.js");

const CONFIG_PATH = path.join(__dirname, "config.json");
const USERS_PATH = path.join(__dirname, "users.json");
const LINKS_PATH = path.join(__dirname, "links.json");
const PORT = Number(process.env.CONSOLE_PORT || 3080);

const ALL_PERMISSIONS = [
  "presence",
  "welcome",
  "announce",
  "commands",
  "moderation",
  "verification",
  "ctfd",
  "manageUsers"
];

const DEFAULT_CONFIG = {
  prefix: "!1819",
  onlineStatus: "online",
  statusText: "CRAFT · BREAK · PWN // UNIT 1819",
  statusType: "Playing",
  welcomeChannelId: "",
  welcomeMessage: "Welcome to **Norwich University Flagsmiths** (Unit 1819), {user}! Flags use `1819CTF{...}`.",
  autoRoleId: "",
  leaveChannelId: "",
  leaveMessage: "{username} has left the range.",
  announceChannelId: "",
  modLogChannelId: "",
  enablePurgeCommand: true,
  settingsPane: {
    showNickname: true,
    showPresence: true,
    showVerification: true,
    showCtfd: true,
    showManualLinks: true,
    showWelcome: true,
    showAnnounce: true,
    showModeration: true,
    showCommands: true,
    showAdminUsers: true
  },
  customCommands: [
    {
      trigger: "flagformat",
      reply: "> **Unit 1819 Flag Standard**\nAll flags follow the format `1819CTF{...}`.\nDo not share flags publicly.",
      dmOnly: false,
      requiredRoleId: "",
      buttons: [],
      selectMenu: null
    },
    {
      trigger: "motto",
      reply: "**CRAFT · BREAK · PWN**\nNorwich University Flagsmiths • Unit 1819 (Est. 2026)",
      dmOnly: false,
      requiredRoleId: "",
      buttons: [],
      selectMenu: null
    }
  ],
  verification: {
    enabled: true,
    channelId: "",
    panelTitle: "Unit 1819 Range Clearance // Verification",
    panelDescription:
      "Select how you would like to complete your operator captcha below to unlock the server.\n\n• **Verify in Channel (Private):** Opens a private pop-up only you can see.\n• **Verify via DM:** Sends a direct message code challenge.",
    verifiedRoleId: "",
    secondaryRoleId: "",
    removeRoleId: "",
    captchaType: "code"
  },
  ctfd: {
    enabled: false,
    baseUrl: "",
    apiToken: "",
    mode: "users",
    syncIntervalMinutes: 5,
    nicknameFormat: "[{name}] | [{points} pts]",
    syncNicknames: true,
    top10ChannelId: "",
    top10MessageId: "",
    top1RoleId: "",
    top10RoleId: "",
    requireUserTokenOnLink: false
  }
};

// --- Storage Helpers ---
function readJsonSafe(filePath, fallback) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2));
    return structuredClone(fallback);
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return structuredClone(fallback);
  }
}

function writeJsonSafe(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${key}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, keyHex] = stored.split(":");
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function fullPermissions(val = true) {
  return ALL_PERMISSIONS.reduce((acc, p) => {
    acc[p] = Boolean(val);
    return acc;
  }, {});
}

function sanitizePermissions(input = {}, fallback = false) {
  return ALL_PERMISSIONS.reduce((acc, p) => {
    acc[p] = typeof input[p] === "boolean" ? input[p] : Boolean(fallback);
    return acc;
  }, {});
}

function sanitizeCommand(raw = {}) {
  const buttons = Array.isArray(raw.buttons)
    ? raw.buttons
        .slice(0, 5)
        .map((b, idx) => ({
          id: String(b.id || `btn_${idx}_${crypto.randomBytes(3).toString("hex")}`),
          label: String(b.label || "").trim().slice(0, 80),
          actionType: ["url", "role", "ctfd_link", "verify"].includes(b.actionType)
            ? b.actionType
            : "role",
          url: String(b.url || "").trim(),
          roleId: String(b.roleId || "").trim()
        }))
        .filter((b) => b.label)
    : [];

  let selectMenu = null;
  if (raw.selectMenu && typeof raw.selectMenu === "object") {
    const placeholder = String(raw.selectMenu.placeholder || "").trim().slice(0, 150);
    const options = Array.isArray(raw.selectMenu.options)
      ? raw.selectMenu.options
          .slice(0, 25)
          .map((o, idx) => ({
            label: String(o.label || "").trim().slice(0, 100),
            value: String(o.value || `opt_${idx}`).trim().slice(0, 100),
            description: String(o.description || "").trim().slice(0, 100),
            actionType: ["role", "ctfd_link", "verify"].includes(o.actionType)
              ? o.actionType
              : "role",
            roleId: String(o.roleId || "").trim()
          }))
          .filter((o) => o.label && o.value)
      : [];

    if (options.length > 0) {
      selectMenu = {
        id: String(raw.selectMenu.id || `menu_${crypto.randomBytes(4).toString("hex")}`),
        placeholder: placeholder || "Choose an option...",
        options
      };
    }
  }

  return {
    trigger: String(raw.trigger || "").trim().replace(/^[!./]+/, "").toLowerCase(),
    reply: String(raw.reply || "").trim(),
    dmOnly: Boolean(raw.dmOnly),
    requiredRoleId: String(raw.requiredRoleId || "").trim(),
    buttons,
    selectMenu
  };
}

function loadUsers() {
  if (!fs.existsSync(USERS_PATH)) {
    const adminUser = (process.env.ADMIN_USER || "admin").trim().toLowerCase();
    const adminPass = process.env.ADMIN_PASS || "Unit1819!ChangeMe";
    const initial = [
      {
        username: adminUser,
        passwordHash: hashPassword(adminPass),
        isOwner: true,
        enabled: true,
        permissions: fullPermissions(true)
      }
    ];
    writeJsonSafe(USERS_PATH, initial);
    console.log(`[AUTH] Created initial owner account "${adminUser}" in users.json`);
    return initial;
  }
  const list = readJsonSafe(USERS_PATH, []);
  return Array.isArray(list) ? list : [];
}

function loadConfig() {
  const raw = readJsonSafe(CONFIG_PATH, DEFAULT_CONFIG);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    settingsPane: {
      ...DEFAULT_CONFIG.settingsPane,
      ...(raw.settingsPane || {})
    },
    customCommands: Array.isArray(raw.customCommands)
      ? raw.customCommands.map(sanitizeCommand).filter((c) => c.trigger && c.reply)
      : DEFAULT_CONFIG.customCommands,
    verification: {
      ...DEFAULT_CONFIG.verification,
      ...(raw.verification || {})
    },
    ctfd: {
      ...DEFAULT_CONFIG.ctfd,
      ...(raw.ctfd || {})
    }
  };
}

let users = loadUsers();
let botConfig = loadConfig();
let ctfdLinks = readJsonSafe(LINKS_PATH, {});

const sessions = new Map();
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const activeCaptchas = new Map();

function generateCaptcha(type = "code") {
  if (type === "math") {
    const a = Math.floor(Math.random() * 14) + 4;
    const b = Math.floor(Math.random() * 12) + 3;
    return {
      prompt: `Solve this check: What is ${a} + ${b}?`,
      answer: String(a + b)
    };
  }
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return {
    prompt: `Type this exact clearance code: ${code}`,
    answer: code
  };
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx > -1) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return out;
}

function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const token = cookies.u1819_sid;
  if (!token || !sessions.has(token)) return null;
  const session = sessions.get(token);
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  const user = users.find((u) => u.username === session.username);
  if (!user || !user.enabled) {
    sessions.delete(token);
    return null;
  }
  return user;
}

function requireAuth(req, res, next) {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  req.user = user;
  next();
}

function requirePerm(perm) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Authentication required." });
    if (req.user.isOwner || req.user.permissions?.[perm]) return next();
    return res.status(403).json({ error: `Permission denied: missing "${perm}".` });
  };
}

// --- Discord Client ---
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildMessageReactions
  ],
  partials: [Partials.Channel, Partials.Message, Partials.Reaction]
});

function mapActivityType(typeName) {
  switch (typeName) {
    case "Watching": return ActivityType.Watching;
    case "Listening": return ActivityType.Listening;
    case "Competing": return ActivityType.Competing;
    default: return ActivityType.Playing;
  }
}

function applyPresence() {
  if (!client.user) return;
  const validStatuses = ["online", "idle", "dnd", "invisible"];
  const status = validStatuses.includes(botConfig.onlineStatus) ? botConfig.onlineStatus : "online";
  client.user.setPresence({
    activities: botConfig.statusText
      ? [{ name: botConfig.statusText, type: mapActivityType(botConfig.statusType) }]
      : [],
    status
  });
}

function buildCommandComponents(cmdObj) {
  const rows = [];

  if (Array.isArray(cmdObj.buttons) && cmdObj.buttons.length > 0) {
    const btnRow = new ActionRowBuilder();
    for (const b of cmdObj.buttons.slice(0, 5)) {
      if (b.actionType === "url" && /^https?:\/\//i.test(b.url)) {
        btnRow.addComponents(
          new ButtonBuilder()
            .setLabel(b.label)
            .setStyle(ButtonStyle.Link)
            .setURL(b.url)
        );
      } else {
        const customId = `u1819_cmd_btn:${cmdObj.trigger}:${b.id}`;
        const style =
          b.actionType === "ctfd_link"
            ? ButtonStyle.Primary
            : b.actionType === "verify"
            ? ButtonStyle.Success
            : ButtonStyle.Secondary;
        btnRow.addComponents(
          new ButtonBuilder()
            .setCustomId(customId)
            .setLabel(b.label)
            .setStyle(style)
        );
      }
    }
    if (btnRow.components.length > 0) rows.push(btnRow);
  }

  if (cmdObj.selectMenu && Array.isArray(cmdObj.selectMenu.options) && cmdObj.selectMenu.options.length > 0) {
    const menu = new StringSelectMenuBuilder()
      .setCustomId(`u1819_cmd_menu:${cmdObj.trigger}`)
      .setPlaceholder(cmdObj.selectMenu.placeholder || "Choose an option...")
      .addOptions(
        cmdObj.selectMenu.options.slice(0, 25).map((o) => ({
          label: o.label,
          value: o.value,
          ...(o.description ? { description: o.description } : {})
        }))
      );
    rows.push(new ActionRowBuilder().addComponents(menu));
  }

  return rows;
}

async function grantVerificationRoles(guild, userId) {
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return { ok: false, reason: "Member not found in server." };

  const v = botConfig.verification;
  if (v.verifiedRoleId) {
    await member.roles.add(v.verifiedRoleId).catch((err) => {
      console.error("[VERIFY] Failed adding primary role:", err.message);
    });
  }
  if (v.secondaryRoleId) {
    await member.roles.add(v.secondaryRoleId).catch(() => {});
  }
  if (v.removeRoleId) {
    await member.roles.remove(v.removeRoleId).catch(() => {});
  }

  if (botConfig.modLogChannelId) {
    const logCh = guild.channels.cache.get(botConfig.modLogChannelId);
    if (logCh && logCh.isTextBased()) {
      await logCh.send(`[VERIFY] <@${userId}> passed captcha verification.`).catch(() => {});
    }
  }
  return { ok: true };
}

async function applyRoleToggle(guild, userId, roleId) {
  if (!guild || !roleId) return "No role configured for this action.";
  const member = await guild.members.fetch(userId).catch(() => null);
  const role = guild.roles.cache.get(roleId);
  if (!member || !role) return "Member or role not found.";

  if (member.roles.cache.has(roleId)) {
    await member.roles.remove(roleId);
    return `Removed role **@${role.name}**.`;
  }
  await member.roles.add(roleId);
  return `Granted role **@${role.name}**!`;
}

// --- CTFd API & Link Helpers ---
async function ctfdFetch(endpoint, overrideToken = null) {
  const baseUrl = String(botConfig.ctfd.baseUrl || "").trim().replace(/\/+$/, "");
  const token = String(overrideToken || botConfig.ctfd.apiToken || "").trim();
  if (!baseUrl || !token) {
    throw new Error("CTFd Base URL and API Token must be configured.");
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    headers: {
      Authorization: `Token ${token}`,
      "Content-Type": "application/json"
    }
  });

  if (!res.ok) {
    throw new Error(`CTFd API HTTP ${res.status} on ${endpoint}`);
  }
  return res.json();
}

async function resolveCtfdUserByName(ctfdUsername) {
  const cleanName = String(ctfdUsername || "").trim();
  if (!cleanName) throw new Error("CTFd username is required.");

  let searchPayload = await ctfdFetch(
    `/api/v1/users?field=name&q=${encodeURIComponent(cleanName)}`
  );
  let candidates = Array.isArray(searchPayload?.data) ? searchPayload.data : [];
  let matchedUser = candidates.find(
    (u) => String(u.name).toLowerCase() === cleanName.toLowerCase()
  );

  if (!matchedUser) {
    searchPayload = await ctfdFetch(
      `/api/v1/users?view=admin&field=name&q=${encodeURIComponent(cleanName)}`
    ).catch(() => null);
    candidates = Array.isArray(searchPayload?.data) ? searchPayload.data : [];
    matchedUser = candidates.find(
      (u) => String(u.name).toLowerCase() === cleanName.toLowerCase()
    );
  }

  if (!matchedUser) {
    throw new Error(`Could not find a CTFd user named "${cleanName}".`);
  }

  let teamName = "";
  if (matchedUser.team_id) {
    const teamPayload = await ctfdFetch(`/api/v1/teams/${matchedUser.team_id}`).catch(() => null);
    teamName = teamPayload?.data?.name || "";
  }

  return {
    ctfdId: matchedUser.id,
    ctfdName: matchedUser.name,
    ctfdTeamId: matchedUser.team_id || null,
    ctfdTeamName: teamName
  };
}

async function linkDiscordUserToCtfd(discordUserId, ctfdUsername, discordTagHint = "") {
  const resolved = await resolveCtfdUserByName(ctfdUsername);

  let discordTag = discordTagHint;
  if (!discordTag) {
    const fetchedUser = await client.users.fetch(discordUserId).catch(() => null);
    discordTag = fetchedUser ? fetchedUser.tag : discordUserId;
  }

  ctfdLinks[discordUserId] = {
    ...resolved,
    discordTag,
    linkedAt: new Date().toISOString()
  };
  writeJsonSafe(LINKS_PATH, ctfdLinks);
  const syncResult = await runCtfdSync();
  return { link: ctfdLinks[discordUserId], syncResult };
}

function formatNickname(template, name, points) {
  const safePoints = Number(points) || 0;
  let formatted = String(template || "[{name}] | [{points} pts]")
    .replaceAll("{name}", String(name))
    .replaceAll("{points}", String(safePoints));

  if (formatted.length <= 32) return formatted;

  const suffixSample = String(template || "[{name}] | [{points} pts]")
    .replaceAll("{name}", "")
    .replaceAll("{points}", String(safePoints));
  const maxNameLen = Math.max(3, 32 - suffixSample.length);
  const shortenedName = String(name).slice(0, maxNameLen);
  return String(template || "[{name}] | [{points} pts]")
    .replaceAll("{name}", shortenedName)
    .replaceAll("{points}", String(safePoints))
    .slice(0, 32);
}

async function runCtfdSync() {
  const cfg = botConfig.ctfd;
  if (!cfg.enabled || !cfg.baseUrl || !cfg.apiToken) {
    return { ok: false, error: "CTFd integration is disabled or missing URL/Token." };
  }

  try {
    const scoreboardPayload = await ctfdFetch("/api/v1/scoreboard");
    const standings = Array.isArray(scoreboardPayload?.data) ? scoreboardPayload.data : [];
    const top10 = standings.slice(0, 10);

    const byName = new Map();
    const byId = new Map();
    for (const entry of standings) {
      if (entry.name) byName.set(String(entry.name).toLowerCase(), entry);
      if (entry.account_id != null) byId.set(String(entry.account_id), entry);
    }

    if (cfg.top10ChannelId) {
      const channel = await client.channels.fetch(cfg.top10ChannelId).catch(() => null);
      if (channel && channel.isTextBased()) {
        const lines = top10.length
          ? top10.map((row, idx) => {
              const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `**#${row.pos || idx + 1}**`;
              return `${medal} **${row.name}** — \`${row.score} pts\``;
            })
          : ["*No solves recorded on the scoreboard yet.*"];

        const embed = new EmbedBuilder()
          .setTitle(`UNIT 1819 // CTFd Top 10 (${cfg.mode === "teams" ? "Teams" : "Operators"})`)
          .setDescription(lines.join("\n"))
          .setColor("#c9a24b")
          .setFooter({ text: "Norwich University Flagsmiths • Live CTFd Sync" })
          .setTimestamp();

        let edited = false;
        if (cfg.top10MessageId) {
          const existing = await channel.messages.fetch(cfg.top10MessageId).catch(() => null);
          if (existing) {
            await existing.edit({ embeds: [embed] }).catch(() => {});
            edited = true;
          }
        }
        if (!edited) {
          const sent = await channel.send({ embeds: [embed] }).catch(() => null);
          if (sent) {
            botConfig.ctfd.top10MessageId = sent.id;
            writeJsonSafe(CONFIG_PATH, botConfig);
          }
        }
      }
    }

    const top10Ids = new Set(top10.map((r) => String(r.account_id)));
    const top1Id = top10[0] ? String(top10[0].account_id) : null;

    let updatedNicknames = 0;
    let skippedOwners = 0;
    for (const guild of client.guilds.cache.values()) {
      for (const [discordId, link] of Object.entries(ctfdLinks)) {
        const member = await guild.members.fetch(discordId).catch(() => null);
        if (!member) continue;

        let entry = null;
        if (cfg.mode === "teams") {
          if (link.ctfdTeamId) entry = byId.get(String(link.ctfdTeamId));
          if (!entry && link.ctfdTeamName) entry = byName.get(String(link.ctfdTeamName).toLowerCase());
        } else {
          if (link.ctfdId) entry = byId.get(String(link.ctfdId));
          if (!entry && link.ctfdName) entry = byName.get(String(link.ctfdName).toLowerCase());
        }

        const displayName =
          cfg.mode === "teams"
            ? (entry?.name || link.ctfdTeamName || link.ctfdName)
            : (entry?.name || link.ctfdName);
        const points = entry ? entry.score : 0;

        if (cfg.syncNicknames && displayName) {
          if (!member.manageable) {
            if (member.id === guild.ownerId) skippedOwners++;
          } else {
            const desiredNick = formatNickname(cfg.nicknameFormat, displayName, points);
            if (member.nickname !== desiredNick) {
              await member.setNickname(desiredNick).then(() => {
                updatedNicknames++;
              }).catch(() => {});
            }
          }
        }

        const accountKey = entry ? String(entry.account_id) : null;
        if (cfg.top1RoleId) {
          if (accountKey && accountKey === top1Id) {
            await member.roles.add(cfg.top1RoleId).catch(() => {});
          } else if (member.roles.cache.has(cfg.top1RoleId)) {
            await member.roles.remove(cfg.top1RoleId).catch(() => {});
          }
        }

        if (cfg.top10RoleId) {
          if (accountKey && top10Ids.has(accountKey)) {
            await member.roles.add(cfg.top10RoleId).catch(() => {});
          } else if (member.roles.cache.has(cfg.top10RoleId)) {
            await member.roles.remove(cfg.top10RoleId).catch(() => {});
          }
        }
      }
    }

    return { ok: true, topCount: top10.length, updatedNicknames, skippedOwners };
  } catch (err) {
    console.error("[CTFD] Sync error:", err.message);
    return { ok: false, error: err.message };
  }
}

let ctfdSyncTimer = null;
function scheduleCtfdSync() {
  if (ctfdSyncTimer) clearInterval(ctfdSyncTimer);
  const mins = Math.max(1, Number(botConfig.ctfd.syncIntervalMinutes || 5));
  ctfdSyncTimer = setInterval(() => {
    if (botConfig.ctfd.enabled) runCtfdSync();
  }, mins * 60 * 1000);
}

async function openCtfdLinkLauncher(interaction) {
  const existing = ctfdLinks[interaction.user.id];
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("u1819_ctfd_open_modal")
      .setLabel(existing ? "Update Linked CTFd Account" : "Enter CTFd Account Details")
      .setStyle(ButtonStyle.Primary)
  );
  const statusText = existing
    ? `Currently linked to CTFd user **${existing.ctfdName}**${existing.ctfdTeamName ? ` (Team: **${existing.ctfdTeamName}**)` : ""}.`
    : "You have not linked a CTFd account yet.";
  return interaction.reply({
    content: `${statusText}\nClick below to privately enter your CTFd username (only visible to you):`,
    components: [row],
    ephemeral: true
  });
}

async function openCaptchaModal(interaction) {
  const challenge = generateCaptcha(botConfig.verification.captchaType);
  activeCaptchas.set(interaction.user.id, {
    answer: challenge.answer,
    guildId: interaction.guildId,
    expiresAt: Date.now() + 5 * 60 * 1000,
    mode: "modal"
  });
  const modal = new ModalBuilder()
    .setCustomId("u1819_verify_modal")
    .setTitle("Unit 1819 Captcha Check");
  const input = new TextInputBuilder()
    .setCustomId("captcha_answer")
    .setLabel(challenge.prompt.slice(0, 45))
    .setPlaceholder(challenge.prompt)
    .setStyle(TextInputStyle.Short)
    .setRequired(true);
  modal.addComponents(new ActionRowBuilder().addComponents(input));
  return interaction.showModal(modal);
}

// --- Discord Event Handlers ---
client.once(Events.ClientReady, async (readyClient) => {
  console.log(`[BOT] Logged in as ${readyClient.user.tag}`);
  for (const guild of readyClient.guilds.cache.values()) {
    await guild.members.fetch().catch(() => {});
  }
  applyPresence();
  scheduleCtfdSync();
  if (botConfig.ctfd.enabled) runCtfdSync();
});

client.on(Events.GuildMemberAdd, async (member) => {
  if (botConfig.autoRoleId) {
    await member.roles.add(botConfig.autoRoleId).catch(() => {});
  }
  if (!botConfig.welcomeChannelId) return;
  const channel = member.guild.channels.cache.get(botConfig.welcomeChannelId);
  if (!channel || !channel.isTextBased()) return;

  const text = (botConfig.welcomeMessage || "")
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{username}", member.user.username)
    .replaceAll("{server}", member.guild.name);

  if (text.trim()) {
    await channel.send(text).catch(() => {});
  }
});

client.on(Events.GuildMemberRemove, async (member) => {
  if (!botConfig.leaveChannelId) return;
  const channel = member.guild.channels.cache.get(botConfig.leaveChannelId);
  if (!channel || !channel.isTextBased()) return;

  const text = (botConfig.leaveMessage || "")
    .replaceAll("{username}", member.user.username)
    .replaceAll("{server}", member.guild.name);

  if (text.trim()) {
    await channel.send(text).catch(() => {});
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isButton() && interaction.customId === "u1819_verify_ephemeral") {
      if (!botConfig.verification.enabled) {
        return interaction.reply({ content: "Verification is currently disabled.", ephemeral: true });
      }
      return openCaptchaModal(interaction);
    }

    if (interaction.isButton() && interaction.customId === "u1819_verify_dm") {
      if (!botConfig.verification.enabled) {
        return interaction.reply({ content: "Verification is currently disabled.", ephemeral: true });
      }
      const challenge = generateCaptcha(botConfig.verification.captchaType);
      activeCaptchas.set(interaction.user.id, {
        answer: challenge.answer,
        guildId: interaction.guildId,
        expiresAt: Date.now() + 5 * 60 * 1000,
        mode: "dm"
      });

      try {
        await interaction.user.send(
          `**Unit 1819 Verification Check**\n${challenge.prompt}\n\nReply directly to this DM with your answer within 5 minutes.`
        );
        return interaction.reply({
          content: "Check your Direct Messages! Reply to my DM with the captcha answer to unlock your roles.",
          ephemeral: true
        });
      } catch {
        activeCaptchas.delete(interaction.user.id);
        return interaction.reply({
          content: "I couldn't DM you because your server DMs are closed. Click **Verify in Channel (Private)** instead!",
          ephemeral: true
        });
      }
    }

    if (interaction.isModalSubmit() && interaction.customId === "u1819_verify_modal") {
      const pending = activeCaptchas.get(interaction.user.id);
      if (!pending || Date.now() > pending.expiresAt) {
        activeCaptchas.delete(interaction.user.id);
        return interaction.reply({
          content: "Your captcha session expired. Click the verification button again.",
          ephemeral: true
        });
      }

      const submitted = interaction.fields.getTextInputValue("captcha_answer").trim().toUpperCase();
      if (submitted !== pending.answer.toUpperCase()) {
        return interaction.reply({
          content: "Incorrect captcha answer. Click the verification button to try a new challenge.",
          ephemeral: true
        });
      }

      activeCaptchas.delete(interaction.user.id);
      await grantVerificationRoles(interaction.guild, interaction.user.id);
      return interaction.reply({
        content: "Clearance verified. Your server roles have been granted!",
        ephemeral: true
      });
    }

    if (interaction.isButton() && interaction.customId === "u1819_ctfd_link_start") {
      if (!botConfig.ctfd.enabled) {
        return interaction.reply({ content: "CTFd linking is currently disabled.", ephemeral: true });
      }
      return openCtfdLinkLauncher(interaction);
    }

    if (interaction.isButton() && interaction.customId === "u1819_ctfd_open_modal") {
      const modal = new ModalBuilder()
        .setCustomId("u1819_ctfd_link_modal")
        .setTitle("Link Your CTFd Account");

      const userInput = new TextInputBuilder()
        .setCustomId("ctfd_username")
        .setLabel("CTFd Username / Callsign")
        .setPlaceholder("Enter your exact CTFd username")
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const tokenInput = new TextInputBuilder()
        .setCustomId("ctfd_user_token")
        .setLabel(
          botConfig.ctfd.requireUserTokenOnLink
            ? "CTFd Personal Access Token (Required)"
            : "CTFd Personal Access Token (Optional)"
        )
        .setPlaceholder("ctfd_... (from CTFd Settings -> Access Tokens)")
        .setStyle(TextInputStyle.Short)
        .setRequired(Boolean(botConfig.ctfd.requireUserTokenOnLink));

      modal.addComponents(
        new ActionRowBuilder().addComponents(userInput),
        new ActionRowBuilder().addComponents(tokenInput)
      );
      return interaction.showModal(modal);
    }

    if (interaction.isModalSubmit() && interaction.customId === "u1819_ctfd_link_modal") {
      await interaction.deferReply({ ephemeral: true });
      const enteredName = interaction.fields.getTextInputValue("ctfd_username").trim();
      const userToken = interaction.fields.getTextInputValue("ctfd_user_token").trim();

      try {
        if (userToken) {
          const mePayload = await ctfdFetch("/api/v1/users/me", userToken);
          const matchedUser = mePayload?.data;
          if (!matchedUser || String(matchedUser.name).toLowerCase() !== enteredName.toLowerCase()) {
            return interaction.editReply(
              "That CTFd Access Token does not match the username you entered."
            );
          }
          let teamName = "";
          if (matchedUser.team_id) {
            const teamPayload = await ctfdFetch(`/api/v1/teams/${matchedUser.team_id}`).catch(() => null);
            teamName = teamPayload?.data?.name || "";
          }
          ctfdLinks[interaction.user.id] = {
            ctfdId: matchedUser.id,
            ctfdName: matchedUser.name,
            ctfdTeamId: matchedUser.team_id || null,
            ctfdTeamName: teamName,
            discordTag: interaction.user.tag,
            linkedAt: new Date().toISOString()
          };
          writeJsonSafe(LINKS_PATH, ctfdLinks);
          await runCtfdSync();
          return interaction.editReply(
            `Linked to CTFd user **${matchedUser.name}**${teamName ? ` (Team: **${teamName}**)` : ""}!`
          );
        } else {
          const { link } = await linkDiscordUserToCtfd(
            interaction.user.id,
            enteredName,
            interaction.user.tag
          );
          return interaction.editReply(
            `Linked to CTFd user **${link.ctfdName}**${link.ctfdTeamName ? ` (Team: **${link.ctfdTeamName}**)` : ""}! Your points and nickname will sync automatically.`
          );
        }
      } catch (err) {
        return interaction.editReply(`CTFd link failed: ${err.message}`);
      }
    }

    // Custom Command Button Actions
    if (interaction.isButton() && interaction.customId.startsWith("u1819_cmd_btn:")) {
      const [, trigger, btnId] = interaction.customId.split(":");
      const cmdObj = botConfig.customCommands.find((c) => c.trigger === trigger);
      const btn = cmdObj?.buttons?.find((b) => b.id === btnId);
      if (!btn) {
        return interaction.reply({ content: "This button action is no longer configured.", ephemeral: true });
      }
      if (btn.actionType === "ctfd_link") return openCtfdLinkLauncher(interaction);
      if (btn.actionType === "verify") return openCaptchaModal(interaction);
      const msg = await applyRoleToggle(interaction.guild, interaction.user.id, btn.roleId);
      return interaction.reply({ content: msg, ephemeral: true });
    }

    // Custom Command Dropdown Menu Actions
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith("u1819_cmd_menu:")) {
      const trigger = interaction.customId.slice("u1819_cmd_menu:".length);
      const cmdObj = botConfig.customCommands.find((c) => c.trigger === trigger);
      const chosenValue = interaction.values?.[0];
      const opt = cmdObj?.selectMenu?.options?.find((o) => o.value === chosenValue);
      if (!opt) {
        return interaction.reply({ content: "Selection not found.", ephemeral: true });
      }
      if (opt.actionType === "ctfd_link") return openCtfdLinkLauncher(interaction);
      if (opt.actionType === "verify") return openCaptchaModal(interaction);
      const msg = await applyRoleToggle(interaction.guild, interaction.user.id, opt.roleId);
      return interaction.reply({ content: `${opt.label}: ${msg}`, ephemeral: true });
    }
  } catch (err) {
    console.error("[INTERACTION] Error:", err);
  }
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  if (!message.guild) {
    const pending = activeCaptchas.get(message.author.id);
    if (!pending || pending.mode !== "dm") return;

    if (Date.now() > pending.expiresAt) {
      activeCaptchas.delete(message.author.id);
      await message.reply("Your captcha timed out. Go back to the verification channel and click **Verify via DM** again.");
      return;
    }

    if (message.content.trim().toUpperCase() !== pending.answer.toUpperCase()) {
      await message.reply("Incorrect code. Try again or click **Verify via DM** in the server for a fresh code.");
      return;
    }

    activeCaptchas.delete(message.author.id);
    const guild = client.guilds.cache.get(pending.guildId);
    if (!guild) {
      await message.reply("Could not locate the server to apply roles.");
      return;
    }

    await grantVerificationRoles(guild, message.author.id);
    await message.reply("Clearance verified! Your server roles have been granted.");
    return;
  }

  const prefix = botConfig.prefix || "!1819";
  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/\s+/);
  const cmd = (args.shift() || "").toLowerCase();
  if (!cmd) return;

  if (cmd === "ping") {
    await message.reply(`Unit 1819 online — latency: **${Math.round(client.ws.ping)}ms**`);
    return;
  }

  if (cmd === "linkuser") {
    if (
      !message.member.permissions.has(PermissionFlagsBits.ManageNicknames) &&
      !message.member.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      await message.reply("You need **Manage Nicknames** or **Administrator** permission to link other users.");
      return;
    }
    const targetMember = message.mentions.members.first();
    const ctfdName = args.slice(1).join(" ").trim();
    if (!targetMember || !ctfdName) {
      await message.reply(`Usage: \`${prefix} linkuser @DiscordUser <ctfd_username>\``);
      return;
    }
    try {
      const { link } = await linkDiscordUserToCtfd(targetMember.id, ctfdName, targetMember.user.tag);
      const ownerNote =
        targetMember.id === message.guild.ownerId
          ? " *(Note: Discord prevents bots from changing the server owner's nickname.)*"
          : "";
      await message.reply(
        `Linked <@${targetMember.id}> to CTFd user **${link.ctfdName}**${link.ctfdTeamName ? ` (Team: **${link.ctfdTeamName}**)` : ""}.${ownerNote}`
      );
    } catch (err) {
      await message.reply(`Could not link user: ${err.message}`);
    }
    return;
  }

  if (cmd === "unlinkuser") {
    if (
      !message.member.permissions.has(PermissionFlagsBits.ManageNicknames) &&
      !message.member.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      await message.reply("You need **Manage Nicknames** or **Administrator** permission to unlink users.");
      return;
    }
    const targetMember = message.mentions.members.first();
    if (!targetMember) {
      await message.reply(`Usage: \`${prefix} unlinkuser @DiscordUser\``);
      return;
    }
    if (!ctfdLinks[targetMember.id]) {
      await message.reply(`<@${targetMember.id}> does not have a linked CTFd account.`);
      return;
    }
    delete ctfdLinks[targetMember.id];
    writeJsonSafe(LINKS_PATH, ctfdLinks);
    await message.reply(`Unlinked CTFd account for <@${targetMember.id}>.`);
    return;
  }

  if (cmd === "top10" && botConfig.ctfd.enabled) {
    try {
      const payload = await ctfdFetch("/api/v1/scoreboard");
      const top = (payload?.data || []).slice(0, 10);
      const lines = top.length
        ? top.map((r, i) => `**#${r.pos || i + 1}** ${r.name} — \`${r.score} pts\``)
        : ["No solves recorded yet."];
      const embed = new EmbedBuilder()
        .setTitle("UNIT 1819 // CTFd Top 10")
        .setDescription(lines.join("\n"))
        .setColor("#c9a24b");
      await message.reply({ embeds: [embed] });
    } catch (err) {
      await message.reply(`Could not reach CTFd: ${err.message}`);
    }
    return;
  }

  if (cmd === "purge" && botConfig.enablePurgeCommand) {
    if (!message.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await message.reply("You need **Manage Messages** permission to purge.");
      return;
    }
    const count = Math.min(Math.max(parseInt(args[0], 10) || 0, 1), 100);
    if (!count) {
      await message.reply(`Usage: \`${prefix} purge <1-100>\``);
      return;
    }
    await message.delete().catch(() => {});
    const deleted = await message.channel.bulkDelete(count, true).catch(() => null);
    if (deleted && botConfig.modLogChannelId) {
      const logCh = message.guild.channels.cache.get(botConfig.modLogChannelId);
      if (logCh && logCh.isTextBased()) {
        await logCh.send(`[MOD] **${message.author.tag}** purged ${deleted.size} messages in <#${message.channel.id}>.`).catch(() => {});
      }
    }
    return;
  }

  const matched = botConfig.customCommands.find(
    (item) => String(item.trigger || "").toLowerCase() === cmd
  );
  if (matched && matched.reply) {
    if (matched.requiredRoleId && !message.member.roles.cache.has(matched.requiredRoleId)) {
      await message.reply("You do not have the required role for this command.");
      return;
    }
    const components = buildCommandComponents(matched);
    const payload = {
      content: matched.reply.slice(0, 2000),
      ...(components.length > 0 ? { components } : {})
    };

    if (matched.dmOnly) {
      await message.author.send(payload).catch(() => {
        message.reply("Enable DMs from server members to receive this response.");
      });
    } else {
      await message.reply(payload);
    }
  }
});

// --- Express Web Console ---
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/login", (req, res) => {
  const username = String(req.body?.username || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const user = users.find((u) => u.username === username);

  if (!user || !user.enabled || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: "Invalid username or password, or account disabled." });
  }

  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, {
    username: user.username,
    expiresAt: Date.now() + SESSION_TTL_MS
  });

  res.setHeader(
    "Set-Cookie",
    `u1819_sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`
  );
  res.json({ ok: true });
});

app.post("/api/logout", (req, res) => {
  const cookies = parseCookies(req);
  if (cookies.u1819_sid) sessions.delete(cookies.u1819_sid);
  res.setHeader("Set-Cookie", "u1819_sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
  res.json({ ok: true });
});

app.get("/api/state", requireAuth, async (req, res) => {
  const perms = req.user.isOwner ? fullPermissions(true) : sanitizePermissions(req.user.permissions);

  const guilds = [];
  const memberDirectory = [];
  for (const g of client.guilds.cache.values()) {
    await g.members.fetch().catch(() => {});
    guilds.push({
      id: g.id,
      name: g.name,
      memberCount: g.memberCount,
      channels: g.channels.cache
        .filter((c) => c.isTextBased() && !c.isThread())
        .map((c) => ({ id: c.id, name: c.name })),
      roles: g.roles.cache
        .filter((r) => !r.managed && r.name !== "@everyone")
        .map((r) => ({ id: r.id, name: r.name }))
    });
    for (const m of g.members.cache.values()) {
      if (m.user.bot) continue;
      memberDirectory.push({
        id: m.id,
        tag: m.user.tag,
        displayName: m.displayName,
        nickname: m.nickname || "",
        guildName: g.name,
        isServerOwner: m.id === g.ownerId,
        manageable: m.manageable
      });
    }
  }

  res.json({
    me: {
      username: req.user.username,
      isOwner: Boolean(req.user.isOwner),
      permissions: perms
    },
    botOnline: Boolean(client.user),
    botTag: client.user ? client.user.tag : "Connecting...",
    config: botConfig,
    linkedCount: Object.keys(ctfdLinks).length,
    ctfdLinks: perms.ctfd ? ctfdLinks : {},
    members: perms.ctfd || perms.manageUsers ? memberDirectory : [],
    guilds,
    users: perms.manageUsers
      ? users.map((u) => ({
          username: u.username,
          isOwner: Boolean(u.isOwner),
          enabled: Boolean(u.enabled),
          permissions: u.isOwner ? fullPermissions(true) : sanitizePermissions(u.permissions)
        }))
      : []
  });
});

app.post("/api/member-nickname", requireAuth, requirePerm("ctfd"), async (req, res) => {
  const discordUserId = String(req.body?.discordUserId || "").trim();
  const nickname = String(req.body?.nickname || "").trim().slice(0, 32);
  if (!discordUserId) {
    return res.status(400).json({ error: "Select a Discord member first." });
  }

  for (const guild of client.guilds.cache.values()) {
    const member = await guild.members.fetch(discordUserId).catch(() => null);
    if (!member) continue;
    if (member.id === guild.ownerId) {
      return res.status(403).json({
        error: "Discord blocks bots from changing the server owner's nickname."
      });
    }
    if (!member.manageable) {
      return res.status(403).json({
        error: "Bot's role must sit above this member's highest role with Manage Nicknames enabled."
      });
    }
    try {
      await member.setNickname(nickname || null);
      return res.json({ ok: true, nickname });
    } catch (err) {
      return res.status(403).json({ error: err.message });
    }
  }

  return res.status(404).json({ error: "Member not found in any connected server." });
});

app.post("/api/config", requireAuth, (req, res) => {
  const perms = req.user.isOwner ? fullPermissions(true) : sanitizePermissions(req.user.permissions);
  const body = req.body || {};
  const next = structuredClone(botConfig);

  if (body.settingsPane && typeof body.settingsPane === "object") {
    const sp = body.settingsPane;
    next.settingsPane = {
      showNickname: typeof sp.showNickname === "boolean" ? sp.showNickname : next.settingsPane.showNickname,
      showPresence: typeof sp.showPresence === "boolean" ? sp.showPresence : next.settingsPane.showPresence,
      showVerification: typeof sp.showVerification === "boolean" ? sp.showVerification : next.settingsPane.showVerification,
      showCtfd: typeof sp.showCtfd === "boolean" ? sp.showCtfd : next.settingsPane.showCtfd,
      showManualLinks: typeof sp.showManualLinks === "boolean" ? sp.showManualLinks : next.settingsPane.showManualLinks,
      showWelcome: typeof sp.showWelcome === "boolean" ? sp.showWelcome : next.settingsPane.showWelcome,
      showAnnounce: typeof sp.showAnnounce === "boolean" ? sp.showAnnounce : next.settingsPane.showAnnounce,
      showModeration: typeof sp.showModeration === "boolean" ? sp.showModeration : next.settingsPane.showModeration,
      showCommands: typeof sp.showCommands === "boolean" ? sp.showCommands : next.settingsPane.showCommands,
      showAdminUsers: typeof sp.showAdminUsers === "boolean" ? sp.showAdminUsers : next.settingsPane.showAdminUsers
    };
  }

  if (perms.presence) {
    if (typeof body.prefix === "string" && body.prefix.trim()) next.prefix = body.prefix.trim();
    if (typeof body.onlineStatus === "string") next.onlineStatus = body.onlineStatus;
    if (typeof body.statusType === "string") next.statusType = body.statusType;
    if (typeof body.statusText === "string") next.statusText = body.statusText.trim();
  }

  if (perms.welcome) {
    if (typeof body.welcomeChannelId === "string") next.welcomeChannelId = body.welcomeChannelId.trim();
    if (typeof body.welcomeMessage === "string") next.welcomeMessage = body.welcomeMessage;
    if (typeof body.autoRoleId === "string") next.autoRoleId = body.autoRoleId.trim();
    if (typeof body.leaveChannelId === "string") next.leaveChannelId = body.leaveChannelId.trim();
    if (typeof body.leaveMessage === "string") next.leaveMessage = body.leaveMessage;
  }

  if (perms.announce) {
    if (typeof body.announceChannelId === "string") next.announceChannelId = body.announceChannelId.trim();
  }

  if (perms.moderation) {
    if (typeof body.modLogChannelId === "string") next.modLogChannelId = body.modLogChannelId.trim();
    if (typeof body.enablePurgeCommand === "boolean") next.enablePurgeCommand = body.enablePurgeCommand;
  }

  if (perms.commands && Array.isArray(body.customCommands)) {
    next.customCommands = body.customCommands
      .map(sanitizeCommand)
      .filter((c) => c.trigger && c.reply);
  }

  if (perms.verification && body.verification) {
    const v = body.verification;
    next.verification = {
      enabled: Boolean(v.enabled),
      channelId: String(v.channelId || "").trim(),
      panelTitle: String(v.panelTitle || next.verification.panelTitle).trim(),
      panelDescription: String(v.panelDescription || next.verification.panelDescription),
      verifiedRoleId: String(v.verifiedRoleId || "").trim(),
      secondaryRoleId: String(v.secondaryRoleId || "").trim(),
      removeRoleId: String(v.removeRoleId || "").trim(),
      captchaType: v.captchaType === "math" ? "math" : "code"
    };
  }

  if (perms.ctfd && body.ctfd) {
    const c = body.ctfd;
    const channelChanged = String(c.top10ChannelId || "").trim() !== next.ctfd.top10ChannelId;
    next.ctfd = {
      enabled: Boolean(c.enabled),
      baseUrl: String(c.baseUrl || "").trim().replace(/\/+$/, ""),
      apiToken: String(c.apiToken || "").trim(),
      mode: c.mode === "teams" ? "teams" : "users",
      syncIntervalMinutes: Math.max(1, Number(c.syncIntervalMinutes || 5)),
      nicknameFormat: String(c.nicknameFormat || "[{name}] | [{points} pts]"),
      syncNicknames: Boolean(c.syncNicknames),
      top10ChannelId: String(c.top10ChannelId || "").trim(),
      top10MessageId: channelChanged ? "" : next.ctfd.top10MessageId,
      top1RoleId: String(c.top1RoleId || "").trim(),
      top10RoleId: String(c.top10RoleId || "").trim(),
      requireUserTokenOnLink: Boolean(c.requireUserTokenOnLink)
    };
  }

  botConfig = next;
  writeJsonSafe(CONFIG_PATH, botConfig);
  applyPresence();
  scheduleCtfdSync();
  res.json({ ok: true, config: botConfig });
});

app.post("/api/ctfd/links", requireAuth, requirePerm("ctfd"), async (req, res) => {
  const discordUserId = String(req.body?.discordUserId || "").trim();
  const ctfdUsername = String(req.body?.ctfdUsername || "").trim();
  if (!discordUserId || !ctfdUsername) {
    return res.status(400).json({ error: "Discord member and CTFd username are required." });
  }
  try {
    const result = await linkDiscordUserToCtfd(discordUserId, ctfdUsername);
    res.json({ ok: true, link: result.link, syncResult: result.syncResult });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete("/api/ctfd/links/:discordUserId", requireAuth, requirePerm("ctfd"), (req, res) => {
  const discordUserId = String(req.params.discordUserId || "").trim();
  if (!ctfdLinks[discordUserId]) {
    return res.status(404).json({ error: "Link not found." });
  }
  delete ctfdLinks[discordUserId];
  writeJsonSafe(LINKS_PATH, ctfdLinks);
  res.json({ ok: true });
});

app.post("/api/deploy-verification", requireAuth, requirePerm("verification"), async (req, res) => {
  const v = botConfig.verification;
  if (!v.channelId) {
    return res.status(400).json({ error: "Select a Verification Channel and save first." });
  }
  const channel = await client.channels.fetch(v.channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    return res.status(404).json({ error: "Verification channel not found." });
  }

  const embed = new EmbedBuilder()
    .setTitle(v.panelTitle || "Unit 1819 Verification")
    .setDescription(v.panelDescription || "Click below to complete verification.")
    .setColor("#c9a24b")
    .setFooter({ text: "Norwich University Flagsmiths • Unit 1819" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("u1819_verify_ephemeral")
      .setLabel("Verify in Channel (Private)")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId("u1819_verify_dm")
      .setLabel("Verify via DM")
      .setStyle(ButtonStyle.Secondary)
  );

  try {
    await channel.send({ embeds: [embed], components: [row] });
    res.json({ ok: true });
  } catch (err) {
    res.status(403).json({ error: `Discord rejected post (${err.message}). Check bot channel permissions.` });
  }
});

app.post("/api/deploy-ctfd-link", requireAuth, requirePerm("ctfd"), async (req, res) => {
  const targetId = String(req.body?.channelId || botConfig.verification.channelId || botConfig.announceChannelId || "").trim();
  if (!targetId) {
    return res.status(400).json({ error: "Select a channel to post the CTFd Link button." });
  }
  const channel = await client.channels.fetch(targetId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    return res.status(404).json({ error: "Target channel not found." });
  }

  const embed = new EmbedBuilder()
    .setTitle("CTFd Callsign & Scoreboard Link")
    .setDescription(
      "Click the button below to privately link your CTFd account. Only you will see the prompt, and your server nickname will automatically update with your live CTFd points."
    )
    .setColor("#c9a24b")
    .setFooter({ text: "Norwich University Flagsmiths • 1819CTF{...}" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("u1819_ctfd_link_start")
      .setLabel("Link CTFd Account")
      .setStyle(ButtonStyle.Primary)
  );

  try {
    await channel.send({ embeds: [embed], components: [row] });
    res.json({ ok: true });
  } catch (err) {
    res.status(403).json({ error: `Discord rejected post (${err.message}). Check bot channel permissions.` });
  }
});

app.post("/api/ctfd/sync-now", requireAuth, requirePerm("ctfd"), async (req, res) => {
  const result = await runCtfdSync();
  if (!result.ok) return res.status(400).json(result);
  res.json(result);
});

app.post("/api/announce", requireAuth, requirePerm("announce"), async (req, res) => {
  const { channelId, message, useEmbed, embedTitle, embedColor } = req.body || {};
  const targetId = String(channelId || botConfig.announceChannelId || "").trim();
  const text = String(message || "").trim();

  if (!targetId || !text) {
    return res.status(400).json({ error: "Channel and message are required." });
  }

  const channel = await client.channels.fetch(targetId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    return res.status(404).json({ error: "Text channel not found or bot lacks access." });
  }

  try {
    if (useEmbed) {
      const hex = /^#[0-9a-fA-F]{6}$/.test(String(embedColor || "")) ? embedColor : "#c9a24b";
      const embed = new EmbedBuilder()
        .setTitle(String(embedTitle || "Unit 1819 Broadcast").slice(0, 256))
        .setDescription(text.slice(0, 4096))
        .setColor(hex)
        .setFooter({ text: `Sent by ${req.user.username} • Norwich University Flagsmiths` })
        .setTimestamp();
      await channel.send({ embeds: [embed] });
    } else {
      await channel.send(text);
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(403).json({ error: `Discord rejected post (${err.message}). Check bot channel permissions.` });
  }
});

// --- Admin User Management ---
app.post("/api/admin/users", requireAuth, requirePerm("manageUsers"), (req, res) => {
  const username = String(req.body?.username || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!/^[a-z0-9._-]{3,24}$/.test(username)) {
    return res.status(400).json({ error: "Username must be 3-24 chars (a-z, 0-9, ., _, -)." });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }
  if (users.some((u) => u.username === username)) {
    return res.status(409).json({ error: "Username already exists." });
  }

  users.push({
    username,
    passwordHash: hashPassword(password),
    isOwner: false,
    enabled: true,
    permissions: sanitizePermissions(req.body?.permissions, false)
  });
  writeJsonSafe(USERS_PATH, users);
  res.json({ ok: true });
});

app.put("/api/admin/users/:username", requireAuth, requirePerm("manageUsers"), (req, res) => {
  const targetName = String(req.params.username || "").toLowerCase();
  const target = users.find((u) => u.username === targetName);
  if (!target) return res.status(404).json({ error: "User not found." });

  if (target.isOwner && !req.user.isOwner) {
    return res.status(403).json({ error: "Only the owner can modify the owner account." });
  }

  if (typeof req.body?.password === "string" && req.body.password.length > 0) {
    if (req.body.password.length < 6) {
      return res.status(400).json({ error: "New password must be at least 6 characters." });
    }
    target.passwordHash = hashPassword(req.body.password);
  }

  if (!target.isOwner) {
    if (typeof req.body?.enabled === "boolean") target.enabled = req.body.enabled;
    if (req.body?.permissions) {
      target.permissions = sanitizePermissions(req.body.permissions, false);
    }
  }

  writeJsonSafe(USERS_PATH, users);
  res.json({ ok: true });
});

app.delete("/api/admin/users/:username", requireAuth, requirePerm("manageUsers"), (req, res) => {
  const targetName = String(req.params.username || "").toLowerCase();
  const idx = users.findIndex((u) => u.username === targetName);
  if (idx === -1) return res.status(404).json({ error: "User not found." });
  if (users[idx].isOwner) {
    return res.status(403).json({ error: "Cannot delete the owner account." });
  }

  users.splice(idx, 1);
  writeJsonSafe(USERS_PATH, users);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`[CONSOLE] Web console running at http://127.0.0.1:${PORT}`);
});

if (!process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN === "your_discord_bot_token_here") {
  console.warn("[WARN] Set DISCORD_TOKEN in .env to connect the Discord bot.");
} else {
  client.login(process.env.DISCORD_TOKEN);
}