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
  TextInputStyle,
  ChannelType,
  AttachmentBuilder,
  REST,
  Routes,
  SlashCommandBuilder
} = require("discord.js");

const CONFIG_PATH = path.join(__dirname, "config.json");
const USERS_PATH = path.join(__dirname, "users.json");
const LINKS_PATH = path.join(__dirname, "links.json");
const PREFS_PATH = path.join(__dirname, "userPrefs.json");
const TICKETS_PATH = path.join(__dirname, "tickets.json");
const AUDIT_PATH = path.join(__dirname, "auditLogs.json");
const TRIGGERS_PATH = path.join(__dirname, "triggerRules.json");
const POSTED_WRITEUPS_PATH = path.join(__dirname, "postedWriteups.json");
const PORT = Number(process.env.CONSOLE_PORT || 3080);

const ALL_PERMISSIONS = [
  "presence",
  "welcome",
  "announce",
  "commands",
  "moderation",
  "verification",
  "ctfd",
  "tools",
  "tickets",
  "rules",
  "manageUsers"
];

const TICKET_PERM_MAP = {
  ViewChannel: PermissionFlagsBits.ViewChannel,
  SendMessages: PermissionFlagsBits.SendMessages,
  ReadMessageHistory: PermissionFlagsBits.ReadMessageHistory,
  AttachFiles: PermissionFlagsBits.AttachFiles,
  EmbedLinks: PermissionFlagsBits.EmbedLinks,
  AddReactions: PermissionFlagsBits.AddReactions,
  ManageMessages: PermissionFlagsBits.ManageMessages,
  ManageChannels: PermissionFlagsBits.ManageChannels
};

const DEFAULT_CONFIG = {
  prefix: "!1819",
  privatePrefixMode: "slash_hint", // "slash_hint" | "dm_or_button" | "button_only" | "off"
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
    showAutoMod: true,
    showTickets: true,
    showRoleRules: true,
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
    writeupChannelId: "",
    writeupApiUrl: "",
    top1RoleId: "",
    top10RoleId: "",
    testbotReportChannelId: "",
    leaderboardRoleSyncEnabled: true,
    leaderboardRoleSyncIntervalMinutes: 5,
    requireUserTokenOnLink: false
  },
  toolSync: {
    enabled: true,
    forumChannelId: "1579165488846737408",
    ctfdPageRoute: "tools",
    ctfdPageTitle: "Tool Repository",
    addToolPageRoute: "add-tool",
    addToolPageTitle: "Submit Tool",
    noPostKeyword: "#nopost",
    allowSiteSubmissions: true,
    requireCtfdLogin: true,
    siteSubmitRoleIds: [],
    discordPostRoleIds: [],
    discordButtonLabel: "Open Post in Discord",
    externalButtonLabel: "Link to Tool",
    publicBotUrl: ""
  },
  customize: {
    enabled: true,
    panelTitle: "Operator Profile & Nickname Customization",
    panelDescription: "Control how Unit 1819 syncs your server nickname with CTFd.",
    allowOptOutSync: true,
    allowHidePoints: true,
    allowDiscordName: true,
    allowCustomName: true,
    allowResetNickname: true,
    optInLabel: "Opt In to Name Changes",
    optOutLabel: "Opt Out of Name Changes",
    showPtsLabel: "Show [pts] in Name",
    hidePtsLabel: "Hide [pts] from Name",
    resetLabel: "Reset My Nickname"
  },
  tickets: {
    enabled: true,
    panelChannelId: "",
    categoryId: "",
    transcriptChannelId: "",
    supportRoleIds: [],
    panelTitle: "Unit 1819 // Support & Help Desk",
    panelDescription:
      "Need help with verification, CTFd account linking, or server issues? Choose a topic below to open a private support ticket.",
    welcomeMessage: "Welcome {user}. Support staff will be with you shortly.",
    namingFormat: "ticket-{username}-{num}",
    maxOpenPerUser: 2,
    autoDmTranscript: true,
    saveTranscriptToChannel: true,
    deleteDelaySeconds: 5,
    creatorPermissions: ["ViewChannel", "SendMessages", "ReadMessageHistory", "AttachFiles", "EmbedLinks"],
    supportPermissions: ["ViewChannel", "SendMessages", "ReadMessageHistory", "ManageMessages", "AttachFiles", "EmbedLinks"],
    topics: [
      { id: "general", label: "General Support", description: "General questions or server help" },
      { id: "ctfd", label: "CTFd / Challenge Help", description: "Account linking, points, or range issues" },
      { id: "verify", label: "Verification Help", description: "Issues completing operator verification" }
    ]
  },
  reactionPanels: [],
  roleRules: [
    {
      id: "rule_ctfd_linked",
      name: "Grant/Remove Roles on CTFd Link",
      enabled: false,
      trigger: "ctfd_linked",
      threshold: 0,
      autoRevert: false,
      actions: [{ action: "add", roleId: "" }]
    },
    {
      id: "rule_ctfd_max_points",
      name: "Grant Role on Max CTFd Points",
      enabled: false,
      trigger: "ctfd_max_points",
      threshold: 0,
      autoRevert: true,
      actions: [{ action: "add", roleId: "" }]
    }
  ],
  autoMod: {
    enabled: false,
    logChannelId: "",
    exemptRoleIds: [],
    blockedWords: [],
    blockInvites: true,
    blockLinks: false,
    allowedDomains: ["unit1819.ctfd.io", "github.com"],
    maxMentions: 5,
    spamMaxMessages: 5,
    spamWindowSeconds: 7,
    action: "delete_warn",
    timeoutMinutes: 5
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

function sanitizeServerPermissions(input = {}) {
  const out = {};
  if (!input || typeof input !== "object") return out;
  for (const [guildId, perms] of Object.entries(input)) {
    const gid = String(guildId || "").trim();
    if (!gid || !perms || typeof perms !== "object" || Array.isArray(perms)) continue;
    out[gid] = sanitizePermissions(perms, false);
  }
  return out;
}

function getEffectivePermissions(user, guildId = "") {
  if (!user) return sanitizePermissions({}, false);
  if (user.isOwner) return fullPermissions(true);
  const gid = String(guildId || "").trim();
  if (gid && user.serverPermissions && typeof user.serverPermissions === "object" && user.serverPermissions[gid]) {
    return sanitizePermissions(user.serverPermissions[gid], false);
  }
  return sanitizePermissions(user.permissions, false);
}

function sanitizeCommand(raw = {}) {
  const buttons = Array.isArray(raw.buttons)
    ? raw.buttons
        .slice(0, 5)
        .map((b, idx) => ({
          id: String(b.id || `btn_${idx}_${crypto.randomBytes(3).toString("hex")}`),
          label: String(b.label || "").trim().slice(0, 80),
          actionType: ["url", "role", "ctfd_link", "verify", "customize", "ticket"].includes(b.actionType)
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
            actionType: ["role", "ctfd_link", "verify", "customize", "ticket"].includes(o.actionType)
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

function sanitizeRoleRule(raw = {}) {
  const validTriggers = [
    "ctfd_linked",
    "ctfd_unlinked",
    "ctfd_max_points",
    "ctfd_points_gte",
    "verified",
    "member_join"
  ];

  // Support both new multi-action `actions` array and legacy single `action` + `roleId`
  let actions = [];
  if (Array.isArray(raw.actions)) {
    actions = raw.actions
      .slice(0, 20)
      .map((a) => ({
        action: a.action === "remove" ? "remove" : "add",
        roleId: String(a.roleId || "").trim()
      }));
  } else if (raw.roleId !== undefined || raw.action !== undefined) {
    actions = [
      {
        action: raw.action === "remove" ? "remove" : "add",
        roleId: String(raw.roleId || "").trim()
      }
    ];
  }
  if (actions.length === 0) {
    actions = [{ action: "add", roleId: "" }];
  }

  return {
    id: String(raw.id || `rule_${crypto.randomBytes(4).toString("hex")}`),
    name: String(raw.name || "Untitled Rule").trim().slice(0, 80),
    enabled: Boolean(raw.enabled),
    trigger: validTriggers.includes(raw.trigger) ? raw.trigger : "ctfd_linked",
    threshold: Math.max(0, Number(raw.threshold || 0)),
    autoRevert: Boolean(raw.autoRevert),
    actions
  };
}

function sanitizeTicketTopics(topics, fallback) {
  if (!Array.isArray(topics) || topics.length === 0) return structuredClone(fallback);
  return topics.slice(0, 25).map((t, i) => ({
    id: String(t.id || `topic_${i}`).trim().slice(0, 40),
    label: String(t.label || "Support").trim().slice(0, 80),
    description: String(t.description || "").trim().slice(0, 100),
    defaultRoleId: String(t.defaultRoleId || "").trim(),
    pingSupportTeam: typeof t.pingSupportTeam === "boolean" ? t.pingSupportTeam : true,
    subPrompt: String(t.subPrompt || "Select a specific module or category...").trim().slice(0, 150),
    subOptions: Array.isArray(t.subOptions)
      ? t.subOptions.slice(0, 25).map((so, si) => ({
          id: String(so.id || `sub_${si}`).trim().slice(0, 40),
          label: String(so.label || "Module").trim().slice(0, 80),
          description: String(so.description || "").trim().slice(0, 100),
          pingRoleId: String(so.pingRoleId || "").trim()
        })).filter((so) => so.label)
      : []
  }));
}

function sanitizeReactionPanel(raw = {}) {
  const mappings = Array.isArray(raw.mappings)
    ? raw.mappings
        .slice(0, 20)
        .map((m) => ({
          emoji: String(m.emoji || "").trim().slice(0, 80),
          roleId: String(m.roleId || "").trim(),
          label: String(m.label || "").trim().slice(0, 80)
        }))
        .filter((m) => m.emoji && m.roleId)
    : [];
  return {
    id: String(raw.id || `rp_${crypto.randomBytes(4).toString("hex")}`),
    title: String(raw.title || "Self-Assign Roles").trim().slice(0, 256),
    description: String(raw.description || "React below to assign or remove your roles.").trim(),
    channelId: String(raw.channelId || "").trim(),
    messageId: String(raw.messageId || "").trim(),
    mode: raw.mode === "add_only" ? "add_only" : "toggle",
    mappings
  };
}

function sanitizeTicketPerms(list, fallback) {
  if (!Array.isArray(list)) return [...fallback];
  return list.filter((p) => Object.prototype.hasOwnProperty.call(TICKET_PERM_MAP, p));
}

function loadUsers() {
  if (!fs.existsSync(USERS_PATH)) {
    const adminUser = (process.env.ADMIN_USER || "admin").trim().toLowerCase();
    const adminPass = process.env.ADMIN_PASS || "Unit1819Flagsmiths#!";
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
      ...(raw.ctfd || {}),
      writeupChannelId: String(raw.ctfd?.writeupChannelId || "").trim(),
      writeupApiUrl: String(raw.ctfd?.writeupApiUrl || "").trim(),
      leaderboardRoleSyncEnabled: raw.ctfd?.leaderboardRoleSyncEnabled !== false,
      leaderboardRoleSyncIntervalMinutes: Math.max(1, Number(raw.ctfd?.leaderboardRoleSyncIntervalMinutes || 5)),
      testbotReportChannelId: String(raw.ctfd?.testbotReportChannelId || "").trim()
    },
    toolSync: {
      ...DEFAULT_CONFIG.toolSync,
      ...(raw.toolSync || {}),
      siteSubmitRoleIds: Array.isArray(raw.toolSync?.siteSubmitRoleIds) ? raw.toolSync.siteSubmitRoleIds.map(String).filter(Boolean) : [],
      discordPostRoleIds: Array.isArray(raw.toolSync?.discordPostRoleIds) ? raw.toolSync.discordPostRoleIds.map(String).filter(Boolean) : []
    },
    customize: {
      ...DEFAULT_CONFIG.customize,
      ...(raw.customize || {})
    },
    tickets: {
      ...DEFAULT_CONFIG.tickets,
      ...(raw.tickets || {}),
      supportRoleIds: Array.isArray(raw.tickets?.supportRoleIds)
        ? raw.tickets.supportRoleIds.map(String).filter(Boolean)
        : [],
      creatorPermissions: sanitizeTicketPerms(
        raw.tickets?.creatorPermissions,
        DEFAULT_CONFIG.tickets.creatorPermissions
      ),
      supportPermissions: sanitizeTicketPerms(
        raw.tickets?.supportPermissions,
        DEFAULT_CONFIG.tickets.supportPermissions
      ),
      topics: sanitizeTicketTopics(raw.tickets?.topics, DEFAULT_CONFIG.tickets.topics)
    },
    reactionPanels: Array.isArray(raw.reactionPanels)
      ? raw.reactionPanels.map(sanitizeReactionPanel)
      : [],
    roleRules: Array.isArray(raw.roleRules)
      ? raw.roleRules.map(sanitizeRoleRule)
      : DEFAULT_CONFIG.roleRules,
    autoMod: {
      ...DEFAULT_CONFIG.autoMod,
      ...(raw.autoMod || {}),
      exemptRoleIds: Array.isArray(raw.autoMod?.exemptRoleIds)
        ? raw.autoMod.exemptRoleIds.map(String).filter(Boolean)
        : [],
      blockedWords: Array.isArray(raw.autoMod?.blockedWords)
        ? raw.autoMod.blockedWords.map((w) => String(w).trim().toLowerCase()).filter(Boolean)
        : [],
      allowedDomains: Array.isArray(raw.autoMod?.allowedDomains)
        ? raw.autoMod.allowedDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
        : DEFAULT_CONFIG.autoMod.allowedDomains
    }
  };
}

let users = loadUsers();
let botConfig = loadConfig();
let ctfdLinks = readJsonSafe(LINKS_PATH, {});
let userPrefs = readJsonSafe(PREFS_PATH, {});
let ticketStore = readJsonSafe(TICKETS_PATH, { counter: 0, open: {} });
let auditLogs = readJsonSafe(AUDIT_PATH, []);
if (!Array.isArray(auditLogs)) auditLogs = [];
let triggerRules = readJsonSafe(TRIGGERS_PATH, []);
if (!Array.isArray(triggerRules)) triggerRules = [];
let postedWriteups = readJsonSafe(POSTED_WRITEUPS_PATH, []);
if (!Array.isArray(postedWriteups)) postedWriteups = [];
const lastWriteupFetch = new Set(postedWriteups.map(String));

const sessions = new Map();
const dmRelay = new Map(); // userId -> adminId (for forwarding DM replies)
const dmRelayReverse = new Map(); // adminId -> userId
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const activeCaptchas = new Map();
const privateResponses = new Map();
const spamTracker = new Map();

function getUserPref(userId) {
  const existing = userPrefs[userId] || {};
  return {
    syncNickname: typeof existing.syncNickname === "boolean" ? existing.syncNickname : true,
    showPoints: typeof existing.showPoints === "boolean" ? existing.showPoints : true,
    nameSource: ["ctfd", "discord", "custom"].includes(existing.nameSource) ? existing.nameSource : "ctfd",
    customName: String(existing.customName || "").trim().slice(0, 24)
  };
}

function setUserPref(userId, patch) {
  const current = getUserPref(userId);
  userPrefs[userId] = { ...current, ...patch, updatedAt: new Date().toISOString() };
  writeJsonSafe(PREFS_PATH, userPrefs);
  return userPrefs[userId];
}

function stripPointsFromName(name = "") {
  return String(name || "")
    .replace(/\s*\[[\d,]+\s*(?:pts?|points?)\]\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function resolveToolSubmitterName(member) {
  if (!member) return "";
  const pref = getUserPref(member.id);
  if (pref.nameSource === "custom" && pref.customName) {
    return stripPointsFromName(pref.customName);
  }
  return stripPointsFromName(member.displayName || member.user?.globalName || member.user?.username || "");
}

function addAuditLog(category, actor, summary, details = "") {
  const entry = {
    id: crypto.randomBytes(6).toString("hex"),
    timestamp: new Date().toISOString(),
    category: String(category || "SYSTEM"),
    actor: String(actor || "System"),
    summary: String(summary || ""),
    details: String(details || "").slice(0, 500)
  };
  auditLogs.unshift(entry);
  if (auditLogs.length > 250) auditLogs.length = 250;
  writeJsonSafe(AUDIT_PATH, auditLogs);
  return entry;
}

async function sendModLog(guild, text, embed = null) {
  const logId = botConfig.autoMod?.logChannelId || botConfig.modLogChannelId;
  if (!guild || !logId) return;
  const ch = guild.channels.cache.get(logId) || (await guild.channels.fetch(logId).catch(() => null));
  if (ch && ch.isTextBased()) {
    await ch.send(embed ? { content: text || undefined, embeds: [embed] } : text).catch(() => {});
  }
}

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
  const cookies = parseCookies(req);
  const token = cookies.u1819_sid;
  const session = token ? sessions.get(token) : null;
  if (session && session.mustChangePassword) {
    const allowed = ["/api/change-password", "/api/logout", "/api/me", "/api/state"];
    const p = req.path || req.url.split("?")[0];
    if (!allowed.includes(p)) {
      return res.status(403).json({ error: "Password change required.", mustChangePassword: true });
    }
  }
  next();
}

function requirePerm(perm) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Authentication required." });
    if (req.user.isOwner) return next();
    const guildId = String(req.body?.guildId || req.query?.guildId || "").trim();
    const perms = getEffectivePermissions(req.user, guildId);
    if (perms?.[perm]) return next();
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
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildModeration
  ],
  partials: [Partials.Channel, Partials.Message, Partials.Reaction, Partials.User, Partials.GuildMember]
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
          b.actionType === "ctfd_link" || b.actionType === "customize"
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

// --- Custom Role Rules Engine (Supports Multiple Add/Remove Role Actions per Rule) ---
async function evaluateRoleRules(trigger, guild, member, context = {}) {
  if (!guild || !member || !Array.isArray(botConfig.roleRules)) return;
  const matchingRules = botConfig.roleRules.filter(
    (r) => r.enabled && r.trigger === trigger
  );
  if (matchingRules.length === 0) return;

  for (const rule of matchingRules) {
    const actions = Array.isArray(rule.actions) ? rule.actions : [];
    if (actions.length === 0) continue;

    let conditionMet = true;
    if (trigger === "ctfd_points_gte") {
      conditionMet = Number(context.points || 0) >= Number(rule.threshold || 0);
    } else if (trigger === "ctfd_max_points") {
      conditionMet = Boolean(context.isMaxPoints);
    }

    for (const act of actions) {
      if (!act.roleId) continue;
      const role = guild.roles.cache.get(act.roleId);
      if (!role) continue;

      if (conditionMet) {
        if (act.action === "add" && !member.roles.cache.has(act.roleId)) {
          await member.roles.add(act.roleId).then(() => {
            addAuditLog("RULE", member.user.tag, `Rule "${rule.name}" added @${role.name}`, `Trigger: ${trigger}`);
            sendModLog(guild, `[RULE] **${rule.name}**: Added **@${role.name}** to <@${member.id}> (${trigger}).`);
          }).catch(() => {});
        } else if (act.action === "remove" && member.roles.cache.has(act.roleId)) {
          await member.roles.remove(act.roleId).then(() => {
            addAuditLog("RULE", member.user.tag, `Rule "${rule.name}" removed @${role.name}`, `Trigger: ${trigger}`);
            sendModLog(guild, `[RULE] **${rule.name}**: Removed **@${role.name}** from <@${member.id}> (${trigger}).`);
          }).catch(() => {});
        }
      } else if (rule.autoRevert) {
        if (act.action === "add" && member.roles.cache.has(act.roleId)) {
          await member.roles.remove(act.roleId).then(() => {
            addAuditLog("RULE", member.user.tag, `Rule "${rule.name}" reverted @${role.name}`, `Condition no longer met`);
          }).catch(() => {});
        } else if (act.action === "remove" && !member.roles.cache.has(act.roleId)) {
          await member.roles.add(act.roleId).catch(() => {});
        }
      }
    }
  }
}

async function grantVerificationRoles(guild, userId) {
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return { ok: false, reason: "Member not found in server." };

  const v = botConfig.verification;
  const errors = [];
  if (v.verifiedRoleId) {
    await member.roles.add(v.verifiedRoleId).catch((err) => {
      errors.push(err.message);
      console.error("[VERIFY] Failed adding primary role:", err.message);
    });
  }
  if (v.secondaryRoleId) {
    await member.roles.add(v.secondaryRoleId).catch((err) => errors.push(err.message));
  }
  if (v.removeRoleId) {
    await member.roles.remove(v.removeRoleId).catch(() => {});
  }

  await evaluateRoleRules("verified", guild, member);
  await evaluateTriggers("verified", guild, member);
  addAuditLog("VERIFY", member.user.tag, "Passed captcha verification");
  await sendModLog(guild, `[VERIFY] <@${userId}> passed captcha verification.`);

  if (errors.length > 0) {
    return { ok: false, reason: `Role error: ${errors[0]}. Ensure the bot's role is above the verified role.` };
  }
  return { ok: true };
}

function sanitizeTriggerRule(r) {
  const t = String(r?.trigger || "").trim();
  const allowedTriggers = ["verified", "member_join", "member_leave", "role_added", "role_removed", "ctfd_linked", "ctfd_max_points", "manual"];
  return {
    id: String(r?.id || crypto.randomUUID()),
    name: String(r?.name || "").trim().slice(0, 60) || "Unnamed Trigger",
    enabled: r?.enabled !== false,
    trigger: allowedTriggers.includes(t) ? t : "verified",
    conditionRoleId: String(r?.conditionRoleId || "").trim(),
    actions: Array.isArray(r?.actions)
      ? r.actions.map((a) => ({
          type: ["dm", "channel"].includes(a?.type) ? a.type : "dm",
          channelId: String(a?.channelId || "").trim(),
          mentionUser: a?.mentionUser !== false,
          message: String(a?.message || "").trim().slice(0, 1900)
        })).filter((a) => a.message)
      : []
  };
}

function writeTriggerRules() {
  writeJsonSafe(TRIGGERS_PATH, triggerRules);
}

async function evaluateTriggers(trigger, guild, member, context = {}) {
  if (!guild || !member || !Array.isArray(triggerRules)) return;
  const matching = triggerRules.filter((r) => r.enabled && r.trigger === trigger);
  if (matching.length === 0) return;
  console.log(`[TRIGGER] Firing trigger "${trigger}" for ${member.user.tag} (${matching.length} rule(s))`);
  for (const rule of matching) {
    if ((trigger === "role_added" || trigger === "role_removed") && rule.conditionRoleId && rule.conditionRoleId !== context.roleId) continue;
    for (const act of rule.actions || []) {
      if (!act.message) continue;
      const msg = act.message.replace(/\{user\}/g, `<@${member.id}>`).replace(/\{username\}/g, member.user.username);
      try {
        if (act.type === "dm") {
          await member.send({ content: msg });
          console.log(`[TRIGGER] DM sent to ${member.user.tag}`);
        } else if (act.type === "channel" && act.channelId) {
          let ch = guild.channels.cache.get(act.channelId);
          if (!ch) ch = await guild.channels.fetch(act.channelId).catch(() => null);
          if (!ch) {
            const needle = String(act.channelId).toLowerCase().replace(/^#/, "");
            ch = guild.channels.cache.find((c) => c.isTextBased() && (c.name.toLowerCase() === needle || c.id === act.channelId)) || null;
            if (!ch) {
              try {
                const fetched = await guild.channels.fetch().catch(() => null);
                if (fetched) ch = fetched.find((c) => c.isTextBased() && c.name.toLowerCase() === needle) || null;
              } catch {}
            }
          }
          if (ch && ch.isTextBased()) {
            const content = act.mentionUser ? `<@${member.id}> ${msg}` : msg;
            await ch.send({ content });
            console.log(`[TRIGGER] Channel message sent to ${act.channelId}`);
          } else {
            console.error(`[TRIGGER] Channel ${act.channelId} not found or not text-based`);
          }
        } else if (act.type === "role_add" && act.roleId) {
          const role = guild.roles.cache.get(act.roleId) || await guild.roles.fetch(act.roleId).catch(() => null);
          if (role && !member.roles.cache.has(act.roleId)) await member.roles.add(role).catch((e)=>console.error("[TRIGGER] role_add failed:",e.message));
        } else if (act.type === "role_remove" && act.roleId) {
          const role = guild.roles.cache.get(act.roleId) || await guild.roles.fetch(act.roleId).catch(() => null);
          if (role && member.roles.cache.has(act.roleId)) await member.roles.remove(role).catch((e)=>console.error("[TRIGGER] role_remove failed:",e.message));
        }
      } catch (e) {
        console.error("[TRIGGER] Failed action:", e.message);
      }
      addAuditLog("TRIGGER", member.user.tag, `Trigger "${rule.name}" fired (${trigger})`, act.type);
    }
  }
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

// --- Customize Nickname Panel ---
function buildCustomizePayload(userId, userObj = null) {
  const cCfg = botConfig.customize || DEFAULT_CONFIG.customize;
  if (!cCfg.enabled) {
    return { content: "Nickname customization is currently disabled by an administrator." };
  }

  const pref = getUserPref(userId);
  const link = ctfdLinks[userId];
  const ctfdSample = link ? (botConfig.ctfd.mode === "teams" ? (link.ctfdTeamName || link.ctfdName) : link.ctfdName) : "YourCTFdName";
  const discordSample = userObj ? (userObj.globalName || userObj.username) : "YourDiscordName";

  let baseName = ctfdSample;
  let sourceLabel = "CTFd Username";
  if (pref.nameSource === "discord") {
    baseName = discordSample;
    sourceLabel = "Discord Username";
  } else if (pref.nameSource === "custom" && pref.customName) {
    baseName = pref.customName;
    sourceLabel = `Custom Name (\`${pref.customName}\`)`;
  }

  const preview = !pref.syncNickname
    ? "*Automatic nickname syncing is OFF (your Discord/server nickname stays as-is)*"
    : pref.showPoints
    ? `\`${formatNickname(botConfig.ctfd.nicknameFormat, baseName, 250)}\``
    : `\`${String(baseName).slice(0, 32)}\``;

  const embed = new EmbedBuilder()
    .setTitle(cCfg.panelTitle || "Operator Profile & Nickname Customization")
    .setDescription(
      `${cCfg.panelDescription || "Control how Unit 1819 syncs your server nickname with CTFd."}\n\n` +
      `• **Auto Nickname Sync:** ${pref.syncNickname ? "✅ Enabled" : "❌ Opted Out"}\n` +
      `• **Display Name Source:** ${sourceLabel}\n` +
      `• **Show Points in Name:** ${pref.showPoints ? "✅ Enabled" : "❌ Hidden"}\n` +
      `• **Preview:** ${preview}`
    )
    .setColor("#c9a24b")
    .setFooter({ text: "Only you can see this menu • Changes save immediately" });

  const row1 = new ActionRowBuilder();
  if (cCfg.allowOptOutSync) {
    row1.addComponents(
      new ButtonBuilder()
        .setCustomId("u1819_pref_toggle_sync")
        .setLabel(pref.syncNickname ? (cCfg.optOutLabel || "Opt Out of Name Changes") : (cCfg.optInLabel || "Opt In to Name Changes"))
        .setStyle(pref.syncNickname ? ButtonStyle.Danger : ButtonStyle.Success)
    );
  }
  if (cCfg.allowHidePoints) {
    row1.addComponents(
      new ButtonBuilder()
        .setCustomId("u1819_pref_toggle_pts")
        .setLabel(pref.showPoints ? (cCfg.hidePtsLabel || "Hide [pts] from Name") : (cCfg.showPtsLabel || "Show [pts] in Name"))
        .setStyle(ButtonStyle.Primary)
    );
  }
  if (cCfg.allowDiscordName !== false) {
    row1.addComponents(
      new ButtonBuilder()
        .setCustomId("u1819_pref_toggle_source")
        .setLabel(pref.nameSource === "discord" ? "Use CTFd Name" : "Use Discord Username")
        .setStyle(ButtonStyle.Secondary)
    );
  }

  const row2 = new ActionRowBuilder();
  if (cCfg.allowCustomName !== false) {
    row2.addComponents(
      new ButtonBuilder()
        .setCustomId("u1819_pref_custom_modal")
        .setLabel("Set Custom Name")
        .setStyle(ButtonStyle.Primary)
    );
  }
  if (cCfg.allowResetNickname) {
    row2.addComponents(
      new ButtonBuilder()
        .setCustomId("u1819_pref_reset_nick")
        .setLabel(cCfg.resetLabel || "Reset My Nickname")
        .setStyle(ButtonStyle.Secondary)
    );
  }

  const components = [];
  if (row1.components.length > 0) components.push(row1);
  if (row2.components.length > 0) components.push(row2);

  return {
    embeds: [embed],
    ...(components.length > 0 ? { components } : {})
  };
}

// --- Ticket System Helpers ---
function mapTicketPerms(permNames) {
  return (permNames || [])
    .map((name) => TICKET_PERM_MAP[name])
    .filter(Boolean);
}

async function createSupportTicket(guild, user, topicId, reasonText = "", subOptionId = "") {
  const tCfg = botConfig.tickets;
  if (!tCfg.enabled) throw new Error("Ticket system is currently disabled.");

  const existingOpen = Object.values(ticketStore.open || {}).filter(
    (t) => t.guildId === guild.id && t.userId === user.id
  );
  if (existingOpen.length >= Math.max(1, Number(tCfg.maxOpenPerUser || 2))) {
    throw new Error(`You already have ${existingOpen.length} open ticket(s). Please close an existing ticket first.`);
  }

  const topicObj = (tCfg.topics || []).find((t) => t.id === topicId) || { id: topicId || "support", label: "Support", subOptions: [] };
  const subObj = subOptionId
    ? (topicObj.subOptions || []).find((s) => s.id === subOptionId) || null
    : null;
  const fullTopicLabel = subObj ? `${topicObj.label} — ${subObj.label}` : topicObj.label;
  const extraPingRoleIds = [topicObj.defaultRoleId, subObj?.pingRoleId].filter(
    (id) => id && guild.roles.cache.has(id)
  );
  ticketStore.counter = Number(ticketStore.counter || 0) + 1;
  const ticketNum = String(ticketStore.counter).padStart(4, "0");
  const safeUser = user.username.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "user";
  const cleanTopicId = String(topicObj.id || "support").toLowerCase().replace(/[^a-z0-9-]/g, "");
  const cleanSubId = String(subObj?.id || topicObj.id || "support").toLowerCase().replace(/[^a-z0-9-]/g, "");
  const channelName = String(tCfg.namingFormat || "ticket-{username}-{num}")
    .replaceAll("{username}", safeUser)
    .replaceAll("{num}", ticketNum)
    .replaceAll("{topic}", cleanTopicId)
    .replaceAll("{id}", cleanSubId)
    .replaceAll("{module}", cleanSubId)
    .replaceAll("{subtopic}", cleanSubId)
    .slice(0, 90);

  const creatorAllows = mapTicketPerms(tCfg.creatorPermissions);
  if (creatorAllows.length === 0) creatorAllows.push(PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages);

  const supportAllows = mapTicketPerms(tCfg.supportPermissions);
  if (supportAllows.length === 0) supportAllows.push(PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages);

  const overwrites = [
    {
      id: guild.id,
      deny: [PermissionFlagsBits.ViewChannel]
    },
    {
      id: user.id,
      allow: creatorAllows
    },
    {
      id: client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.ReadMessageHistory
      ]
    }
  ];

  const allStaffRoles = [...new Set([...(tCfg.supportRoleIds || []), ...extraPingRoleIds])];
  for (const roleId of allStaffRoles) {
    if (guild.roles.cache.has(roleId)) {
      overwrites.push({
        id: roleId,
        allow: supportAllows
      });
    }
  }

  const channel = await guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: tCfg.categoryId || null,
    topic: `Ticket #${ticketNum} | User: ${user.tag} (${user.id}) | Topic: ${fullTopicLabel}`,
    permissionOverwrites: overwrites
  });

  ticketStore.open[channel.id] = {
    ticketNum,
    guildId: guild.id,
    channelId: channel.id,
    userId: user.id,
    userTag: user.tag,
    topic: fullTopicLabel,
    reason: reasonText,
    claimedBy: null,
    createdAt: new Date().toISOString()
  };
  writeJsonSafe(TICKETS_PATH, ticketStore);

  const pingRoleIds = [
    ...(topicObj.pingSupportTeam !== false ? (tCfg.supportRoleIds || []) : []),
    ...extraPingRoleIds
  ];
  const supportMentions = [...new Set(pingRoleIds)]
    .filter((id) => guild.roles.cache.has(id))
    .map((id) => `<@&${id}>`)
    .join(" ");

  const welcomeText = applyMessageVars(
    tCfg.welcomeMessage || "Welcome {user}. Support staff will be with you shortly.",
    { user, guild, extra: { topic: fullTopicLabel, id: cleanSubId, module: subObj?.label || topicObj.label, num: ticketNum } }
  );

  const embed = new EmbedBuilder()
    .setTitle(`Ticket #${ticketNum} — ${fullTopicLabel}`)
    .setDescription(
      `${welcomeText}\n` +
      (reasonText ? `\n**Details:** ${reasonText}\n` : "") +
      `\nUse the buttons below to claim or close this ticket.`
    )
    .setColor("#c9a24b")
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("u1819_ticket_claim")
      .setLabel("Claim Ticket")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("u1819_ticket_close")
      .setLabel("Close & Save Transcript")
      .setStyle(ButtonStyle.Danger)
  );

  await channel.send({
    content: `<@${user.id}> ${supportMentions}`.trim(),
    embeds: [embed],
    components: [row]
  });

  addAuditLog("TICKET", user.tag, `Opened #${ticketNum} (${fullTopicLabel})`, `Channel: #${channel.name}`);
  return channel;
}

async function closeSupportTicket(channel, closedByUser) {
  const tCfg = botConfig.tickets;
  const meta = ticketStore.open?.[channel.id];
  const messages = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  const ordered = messages ? [...messages.values()].reverse() : [];

  const transcriptLines = [
    `=== UNIT 1819 TICKET TRANSCRIPT ===`,
    `Ticket: #${meta?.ticketNum || channel.name}`,
    `Topic: ${meta?.topic || "Support"}`,
    `Opened By: ${meta?.userTag || "Unknown"}`,
    `Closed By: ${closedByUser.tag}`,
    `Closed At: ${new Date().toISOString()}`,
    `===================================`,
    ""
  ];

  for (const m of ordered) {
    const time = m.createdAt.toISOString();
    const content = m.content || (m.embeds.length ? `[Embed: ${m.embeds[0].title || "Untitled"}]` : "[Attachment]");
    transcriptLines.push(`[${time}] ${m.author.tag}: ${content}`);
  }

  const transcriptBuffer = Buffer.from(transcriptLines.join("\n"), "utf8");
  const fileName = `transcript-${channel.name}.txt`;

  if (tCfg.saveTranscriptToChannel !== false) {
    const tChannelId = tCfg.transcriptChannelId || botConfig.modLogChannelId;
    if (tChannelId) {
      const tCh = channel.guild.channels.cache.get(tChannelId) || (await channel.guild.channels.fetch(tChannelId).catch(() => null));
      if (tCh && tCh.isTextBased()) {
        const attachment = new AttachmentBuilder(transcriptBuffer, { name: fileName });
        await tCh.send({
          content: `[TICKET] **#${meta?.ticketNum || channel.name}** closed by **${closedByUser.tag}** (Opened by <@${meta?.userId || "unknown"}>).`,
          files: [attachment]
        }).catch(() => {});
      }
    }
  }

  if (tCfg.autoDmTranscript !== false && meta?.userId) {
    const opener = await client.users.fetch(meta.userId).catch(() => null);
    if (opener) {
      const dmAttach = new AttachmentBuilder(transcriptBuffer, { name: fileName });
      await opener.send({
        content: `Your ticket **#${meta.ticketNum}** (${meta.topic}) was closed by **${closedByUser.tag}**. Here is your transcript:`,
        files: [dmAttach]
      }).catch(() => {});
    }
  }

  if (ticketStore.open && ticketStore.open[channel.id]) {
    delete ticketStore.open[channel.id];
    writeJsonSafe(TICKETS_PATH, ticketStore);
  }

  addAuditLog("TICKET", closedByUser.tag, `Closed #${meta?.ticketNum || channel.name}`);
  const delaySec = Math.max(1, Number(tCfg.deleteDelaySeconds || 5));
  await channel.send(`Ticket closed. Transcript saved. Deleting channel in ${delaySec} seconds...`).catch(() => {});
  setTimeout(() => {
    channel.delete(`Ticket closed by ${closedByUser.tag}`).catch(() => {});
  }, delaySec * 1000);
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

async function ctfdRequest(endpoint, method = "GET", body = null, overrideToken = null) {
  const baseUrl = String(botConfig.ctfd.baseUrl || "").trim().replace(/\/+$/, "");
  const token = String(overrideToken || botConfig.ctfd.apiToken || "").trim();
  if (!baseUrl || !token) {
    throw new Error("CTFd Base URL and API Token must be configured.");
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: {
      Authorization: `Token ${token}`,
      "Content-Type": "application/json"
    },
    ...(body !== null ? { body: JSON.stringify(body) } : {})
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`CTFd API HTTP ${res.status} on ${method} ${endpoint}: ${errText.slice(0, 150)}`);
  }
  return res.json();
}


async function ctfdGetPageById(pageId) {
  const payload = await ctfdRequest(`/api/v1/pages/${pageId}`, "GET");
  return payload?.data || null;
}

async function ctfdFindPage(route, title) {
  const pagesPayload = await ctfdRequest("/api/v1/pages", "GET");
  const pages = Array.isArray(pagesPayload?.data) ? pagesPayload.data : [];
  const targetRoute = String(route || "").trim().toLowerCase();
  const targetTitle = String(title || "").trim().toLowerCase();
  let existing = pages.find((p) =>
    String(p.route || "").toLowerCase() === targetRoute || String(p.title || "").toLowerCase() === targetTitle
  ) || null;
  if (existing && (existing.content === undefined || existing.content === null || existing.content === "")) {
    const detail = await ctfdGetPageById(existing.id).catch(() => null);
    if (detail) existing = { ...existing, ...detail };
  }
  return existing;
}
const DEFAULT_TOOLS_HTML = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n  <title>Tool Repository // Norwich University Flagsmiths</title>\n  <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n  <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n  <link href=\"https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap\" rel=\"stylesheet\">\n  <style>\n    :root {\n      --bg-void: #08080a;\n      --bg-panel: #101014;\n      --bg-elevated: #16161c;\n      --bg-input: #0b0b0e;\n      --gold: #c9a24b;\n      --gold-bright: #e4c16f;\n      --gold-glow: rgba(201, 162, 75, 0.14);\n      --crimson: #7f1d2d;\n      --crimson-bright: #a8283e;\n      --crimson-soft: rgba(127, 29, 45, 0.24);\n      --text-main: #f3efe6;\n      --text-muted: #a69f91;\n      --text-dim: #6f6a60;\n      --border-subtle: rgba(201, 162, 75, 0.18);\n      --border-strong: rgba(201, 162, 75, 0.42);\n      --success: #38b778;\n      --danger: #e04f5f;\n      --radius-sm: 6px;\n      --radius-md: 12px;\n      --radius-lg: 18px;\n      --font-display: 'Cinzel', Georgia, serif;\n      --font-sans: 'Inter', system-ui, -apple-system, sans-serif;\n      --font-mono: 'JetBrains Mono', monospace;\n    }\n\n    * { box-sizing: border-box; margin: 0; padding: 0; }\n\n    body {\n      background-color: var(--bg-void);\n      color: var(--text-main);\n      font-family: var(--font-sans);\n      line-height: 1.6;\n      min-height: 100vh;\n      overflow-x: hidden;\n      background-image:\n        radial-gradient(circle at 50% 0%, rgba(201, 162, 75, 0.08), transparent 55%),\n        radial-gradient(circle at 85% 20%, rgba(127, 29, 45, 0.08), transparent 45%),\n        linear-gradient(to right, rgba(201, 162, 75, 0.03) 1px, transparent 1px),\n        linear-gradient(to bottom, rgba(201, 162, 75, 0.03) 1px, transparent 1px);\n      background-size: 100% 100%, 100% 100%, 48px 48px, 48px 48px;\n    }\n\n    a { color: inherit; text-decoration: none; }\n    button, input, select, textarea { font-family: inherit; }\n\n    /* Restyle CTFd's built-in top navbar to match Unit 1819 black & gold theme */\n    body .navbar,\n    body nav.navbar,\n    body .navbar.bg-dark,\n    body .navbar-dark {\n      --bs-dark-rgb: 8, 8, 10;\n      --bs-navbar-color: #a69f91;\n      --bs-navbar-hover-color: #e4c16f;\n      --bs-navbar-active-color: #e4c16f;\n      background-color: #08080a !important;\n      background-image: none !important;\n      border-bottom: 1px solid rgba(201, 162, 75, 0.24) !important;\n      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.6) !important;\n      font-family: 'Inter', system-ui, -apple-system, sans-serif !important;\n    }\n    body .navbar .nav-link,\n    body .navbar .navbar-brand,\n    body .navbar .dropdown-toggle {\n      color: #a69f91 !important;\n      font-size: 0.88rem !important;\n    }\n    body .navbar .nav-link:hover,\n    body .navbar .nav-link:focus,\n    body .navbar .nav-link.active {\n      color: #e4c16f !important;\n    }\n    body .navbar .dropdown-menu {\n      background-color: #101014 !important;\n      border: 1px solid rgba(201, 162, 75, 0.3) !important;\n    }\n    body .navbar .dropdown-item { color: #f3efe6 !important; }\n    body .navbar .dropdown-item:hover {\n      background-color: rgba(201, 162, 75, 0.14) !important;\n      color: #e4c16f !important;\n    }\n\n    .section { max-width: 1220px; margin: 0 auto; padding: 2.5rem 1.5rem; }\n\n    .eyebrow {\n      display: inline-flex; align-items: center; gap: 0.5rem;\n      font-family: var(--font-mono); font-size: 0.76rem; letter-spacing: 0.15em;\n      text-transform: uppercase; color: var(--gold); background: var(--gold-glow);\n      border: 1px solid var(--border-subtle); padding: 0.35rem 0.8rem;\n      border-radius: 999px; margin-bottom: 1rem;\n    }\n\n    .page-head {\n      margin-bottom: 2rem;\n      padding-bottom: 1.25rem;\n      border-bottom: 1px solid var(--border-subtle);\n      display: flex;\n      flex-wrap: wrap;\n      align-items: flex-end;\n      justify-content: space-between;\n      gap: 1rem;\n    }\n\n    .page-head h1 {\n      font-family: var(--font-display);\n      font-size: clamp(1.9rem, 3.6vw, 2.7rem);\n      font-weight: 800;\n      letter-spacing: 0.04em;\n      color: var(--text-main);\n    }\n    .page-head h1 span { color: var(--gold-bright); }\n    .page-head p { color: var(--text-muted); max-width: 60ch; margin-top: 0.4rem; font-size: 0.96rem; }\n\n    .controls-bar {\n      display: flex; flex-wrap: wrap; align-items: center;\n      justify-content: space-between; gap: 1rem; margin-bottom: 1.5rem;\n    }\n    .filter-tabs { display: flex; flex-wrap: wrap; gap: 0.5rem; }\n\n    .tab-btn {\n      background: var(--bg-panel); color: var(--text-muted);\n      border: 1px solid var(--border-subtle); padding: 0.45rem 0.9rem;\n      border-radius: var(--radius-sm); font-family: var(--font-mono);\n      font-size: 0.8rem; cursor: pointer; transition: all 0.15s ease;\n    }\n    .tab-btn:hover { color: var(--text-main); border-color: var(--border-strong); }\n    .tab-btn.active { background: var(--gold-glow); color: var(--gold-bright); border-color: var(--gold); font-weight: 600; }\n\n    .search-input {\n      background: var(--bg-input); border: 1px solid var(--border-subtle);\n      color: var(--text-main); padding: 0.55rem 0.85rem;\n      border-radius: var(--radius-sm); font-family: var(--font-mono);\n      font-size: 0.82rem; min-width: 260px; outline: none;\n    }\n    .search-input:focus { border-color: var(--gold); }\n\n    .tools-grid {\n      display: grid;\n      grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));\n      gap: 1.2rem;\n    }\n\n    .tool-card {\n      background: var(--bg-panel);\n      border: 1px solid var(--border-subtle);\n      border-radius: var(--radius-md);\n      padding: 1.3rem;\n      display: flex;\n      flex-direction: column;\n      justify-content: space-between;\n      gap: 1rem;\n      transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;\n    }\n    .tool-card:hover {\n      transform: translateY(-2px);\n      border-color: var(--border-strong);\n      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);\n    }\n\n    .tag-row { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.65rem; }\n    .cat-badge {\n      font-family: var(--font-mono); font-size: 0.72rem; text-transform: uppercase;\n      letter-spacing: 0.08em; padding: 0.22rem 0.55rem; border-radius: 4px;\n      background: var(--crimson-soft); color: #f09aa8;\n      border: 1px solid rgba(168, 40, 62, 0.45);\n    }\n\n    .tool-title { font-size: 1.12rem; font-weight: 700; color: var(--text-main); margin-bottom: 0.45rem; }\n    .tool-desc { font-size: 0.9rem; color: var(--text-muted); white-space: pre-wrap; word-break: break-word; }\n\n    .btn {\n      display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;\n      padding: 0.6rem 1.05rem; border-radius: var(--radius-sm); font-weight: 600;\n      font-size: 0.84rem; cursor: pointer; transition: all 0.18s ease;\n      border: 1px solid transparent;\n    }\n    .btn-gold {\n      background: linear-gradient(135deg, var(--gold-bright), var(--gold));\n      color: #0b0a07; box-shadow: 0 4px 16px rgba(201, 162, 75, 0.2);\n    }\n    .btn-gold:hover { filter: brightness(1.06); transform: translateY(-1px); }\n    .btn-outline { background: var(--bg-panel); color: var(--text-main); border-color: var(--border-strong); }\n    .btn-outline:hover { border-color: var(--gold-bright); color: var(--gold-bright); }\n\n    .mono { font-family: var(--font-mono); }\n\n    /* Add Tool Modal */\n    .modal-backdrop {\n      position: fixed; inset: 0; background: rgba(4, 4, 6, 0.8);\n      backdrop-filter: blur(6px); display: none; align-items: center;\n      justify-content: center; padding: 1rem; z-index: 60;\n    }\n    .modal-backdrop.open { display: flex; }\n    .modal {\n      width: 100%; max-width: 520px; background: var(--bg-panel);\n      border: 1px solid var(--border-strong); border-radius: var(--radius-lg);\n      padding: 1.5rem; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.75);\n    }\n    .modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }\n    .modal-head h2 { font-family: var(--font-display); font-size: 1.25rem; color: var(--gold-bright); }\n    .close-btn {\n      background: transparent; border: 1px solid var(--border-subtle); color: var(--text-muted);\n      width: 32px; height: 32px; border-radius: var(--radius-sm); cursor: pointer; font-size: 1.1rem;\n    }\n    .form-group { margin-bottom: 1rem; }\n    .form-group label {\n      display: block; font-family: var(--font-mono); font-size: 0.75rem;\n      text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); margin-bottom: 0.35rem;\n    }\n    .form-group input, .form-group select, .form-group textarea {\n      width: 100%; background: var(--bg-input); border: 1px solid var(--border-strong);\n      color: var(--text-main); padding: 0.65rem 0.85rem; border-radius: var(--radius-sm);\n      font-size: 0.9rem; outline: none;\n    }\n    .form-group textarea { min-height: 110px; resize: vertical; }\n    .status-msg { margin-top: 0.75rem; font-family: var(--font-mono); font-size: 0.8rem; }\n    .status-msg.ok { color: var(--success); }\n    .status-msg.err { color: var(--danger); }\n\n    footer {\n      max-width: 1220px; margin: 2rem auto 0; padding: 1.75rem 1.5rem 2.5rem;\n      border-top: 1px solid var(--border-subtle); display: flex; flex-wrap: wrap;\n      align-items: center; justify-content: space-between; gap: 1rem;\n      font-size: 0.82rem; color: var(--text-dim);\n    }\n\n    @media (max-width: 780px) {\n      .search-input { width: 100%; }\n    }\n  </style>\n</head>\n<body>\n  <main class=\"section\">\n    <div class=\"page-head\">\n      <div>\n        <div class=\"eyebrow\">UNIT 1819 &bull; ARSENAL &bull; DISCORD SYNCED</div>\n        <h1>Operator <span>Tool Repository</span></h1>\n        <p>\n          Field-tested utilities, scripts, and CTF frameworks curated by Norwich University Flagsmiths\n          operators in Discord <code>#tool-repository</code>.\n        </p>\n      </div>\n      <div style=\"display:flex;align-items:center;gap:0.85rem;flex-wrap:wrap;\">\n        <span class=\"mono\" id=\"toolCount\" style=\"font-size:0.84rem;color:var(--text-muted);\">Loading tools...</span>\n        <a href=\"/add-tool\" id=\"openAddToolBtn\" class=\"btn btn-gold\">+ Add Tool</a>\n      </div>\n    </div>\n\n    <div class=\"controls-bar\">\n      <div class=\"filter-tabs\" id=\"categoryTabs\" role=\"tablist\" aria-label=\"Tool categories\"></div>\n      <input\n        type=\"search\"\n        id=\"toolSearch\"\n        class=\"search-input\"\n        placeholder=\"Search tools, tags, or descriptions...\"\n        aria-label=\"Search tools\"\n      />\n    </div>\n\n    <div class=\"tools-grid\" id=\"toolsGrid\"></div>\n  </main>\n\n  <footer>\n    <div class=\"mono\">NORWICH UNIVERSITY FLAGSMITHS &bull; UNIT 1819 &bull; EST. 2026</div>\n    <div>CRAFT &middot; BREAK &middot; PWN</div>\n  </footer>\n\n  <!-- Add Tool Modal -->\n  <div class=\"modal-backdrop\" id=\"addToolModal\" role=\"dialog\" aria-modal=\"true\">\n    <div class=\"modal\">\n      <div class=\"modal-head\">\n        <h2>Submit Tool to Repository</h2>\n        <button type=\"button\" class=\"close-btn\" id=\"closeAddModalBtn\">&times;</button>\n      </div>\n      <form id=\"addToolForm\">\n        <div class=\"form-group\">\n          <label for=\"newToolTitle\">Tool Name / Title</label>\n          <input type=\"text\" id=\"newToolTitle\" placeholder=\"e.g. Gobuster (Directory Busting)\" maxlength=\"100\" required />\n        </div>\n        <div class=\"form-group\">\n          <label for=\"newToolCategory\">Category Tag</label>\n          <input type=\"text\" id=\"newToolCategory\" list=\"categorySuggestions\" placeholder=\"e.g. OSINT, Web, Forensics...\" required />\n          <datalist id=\"categorySuggestions\"></datalist>\n        </div>\n        <div class=\"form-group\">\n          <label for=\"newToolDesc\">Description &amp; Link</label>\n          <textarea id=\"newToolDesc\" placeholder=\"What does it do? Include GitHub / docs URL if helpful.\" required></textarea>\n        </div>\n        <div style=\"display:flex;gap:0.75rem;\">\n          <button type=\"submit\" class=\"btn btn-gold\" style=\"flex:1;\">Post to Discord &amp; Site</button>\n          <button type=\"button\" class=\"btn btn-outline\" id=\"cancelAddModalBtn\">Cancel</button>\n        </div>\n        <div class=\"status-msg\" id=\"addToolStatus\"></div>\n      </form>\n    </div>\n  </div>\n\n  <!-- UNIT1819_TOOLS_CONFIG_START -->\n  <script id=\"toolsConfig\" type=\"application/json\">\n{\n  \"botApiUrl\": \"\",\n  \"allowSiteSubmissions\": true,\n  \"addToolPageUrl\": \"/add-tool\",\n  \"discordButtonLabel\": \"Open Post in Discord\",\n  \"externalButtonLabel\": \"Link to Tool\",\n  \"availableCategories\": [\"OSINT\", \"Web\", \"Forensics\", \"Reverse Engineering\", \"Binary / Pwn\", \"Network Log Analyst\", \"Crypto\"]\n}\n  </script>\n  <!-- UNIT1819_TOOLS_CONFIG_END -->\n\n  <!-- UNIT1819_TOOLS_DATA_START -->\n  <script id=\"toolsData\" type=\"application/json\">\n[]\n  </script>\n  <!-- UNIT1819_TOOLS_DATA_END -->\n\n  <script>\n    let TOOLS = [];\n    let TOOLS_CFG = { botApiUrl: \"\", allowSiteSubmissions: true, availableCategories: [] };\n    try {\n      TOOLS = JSON.parse(document.getElementById(\"toolsData\").textContent.trim() || \"[]\");\n    } catch { TOOLS = []; }\n    try {\n      TOOLS_CFG = { ...TOOLS_CFG, ...JSON.parse(document.getElementById(\"toolsConfig\").textContent.trim() || \"{}\") };\n    } catch {}\n\n    let activeCategory = \"ALL\";\n    let searchQuery = \"\";\n\n    const addBtn = document.getElementById(\"openAddToolBtn\");\n    if (TOOLS_CFG.allowSiteSubmissions === false) {\n      addBtn.style.display = \"none\";\n    } else if (TOOLS_CFG.addToolPageUrl) {\n      addBtn.setAttribute(\"href\", TOOLS_CFG.addToolPageUrl);\n    }\n\n    function escapeHtml(str) {\n      return String(str || \"\")\n        .replace(/&/g, \"&amp;\")\n        .replace(/</g, \"&lt;\")\n        .replace(/>/g, \"&gt;\")\n        .replace(/\"/g, \"&quot;\");\n    }\n\n    function renderTabs() {\n      const catSet = new Set();\n      TOOLS.forEach(t => (t.categories || [\"Uncategorized\"]).forEach(c => catSet.add(c)));\n      const cats = [\"ALL\", ...[...catSet].sort((a, b) => a.localeCompare(b))];\n\n      document.getElementById(\"categoryTabs\").innerHTML = cats.map(c => `\n        <button type=\"button\" class=\"tab-btn ${c === activeCategory ? \"active\" : \"\"}\" onclick=\"setCategory('${escapeHtml(c)}')\">\n          ${c === \"ALL\" ? \"All\" : escapeHtml(c)}\n        </button>\n      `).join(\"\");\n\n      const dlCats = new Set([...(TOOLS_CFG.availableCategories || []), ...catSet]);\n      document.getElementById(\"categorySuggestions\").innerHTML = [...dlCats].sort().map(c => `<option value=\"${escapeHtml(c)}\"></option>`).join(\"\");\n    }\n\n    window.setCategory = function(cat) {\n      activeCategory = cat;\n      renderTabs();\n      renderTools();\n    };\n\n    function renderTools() {\n      const q = searchQuery.trim().toLowerCase();\n      const filtered = TOOLS.filter(t => {\n        const cats = t.categories || [\"Uncategorized\"];\n        const matchCat = activeCategory === \"ALL\" || cats.includes(activeCategory);\n        const matchQ = !q ||\n          (t.title || \"\").toLowerCase().includes(q) ||\n          (t.description || \"\").toLowerCase().includes(q) ||\n          cats.some(c => c.toLowerCase().includes(q));\n        return matchCat && matchQ;\n      });\n\n      document.getElementById(\"toolCount\").textContent = `Showing ${filtered.length} of ${TOOLS.length} tools`;\n\n      const grid = document.getElementById(\"toolsGrid\");\n      if (!filtered.length) {\n        grid.innerHTML = `<div class=\"tool-card\" style=\"grid-column:1/-1;text-align:center;color:var(--text-muted);\">No tools match your filter yet.</div>`;\n        return;\n      }\n\n      const renderCard = (t) => `\n        <article class=\"tool-card\">\n          <div>\n            <div class=\"tag-row\">\n              ${(t.categories || [\"Uncategorized\"]).map(c => `<span class=\"cat-badge\">${escapeHtml(c)}</span>`).join(\"\")}\n            </div>\n            <h2 class=\"tool-title\">${escapeHtml(t.title)}</h2>\n            <p class=\"tool-desc\">${escapeHtml(t.description)}</p>\n          </div>\n          <div>\n            <a href=\"${escapeHtml(t.url)}\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"btn btn-gold\" style=\"width:100%;\">\n              ${/^https?:\\/\\/(discord\\.com|discordapp\\.com)\\/channels\\//i.test(t.url || \"\") ? escapeHtml(TOOLS_CFG.discordButtonLabel || \"Open Post in Discord\") : escapeHtml(TOOLS_CFG.externalButtonLabel || \"Link to Tool\")} &rarr;\n            </a>\n          </div>\n        </article>\n      `;\n\n      if (activeCategory !== \"ALL\") {\n        grid.innerHTML = filtered.map(renderCard).join(\"\");\n        return;\n      }\n\n      const byCat = new Map();\n      filtered.forEach(t => {\n        const cats = (t.categories && t.categories.length) ? t.categories : [\"Uncategorized\"];\n        cats.forEach(c => {\n          if (!byCat.has(c)) byCat.set(c, []);\n          byCat.get(c).push(t);\n        });\n      });\n\n      const sortedCats = [...byCat.keys()].sort((a, b) => a.localeCompare(b));\n      grid.innerHTML = sortedCats.map(cat => `\n        <div style=\"grid-column:1/-1;margin-top:0.8rem;padding-bottom:0.45rem;border-bottom:1px solid var(--border-subtle);display:flex;justify-content:space-between;align-items:baseline;\">\n          <h2 style=\"font-family:var(--font-display);font-size:1.3rem;color:var(--gold-bright);letter-spacing:0.05em;\">${escapeHtml(cat)}</h2>\n          <span class=\"mono\" style=\"font-size:0.78rem;color:var(--text-muted);\">${byCat.get(cat).length} tool(s)</span>\n        </div>\n        ${byCat.get(cat).map(renderCard).join(\"\")}\n      `).join(\"\");\n    }\n\n    // Add Tool Modal logic\n    const modal = document.getElementById(\"addToolModal\");\n    const statusEl = document.getElementById(\"addToolStatus\");\n    const closeModal = () => modal.classList.remove(\"open\");\n    addBtn.addEventListener(\"click\", () => {\n      statusEl.textContent = \"\";\n      statusEl.className = \"status-msg\";\n      modal.classList.add(\"open\");\n    });\n    document.getElementById(\"closeAddModalBtn\").addEventListener(\"click\", closeModal);\n    document.getElementById(\"cancelAddModalBtn\").addEventListener(\"click\", closeModal);\n    modal.addEventListener(\"click\", (e) => { if (e.target === modal) closeModal(); });\n\n    document.getElementById(\"addToolForm\").addEventListener(\"submit\", async (e) => {\n      e.preventDefault();\n      const title = document.getElementById(\"newToolTitle\").value.trim();\n      const category = document.getElementById(\"newToolCategory\").value.trim();\n      const description = document.getElementById(\"newToolDesc\").value.trim();\n\n      const apiBase = String(TOOLS_CFG.botApiUrl || \"\").trim().replace(/\\/+$/, \"\");\n      if (!apiBase) {\n        statusEl.className = \"status-msg err\";\n        statusEl.textContent = \"Bot Public URL is not set in the Bot Admin Panel (Tools Sync tab). Post this tool in Discord #tool-repository instead.\";\n        return;\n      }\n\n      statusEl.className = \"status-msg\";\n      statusEl.textContent = \"Submitting to Discord & CTFd...\";\n\n      try {\n        const res = await fetch(`${apiBase}/api/tools/submit`, {\n          method: \"POST\",\n          headers: { \"Content-Type\": \"application/json\" },\n          body: JSON.stringify({ title, category, description })\n        });\n        const data = await res.json();\n        if (!res.ok) throw new Error(data.error || \"Submission failed\");\n\n        TOOLS.unshift({\n          title,\n          description,\n          categories: [category],\n          url: data.url || \"#\"\n        });\n        renderTabs();\n        renderTools();\n        statusEl.className = \"status-msg ok\";\n        statusEl.textContent = \"Tool posted to Discord #tool-repository and synced to /tools!\";\n        document.getElementById(\"addToolForm\").reset();\n        setTimeout(closeModal, 1200);\n      } catch (err) {\n        statusEl.className = \"status-msg err\";\n        statusEl.textContent = `Could not reach bot API: ${err.message}`;\n      }\n    });\n\n    document.getElementById(\"toolSearch\").addEventListener(\"input\", (e) => {\n      searchQuery = e.target.value;\n      renderTools();\n    });\n\n    renderTabs();\n    renderTools();\n  </script>\n</body>\n</html>";
const DEFAULT_ADD_TOOL_HTML = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n  <title>Submit Tool // Norwich University Flagsmiths</title>\n  <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n  <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n  <link href=\"https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap\" rel=\"stylesheet\">\n  <style>\n    :root {\n      --bg-void: #08080a;\n      --bg-panel: #101014;\n      --bg-elevated: #16161c;\n      --bg-input: #0b0b0e;\n      --gold: #c9a24b;\n      --gold-bright: #e4c16f;\n      --gold-glow: rgba(201, 162, 75, 0.14);\n      --crimson: #7f1d2d;\n      --crimson-soft: rgba(127, 29, 45, 0.24);\n      --text-main: #f3efe6;\n      --text-muted: #a69f91;\n      --text-dim: #6f6a60;\n      --border-subtle: rgba(201, 162, 75, 0.18);\n      --border-strong: rgba(201, 162, 75, 0.42);\n      --success: #38b778;\n      --danger: #e04f5f;\n      --radius-sm: 6px;\n      --radius-md: 12px;\n      --radius-lg: 18px;\n      --font-display: 'Cinzel', Georgia, serif;\n      --font-sans: 'Inter', system-ui, -apple-system, sans-serif;\n      --font-mono: 'JetBrains Mono', monospace;\n    }\n\n    * { box-sizing: border-box; margin: 0; padding: 0; }\n\n    body {\n      background-color: var(--bg-void);\n      color: var(--text-main);\n      font-family: var(--font-sans);\n      line-height: 1.6;\n      min-height: 100vh;\n      background-image:\n        radial-gradient(circle at 50% 0%, rgba(201, 162, 75, 0.08), transparent 55%),\n        radial-gradient(circle at 85% 20%, rgba(127, 29, 45, 0.08), transparent 45%),\n        linear-gradient(to right, rgba(201, 162, 75, 0.03) 1px, transparent 1px),\n        linear-gradient(to bottom, rgba(201, 162, 75, 0.03) 1px, transparent 1px);\n      background-size: 100% 100%, 100% 100%, 48px 48px, 48px 48px;\n    }\n\n    a { color: inherit; text-decoration: none; }\n    button, input, select, textarea { font-family: inherit; }\n\n    body .navbar,\n    body nav.navbar,\n    body .navbar.bg-dark,\n    body .navbar-dark {\n      --bs-dark-rgb: 8, 8, 10;\n      --bs-navbar-color: #a69f91;\n      --bs-navbar-hover-color: #e4c16f;\n      --bs-navbar-active-color: #e4c16f;\n      background-color: #08080a !important;\n      background-image: none !important;\n      border-bottom: 1px solid rgba(201, 162, 75, 0.24) !important;\n    }\n    body .navbar .nav-link, body .navbar .navbar-brand, body .navbar .dropdown-toggle { color: #a69f91 !important; }\n    body .navbar .nav-link:hover, body .navbar .nav-link.active { color: #e4c16f !important; }\n\n    .container { max-width: 760px; margin: 2.5rem auto; padding: 0 1.5rem 3rem; }\n\n    .eyebrow {\n      display: inline-flex; align-items: center; gap: 0.5rem;\n      font-family: var(--font-mono); font-size: 0.76rem; letter-spacing: 0.15em;\n      text-transform: uppercase; color: var(--gold); background: var(--gold-glow);\n      border: 1px solid var(--border-subtle); padding: 0.35rem 0.8rem;\n      border-radius: 999px; margin-bottom: 1rem;\n    }\n\n    .card {\n      background: var(--bg-panel); border: 1px solid var(--border-subtle);\n      border-radius: var(--radius-lg); padding: 1.8rem;\n    }\n\n    h1 {\n      font-family: var(--font-display); font-size: 1.85rem;\n      color: var(--text-main); margin-bottom: 0.45rem;\n    }\n    h1 span { color: var(--gold-bright); }\n    .muted { color: var(--text-muted); font-size: 0.92rem; margin-bottom: 1.35rem; }\n\n    .form-group { margin-bottom: 1.1rem; }\n    label {\n      display: block; font-family: var(--font-mono); font-size: 0.75rem;\n      text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); margin-bottom: 0.4rem;\n    }\n    input, select, textarea {\n      width: 100%; background: var(--bg-input); border: 1px solid var(--border-strong);\n      color: var(--text-main); padding: 0.7rem 0.85rem; border-radius: var(--radius-sm);\n      font-size: 0.92rem; outline: none;\n    }\n    input:focus, textarea:focus { border-color: var(--gold-bright); }\n    textarea { min-height: 120px; resize: vertical; }\n\n    .btn {\n      display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;\n      padding: 0.75rem 1.3rem; border-radius: var(--radius-sm); font-weight: 600;\n      font-size: 0.9rem; cursor: pointer; border: 1px solid transparent; transition: all 0.18s ease;\n    }\n    .btn-gold { background: linear-gradient(135deg, var(--gold-bright), var(--gold)); color: #0b0a07; }\n    .btn-gold:hover { filter: brightness(1.06); }\n    .btn-outline { background: var(--bg-panel); color: var(--text-main); border-color: var(--border-strong); }\n    .btn-outline:hover { border-color: var(--gold-bright); color: var(--gold-bright); }\n\n    .auth-box {\n      background: var(--bg-elevated); border: 1px solid var(--border-subtle);\n      border-radius: var(--radius-md); padding: 1.4rem; text-align: center;\n    }\n\n    .status-banner {\n      margin-top: 1rem; padding: 0.85rem 1rem; border-radius: var(--radius-sm);\n      font-family: var(--font-mono); font-size: 0.82rem; display: none;\n    }\n    .status-banner.ok { display: block; background: rgba(56, 183, 120, 0.12); border: 1px solid rgba(56, 183, 120, 0.45); color: var(--success); }\n    .status-banner.err { display: block; background: var(--crimson-soft); border: 1px solid rgba(168, 40, 62, 0.55); color: #f7c5ce; }\n    .hidden { display: none !important; }\n  </style>\n</head>\n<body>\n  <main class=\"container\">\n    <div class=\"card\">\n      <div class=\"eyebrow\">UNIT 1819 &bull; TOOL REPOSITORY</div>\n      <h1>Submit a <span>New Tool</span></h1>\n      <p class=\"muted\">\n        Add a utility, script, or framework to the Unit 1819 Tool Repository. Approved submissions sync to Discord <code>#tool-repository</code> and appear on <a href=\"/tools\" style=\"color:var(--gold-bright);text-decoration:underline;\">/tools</a>.\n      </p>\n\n      <div id=\"authRequiredBox\" class=\"auth-box hidden\">\n        <h2 style=\"font-family:var(--font-display);font-size:1.2rem;color:var(--gold-bright);margin-bottom:0.5rem;\">\n          CTFd Login Required\n        </h2>\n        <p class=\"muted\" style=\"margin-bottom:1rem;\">\n          You must be signed into your CTFd account (and have the required Discord role if enabled) to submit a tool.\n        </p>\n        <div style=\"display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;\">\n          <a href=\"/login?next=/add-tool\" class=\"btn btn-gold\">Login to CTFd &rarr;</a>\n          <a href=\"/tools\" class=\"btn btn-outline\">Back to Tools</a>\n        </div>\n      </div>\n\n      <form id=\"submitToolForm\" class=\"hidden\">\n        <div id=\"signedInBanner\" style=\"font-family:var(--font-mono);font-size:0.8rem;color:var(--text-muted);margin-bottom:1rem;\">\n          Signed in as: <strong id=\"ctfdUserLabel\" style=\"color:var(--gold-bright);\">...</strong>\n        </div>\n\n        <div class=\"form-group\">\n          <label for=\"toolName\">Tool Name *</label>\n          <input type=\"text\" id=\"toolName\" placeholder=\"e.g. Gobuster\" maxlength=\"100\" required />\n        </div>\n\n        <div class=\"form-group\">\n          <label for=\"toolCategory\">Category Tag *</label>\n          <input type=\"text\" id=\"toolCategory\" list=\"catOptions\" placeholder=\"e.g. OSINT, Web, Forensics...\" required />\n          <datalist id=\"catOptions\">\n            <option value=\"OSINT\"></option>\n            <option value=\"Web\"></option>\n            <option value=\"Forensics\"></option>\n            <option value=\"Reverse Engineering\"></option>\n            <option value=\"Binary / Pwn\"></option>\n            <option value=\"Network Log Analyst\"></option>\n            <option value=\"Crypto\"></option>\n          </datalist>\n        </div>\n\n        <div class=\"form-group\">\n          <label for=\"toolDesc\">Tool Description *</label>\n          <textarea id=\"toolDesc\" placeholder=\"Describe what the tool does and how operators use it.\" required></textarea>\n        </div>\n\n        <div class=\"form-group\">\n          <label for=\"toolLink\">Link to Tool *</label>\n          <input type=\"url\" id=\"toolLink\" placeholder=\"https://github.com/... or https://discord.com/channels/...\" required />\n        </div>\n\n        <div style=\"display:flex;gap:0.75rem;flex-wrap:wrap;\">\n          <button type=\"submit\" class=\"btn btn-gold\" style=\"flex:1;\">Submit Tool</button>\n          <a href=\"/tools\" class=\"btn btn-outline\">Back to /tools</a>\n        </div>\n\n        <div id=\"submitStatus\" class=\"status-banner\" role=\"status\"></div>\n      </form>\n    </div>\n  </main>\n\n  <!-- UNIT1819_ADD_TOOL_CONFIG_START -->\n  <script id=\"addToolConfig\" type=\"application/json\">\n{\n  \"botApiUrl\": \"\",\n  \"requireCtfdLogin\": true\n}\n  </script>\n  <!-- UNIT1819_ADD_TOOL_CONFIG_END -->\n\n  <script>\n    let CFG = { botApiUrl: \"\", requireCtfdLogin: true };\n    try {\n      CFG = { ...CFG, ...JSON.parse(document.getElementById(\"addToolConfig\").textContent.trim() || \"{}\") };\n    } catch {}\n\n    let currentUser = null;\n    const authBox = document.getElementById(\"authRequiredBox\");\n    const formEl = document.getElementById(\"submitToolForm\");\n    const statusEl = document.getElementById(\"submitStatus\");\n\n    async function checkAuth() {\n      try {\n        const res = await fetch(\"/api/v1/users/me\");\n        if (res.ok) {\n          const payload = await res.json();\n          if (payload?.data?.id) {\n            currentUser = payload.data;\n            document.getElementById(\"ctfdUserLabel\").textContent = `${currentUser.name} (ID #${currentUser.id})`;\n            authBox.classList.add(\"hidden\");\n            formEl.classList.remove(\"hidden\");\n            return;\n          }\n        }\n      } catch {}\n\n      if (CFG.requireCtfdLogin !== false) {\n        authBox.classList.remove(\"hidden\");\n        formEl.classList.add(\"hidden\");\n      } else {\n        document.getElementById(\"ctfdUserLabel\").textContent = \"Guest\";\n        authBox.classList.add(\"hidden\");\n        formEl.classList.remove(\"hidden\");\n      }\n    }\n\n    formEl.addEventListener(\"submit\", async (e) => {\n      e.preventDefault();\n      const title = document.getElementById(\"toolName\").value.trim();\n      const category = document.getElementById(\"toolCategory\").value.trim();\n      const description = document.getElementById(\"toolDesc\").value.trim();\n      const toolUrl = document.getElementById(\"toolLink\").value.trim();\n\n      const apiBase = String(CFG.botApiUrl || \"\").trim().replace(/\\/+$/, \"\");\n      if (!apiBase) {\n        statusEl.className = \"status-banner err\";\n        statusEl.textContent = \"Bot Public URL is not configured in the Bot Admin Panel (Tools Sync tab).\";\n        return;\n      }\n\n      statusEl.className = \"status-banner\";\n      statusEl.style.display = \"block\";\n      statusEl.textContent = \"Submitting tool...\";\n\n      try {\n        const res = await fetch(`${apiBase}/api/tools/submit`, {\n          method: \"POST\",\n          headers: { \"Content-Type\": \"application/json\" },\n          body: JSON.stringify({\n            title,\n            category,\n            description,\n            toolUrl,\n            ctfdUserId: currentUser?.id || null,\n            ctfdUsername: currentUser?.name || \"\"\n          })\n        });\n        const data = await res.json();\n        if (!res.ok) throw new Error(data.error || \"Submission failed\");\n\n        statusEl.className = \"status-banner ok\";\n        statusEl.textContent = \"Tool submitted! Synced to Discord #tool-repository and /tools.\";\n        formEl.reset();\n      } catch (err) {\n        statusEl.className = \"status-banner err\";\n        statusEl.textContent = err.message;\n      }\n    });\n\n    checkAuth();\n  </script>\n</body>\n</html>\n";
const TOOL_REPO_CHANNEL_ID = "1579165488846737408";
let isSyncingTools = false;

function isToolRepoForum(channel) {
  if (!channel || channel.type !== ChannelType.GuildForum) return false;
  if (channel.id === (botConfig.toolSync?.forumChannelId || TOOL_REPO_CHANNEL_ID)) return true;
  return channel.name.toLowerCase().replace(/[-_]+/g, " ").trim() === "tool repository";
}

function normalizeCategoryName(name) {
  return String(name || "").trim().replace(/\s+/g, " ");
}

function dedupeCategories(names) {
  const out = [];
  const seenExact = new Set();
  const seenTokens = new Set();

  const norm = (s) => normalizeCategoryName(s).toLowerCase();
  const tokenKey = (s) => norm(s).split(/\s*\/\s*|\s*\|\s*|\s*-\s*/).map(x => x.trim()).filter(Boolean).sort().join(" / ");
  const parts = (s) => norm(s).split(/\s*\/\s*|\s*\|\s*/).map(x => x.trim()).filter(Boolean);

  for (const raw of (Array.isArray(names) ? names : [])) {
    const name = normalizeCategoryName(raw);
    if (!name) continue;
    const exact = norm(name);
    if (seenExact.has(exact)) continue;

    // If this is "Forensics" and we already have "DFIR / Forensics" (or vice versa), skip duplicate
    const p = parts(name);
    let duplicate = false;

    for (const existing of out) {
      const ep = parts(existing);
      const eExact = norm(existing);
      if (eExact === exact) { duplicate = true; break; }
      // same token set (order-insensitive)
      const tk = tokenKey(name);
      const etk = tokenKey(existing);
      if (tk && etk && tk === etk) { duplicate = true; break; }
      // one is subset of other's slash-parts (e.g. Forensics vs DFIR / Forensics)
      const pSet = new Set(p);
      const epSet = new Set(ep);
      const pAllInE = p.length > 0 && p.every(x => epSet.has(x));
      const eAllInP = ep.length > 0 && ep.every(x => pSet.has(x));
      if (pAllInE || eAllInP) {
        // keep the more descriptive (more parts, then longer)
        if ((p.length > ep.length) || (p.length === ep.length && name.length > existing.length)) {
          const idx = out.indexOf(existing);
          if (idx >= 0) out[idx] = name;
          seenExact.delete(eExact);
          seenExact.add(exact);
        }
        duplicate = true;
        break;
      }
    }

    if (duplicate) continue;
    seenExact.add(exact);
    out.push(name);
  }

  return out.sort((a,b)=>a.localeCompare(b));
}

function getToolRepoForums() {
  const tsCfg = botConfig.toolSync || DEFAULT_CONFIG.toolSync;
  const configuredId = String(tsCfg.forumChannelId || TOOL_REPO_CHANNEL_ID).trim();
  const out = [];
  const seen = new Set();

  for (const guild of client.guilds.cache.values()) {
    let forum = null;
    if (configuredId) {
      const c = guild.channels.cache.get(configuredId);
      if (c && c.type === ChannelType.GuildForum) forum = c;
    }
    if (!forum) {
      forum = guild.channels.cache.find((c) => isToolRepoForum(c)) || null;
    }
    if (forum && forum.type === ChannelType.GuildForum && !seen.has(forum.id)) {
      seen.add(forum.id);
      out.push({
        guildId: guild.id,
        guildName: guild.name,
        channelId: forum.id,
        channelName: forum.name,
        forum
      });
    }
  }
  return out;
}

async function syncToolRepositoryToCtfd() {
  if (isSyncingTools) return;
  if (!botConfig.ctfd?.enabled || !botConfig.ctfd?.baseUrl || !botConfig.ctfd?.apiToken) return;

  isSyncingTools = true;
  try {
    const tsCfg = botConfig.toolSync || DEFAULT_CONFIG.toolSync;
    if (tsCfg.enabled === false) return;
    const targetChannelId = tsCfg.forumChannelId || TOOL_REPO_CHANNEL_ID;
    let forum = await client.channels.fetch(targetChannelId).catch(() => null);
    if (!forum) {
      for (const guild of client.guilds.cache.values()) {
        forum = guild.channels.cache.find((c) => isToolRepoForum(c));
        if (forum) break;
      }
    }
    if (!forum || forum.type !== ChannelType.GuildForum) return;

    const active = await forum.threads.fetchActive().catch(() => null);
    const archived = await forum.threads.fetchArchived({ limit: 100 }).catch(() => null);

    const threadMap = new Map();
    if (active?.threads) {
      for (const [id, th] of active.threads) threadMap.set(id, th);
    }
    if (archived?.threads) {
      for (const [id, th] of archived.threads) threadMap.set(id, th);
    }

    const targetRoute = String(tsCfg.ctfdPageRoute || "tools").trim().toLowerCase();
    const targetTitle = String(tsCfg.ctfdPageTitle || "Tool Repository").trim();
    const existing = await ctfdFindPage(targetRoute, targetTitle);
    const markerRegex = /(<script[^>]*id=["']toolsData["'][^>]*>)([\s\S]*?)(<\/script>)/i;

    // Step 1: Site -> Discord Forum (pull any tools on CTFd /tools not yet posted in Discord forum)
    if (existing?.content && markerRegex.test(existing.content)) {
      const m = existing.content.match(markerRegex);
      let siteTools = [];
      try {
        siteTools = JSON.parse((m?.[2] || "[]").trim());
      } catch {
        siteTools = [];
      }

      const existingTitles = new Set(
        [...threadMap.values()].map((th) => String(th.name || "").trim().toLowerCase())
      );

      for (const st of siteTools) {
        const cleanTitle = String(st.title || "").trim();
        if (!cleanTitle) continue;
        if (existingTitles.has(cleanTitle.toLowerCase())) continue;

        const wantCats = Array.isArray(st.categories) ? st.categories : [];
        let matchedTagIds = wantCats
          .map((catName) =>
            forum.availableTags.find(
              (t) => t.name.toLowerCase() === String(catName).trim().toLowerCase()
            )?.id
          )
          .filter(Boolean);

        // Forum requires at least 1 tag if availableTags exist
        if (matchedTagIds.length === 0 && forum.availableTags.length > 0) {
          matchedTagIds = [forum.availableTags[0].id];
        }

        const created = await forum.threads
          .create({
            name: cleanTitle.slice(0, 100),
            message: {
              content: String(st.description || "Synced from CTFd Tool Repository.").slice(0, 2000)
            },
            ...(matchedTagIds.length > 0 ? { appliedTags: matchedTagIds.slice(0, 5) } : {})
          })
          .catch((err) => {
            console.error(`[CTFD_TOOLS] Failed creating forum post for "${cleanTitle}":`, err.message);
            return null;
          });

        if (created) {
          threadMap.set(created.id, created);
          existingTitles.add(cleanTitle.toLowerCase());
          addAuditLog("CTFD_TOOLS", "System", `Created Discord forum post "${cleanTitle}" from CTFd /tools`);
        }
      }
    }

    // Step 2: Discord Forum -> Site (build categorized tools list and update CTFd /tools)
    const toolItems = [];
    const byCategory = new Map();
    const noPostFlag = String(tsCfg.noPostKeyword || "#nopost").trim().toLowerCase();
    const reqDiscordRoles = Array.isArray(tsCfg.discordPostRoleIds) ? tsCfg.discordPostRoleIds.filter(Boolean) : [];
    for (const thread of threadMap.values()) {
      const starter = await thread.fetchStarterMessage().catch(() => null);
      const rawDesc = (starter?.content || "No description provided.").trim();
      if (noPostFlag && rawDesc.toLowerCase().includes(noPostFlag)) {
        continue;
      }

      if (reqDiscordRoles.length > 0) {
        const authorId = starter?.author?.id || thread.ownerId;
        if (authorId && authorId !== client.user?.id) {
          const authorMember = await forum.guild.members.fetch(authorId).catch(() => null);
          const hasRole = authorMember && reqDiscordRoles.some((rid) => authorMember.roles.cache.has(rid));
          if (!hasRole) continue;
        }
      }

      const linkMatch = rawDesc.match(/^Tool Link:\s*(https?:\/\/\S+)/im);
      const externalUrl = linkMatch ? linkMatch[1].trim() : "";
      const submittedByMatch = rawDesc.match(/^Submitted by:\s*(.+)$/im);
      let submittedBy = submittedByMatch ? String(submittedByMatch[1]).trim() : "";

      if (!submittedBy) {
        const authorId = starter?.author?.id || thread.ownerId;
        if (authorId && authorId !== client.user?.id) {
          const authorMember = await forum.guild.members.fetch(authorId).catch(() => null);
          submittedBy = resolveToolSubmitterName(authorMember);
        }
      } else {
        submittedBy = stripPointsFromName(submittedBy);
      }

      const cleanDescription = rawDesc
        .replace(/^Tool Link:\s*https?:\/\/\S+\s*/im, "")
        .replace(/^Submitted by:\s*.+$/im, "")
        .trim() || rawDesc;

      const tagNames = (thread.appliedTags || [])
        .map((tid) => forum.availableTags.find((t) => t.id === tid)?.name)
        .filter(Boolean);
      const categories = tagNames.length > 0 ? tagNames : ["Uncategorized"];

      const item = {
        title: thread.name,
        description: cleanDescription,
        categories,
        url: externalUrl || thread.url || `https://discord.com/channels/${forum.guild.id}/${thread.id}`,
        ...(submittedBy ? { submittedBy } : {})
      };
      toolItems.push(item);

      for (const cat of categories) {
        if (!byCategory.has(cat)) byCategory.set(cat, []);
        byCategory.get(cat).push(item);
      }
    }
    toolItems.sort((a, b) => a.title.localeCompare(b.title));

    const localToolsHtmlPath = path.join(__dirname, "tools.html");
    let htmlTemplate = DEFAULT_TOOLS_HTML;
    if (fs.existsSync(localToolsHtmlPath)) {
      htmlTemplate = fs.readFileSync(localToolsHtmlPath, "utf8");
    } else if (existing?.content && markerRegex.test(existing.content)) {
      htmlTemplate = existing.content;
    }

    let content = "";
    let format = "markdown";
    if (htmlTemplate && markerRegex.test(htmlTemplate)) {
      const safeJson = JSON.stringify(toolItems, null, 2).replace(/<\/script>/gi, "<\\/script>");
      content = htmlTemplate.replace(markerRegex, `$1\n${safeJson}\n  $3`);
      const cfgRegex = /(<script[^>]*id=["']toolsConfig["'][^>]*>)([\s\S]*?)(<\/script>)/i;
      if (cfgRegex.test(content)) {
        const toolsCfgPayload = {
          botApiUrl: tsCfg.publicBotUrl || "",
          allowSiteSubmissions: tsCfg.allowSiteSubmissions !== false,
          addToolPageUrl: "/" + String(tsCfg.addToolPageRoute || "add-tool").replace(/^\/+/, ""),
          discordButtonLabel: tsCfg.discordButtonLabel || "Open Post in Discord",
          externalButtonLabel: tsCfg.externalButtonLabel || "Link to Tool",
          availableCategories: dedupeCategories(getToolRepoForums().flatMap((f) => (f.forum.availableTags || []).map((t) => t.name))),
          discordTargets: getToolRepoForums().map((f) => ({
            guildId: f.guildId,
            guildName: f.guildName,
            channelId: f.channelId,
            channelName: f.channelName
          }))
        };
        content = content.replace(cfgRegex, `$1\n${JSON.stringify(toolsCfgPayload, null, 2)}\n  $3`);
      }
      format = "html";
    } else {
      const lines = ["# Tool Repository", "", "Tools shared by Unit 1819 operators in Discord, organized by category.", ""];
      if (byCategory.size === 0) {
        lines.push("*No tools posted in the Tool Repository yet.*");
      } else {
        for (const cat of [...byCategory.keys()].sort((a, b) => a.localeCompare(b))) {
          lines.push(`## ${cat}`, "");
          for (const tool of byCategory.get(cat).sort((a, b) => a.title.localeCompare(b.title))) {
            lines.push(`### ${tool.title}`, tool.description, "", `[Open in Discord (#tool-repository)](${tool.url})`, "", "---", "");
          }
        }
      }
      content = lines.join("\n");
    }

    const pageBody = {
      title: targetTitle || existing?.title || "Tool Repository",
      route: targetRoute || existing?.route || "tools",
      content,
      draft: false,
      hidden: false,
      auth_required: false,
      format
    };

    if (existing) {
      await ctfdRequest(`/api/v1/pages/${existing.id}`, "PATCH", pageBody);
    } else {
      await ctfdRequest("/api/v1/pages", "POST", pageBody);
    }

    if (tsCfg.allowSiteSubmissions !== false) {
      const addRoute = String(tsCfg.addToolPageRoute || "add-tool").trim().toLowerCase();
      const addTitle = String(tsCfg.addToolPageTitle || "Submit Tool").trim();
      const pagesPayloadAdd = await ctfdRequest("/api/v1/pages", "GET").catch(() => ({ data: [] }));
      const pagesAdd = Array.isArray(pagesPayloadAdd?.data) ? pagesPayloadAdd.data : [];
      const existingAdd = pagesAdd.find(
        (p) => String(p.route || "").toLowerCase() === addRoute
      );
      const localAddPath = path.join(__dirname, "add-tool.html");
      const localSubmitPath = path.join(__dirname, "submit_tool.html");
      let addTemplate = DEFAULT_ADD_TOOL_HTML;
      if (fs.existsSync(localAddPath)) addTemplate = fs.readFileSync(localAddPath, "utf8");
      else if (fs.existsSync(localSubmitPath)) addTemplate = fs.readFileSync(localSubmitPath, "utf8");
      const addCfgRegex = /(<script[^>]*id=["']addToolConfig["'][^>]*>)([\s\S]*?)(<\/script>)/i;
      if (addCfgRegex.test(addTemplate)) {
        const addCfgPayload = {
          botApiUrl: tsCfg.publicBotUrl || "",
          requireCtfdLogin: tsCfg.requireCtfdLogin !== false,
          availableCategories: dedupeCategories(getToolRepoForums().flatMap((f) => (f.forum.availableTags || []).map((t) => t.name)))
        };
        addTemplate = addTemplate.replace(addCfgRegex, `$1\n${JSON.stringify(addCfgPayload, null, 2)}\n  $3`);
      }
      const addBody = {
        title: addTitle,
        route: addRoute,
        content: addTemplate,
        draft: false,
        hidden: false,
        auth_required: tsCfg.requireCtfdLogin !== false,
        format: "html"
      };
      if (existingAdd) {
        await ctfdRequest(`/api/v1/pages/${existingAdd.id}`, "PATCH", addBody).catch(() => {});
      } else {
        await ctfdRequest("/api/v1/pages", "POST", addBody).catch(() => {});
      }
    }

    addAuditLog("CTFD_TOOLS", "System", `Synced ${threadMap.size} Tool Repository post(s) with CTFd`);
  } catch (err) {
    console.error("[CTFD_TOOLS] Sync error:", err.message);
  } finally {
    isSyncingTools = false;
  }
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

  for (const guild of client.guilds.cache.values()) {
    const member = await guild.members.fetch(discordUserId).catch(() => null);
    if (member) await evaluateRoleRules("ctfd_linked", guild, member);
  }

  addAuditLog("CTFD", discordTag, `Linked to CTFd user "${resolved.ctfdName}"`);
  const syncResult = await runCtfdSync();
  return { link: ctfdLinks[discordUserId], syncResult };
}

function applyMessageVars(template, { user = null, guild = null, extra = {} } = {}) {
  let out = String(template || "");
  if (user) {
    out = out
      .replaceAll("{user}", `<@${user.id}>`)
      .replaceAll("{username}", user.username || user.tag || "Operator");
  }
  if (guild) {
    out = out
      .replaceAll("{server}", guild.name || "")
      .replaceAll("{memberCount}", String(guild.memberCount || ""));
  }
  for (const [k, v] of Object.entries(extra)) {
    out = out.replaceAll(`{${k}}`, String(v ?? ""));
  }
  return out;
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
    console.log("[CTFD_SYNC] Scoreboard top1:", top10.length ? `${top10[0].name} (account_id=${top10[0].account_id}, score=${top10[0].score})` : "empty");
    console.log("[CTFD_SYNC] Total standings:", standings.length, "linked users:", Object.keys(ctfdLinks).length);

    let maxPoints = 0;
    const challengesPayload = await ctfdFetch("/api/v1/challenges").catch(() => null);
    if (Array.isArray(challengesPayload?.data)) {
      maxPoints = challengesPayload.data.reduce((sum, ch) => sum + (Number(ch.value) || 0), 0);
    }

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
      await guild.roles.fetch().catch((e) => console.error("[CTFD_SYNC] Failed to fetch roles for", guild.name, ":", e.message));
      console.log(`[CTFD_SYNC] Guild "${guild.name}" (${guild.id}) - bot's highest role: ${guild.members.me.roles.highest.name} (pos ${guild.members.me.roles.highest.position})`);
      console.log(`[CTFD_SYNC] Config top1RoleId="${cfg.top1RoleId}" top10RoleId="${cfg.top10RoleId}"`);
      console.log(`[CTFD_SYNC] Available roles:`, guild.roles.cache.map((r) => `${r.name}(${r.id})`).join(", "));
      for (const [discordId, link] of Object.entries(ctfdLinks)) {
        const member = await guild.members.fetch(discordId).catch(() => null);
        if (!member) {
          console.log(`[CTFD_SYNC] Linked user ${discordId} (${link.ctfdName}) not found in guild ${guild.name}`);
          continue;
        }
        let entry = null;
        if (cfg.mode === "teams") {
          if (link.ctfdTeamId) entry = byId.get(String(link.ctfdTeamId));
          if (!entry && link.ctfdTeamName) entry = byName.get(String(link.ctfdTeamName).toLowerCase());
        } else {
          if (link.ctfdId) entry = byId.get(String(link.ctfdId));
          if (!entry && link.ctfdName) entry = byName.get(String(link.ctfdName).toLowerCase());
          if (!entry) console.log(`[CTFD_SYNC] No scoreboard entry found for ${link.ctfdName} (ctfdId=${link.ctfdId})`);
        }
        console.log(`[CTFD_SYNC] Processing linked user ${member.user.tag} (ctfdId=${link.ctfdId}, accountKey=${entry ? entry.account_id : "NO ENTRY"})`);
        const displayName =
          cfg.mode === "teams"
            ? (entry?.name || link.ctfdTeamName || link.ctfdName)
            : (entry?.name || link.ctfdName);
        const points = entry ? Number(entry.score) || 0 : 0;

        const pref = getUserPref(discordId);
        let chosenBaseName = displayName;
        if (pref.nameSource === "custom" && pref.customName) {
          chosenBaseName = pref.customName;
        } else if (pref.nameSource === "discord") {
          chosenBaseName = member.user.globalName || member.user.username;
        }
        if (cfg.syncNicknames && pref.syncNickname && chosenBaseName) {
          if (!member.manageable) {
            if (member.id === guild.ownerId) skippedOwners++;
          } else {
            const desiredNick = pref.showPoints
              ? formatNickname(cfg.nicknameFormat, chosenBaseName, points)
              : String(chosenBaseName).slice(0, 32);
            if (member.nickname !== desiredNick) {
              await member.setNickname(desiredNick).then(() => {
                updatedNicknames++;
              }).catch(() => {});
            }
          }
        }

        const accountKey = entry ? String(entry.account_id) : null;
        if (cfg.top1RoleId) {
          const top1Role = guild.roles.cache.get(cfg.top1RoleId);
          if (!top1Role) {
            console.error(`[CTFD_SYNC] Top1 role ID "${cfg.top1RoleId}" not found in guild "${guild.name}". Make sure you saved the role in the dashboard and the role exists in this server.`);
          } else if (guild.members.me.roles.highest.position <= top1Role.position) {
            console.error(`[CTFD_SYNC] Bot role is not high enough to manage Top1 role (bot: ${guild.members.me.roles.highest.name}, top1: ${top1Role.name})`);
          } else if (accountKey && accountKey === top1Id) {
            await member.roles.add(cfg.top1RoleId).catch((e) => console.error(`[CTFD_SYNC] Failed to add Top1 role to ${member.user.tag}: ${e.message}`));
            console.log(`[CTFD_SYNC] Granted Top1 role to ${member.user.tag}`);
          } else if (member.roles.cache.has(cfg.top1RoleId)) {
            await member.roles.remove(cfg.top1RoleId).catch((e) => console.error(`[CTFD_SYNC] Failed to remove Top1 role from ${member.user.tag}: ${e.message}`));
          }
        }

        if (cfg.top10RoleId) {
          const top10Role = guild.roles.cache.get(cfg.top10RoleId);
          if (!top10Role) {
            console.error(`[CTFD_SYNC] Top10 role ID "${cfg.top10RoleId}" not found in guild "${guild.name}". Make sure you saved the role in the dashboard and the role exists in this server.`);
          } else if (guild.members.me.roles.highest.position <= top10Role.position) {
            console.error(`[CTFD_SYNC] Bot role is not high enough to manage Top10 role (bot: ${guild.members.me.roles.highest.name}, top10: ${top10Role.name})`);
          } else if (accountKey && top10Ids.has(accountKey)) {
            await member.roles.add(cfg.top10RoleId).catch((e) => console.error(`[CTFD_SYNC] Failed to add Top10 role to ${member.user.tag}: ${e.message}`));
            console.log(`[CTFD_SYNC] Granted Top10 role to ${member.user.tag}`);
          } else if (member.roles.cache.has(cfg.top10RoleId)) {
            await member.roles.remove(cfg.top10RoleId).catch((e) => console.error(`[CTFD_SYNC] Failed to remove Top10 role from ${member.user.tag}: ${e.message}`));
          }
        }

        await evaluateRoleRules("ctfd_linked", guild, member, { points });
        await evaluateTriggers("ctfd_linked", guild, member, { points });
        await evaluateRoleRules("ctfd_points_gte", guild, member, { points });
        await evaluateRoleRules("ctfd_max_points", guild, member, {
          points,
          maxPoints,
          isMaxPoints: maxPoints > 0 && points >= maxPoints
        });
        if (maxPoints > 0 && points >= maxPoints) await evaluateTriggers("ctfd_max_points", guild, member, { points, maxPoints });
      }
    }

    await syncToolRepositoryToCtfd().catch(() => {});
    return { ok: true, topCount: top10.length, maxPoints, updatedNicknames, skippedOwners };
  } catch (err) {
    console.error("[CTFD] Sync error:", err.message);
    return { ok: false, error: err.message };
  }
}

async function runLeaderboardRoleSync() {
  const cfg = botConfig.ctfd;
  if (!cfg?.enabled || !cfg?.baseUrl || !cfg?.apiToken) return { ok: false, error: "CTFd not configured." };
  if (cfg.leaderboardRoleSyncEnabled === false) return { ok: false, error: "Leaderboard role sync disabled." };
  if (!cfg.top1RoleId && !cfg.top10RoleId) return { ok: false, error: "No role IDs configured." };
  try {
    const scoreboardPayload = await ctfdFetch("/api/v1/scoreboard");
    const standings = Array.isArray(scoreboardPayload?.data) ? scoreboardPayload.data : [];
    const top10 = standings.slice(0, 10);
    const top1Id = top10.length ? String(top10[0].account_id) : null;
    const top10Ids = new Set(top10.map((r) => String(r.account_id)));
    console.log("[LEADERBOARD_ROLE_SYNC] top1Id=", top1Id, "top10=", [...top10Ids], "linked=", Object.keys(ctfdLinks || {}).length);

    const byId = new Map();
    for (const entry of standings) {
      if (entry.account_id != null) byId.set(String(entry.account_id), entry);
    }

    for (const guild of client.guilds.cache.values()) {
      await guild.roles.fetch().catch((e) => console.error("[LEADERBOARD_ROLE_SYNC] Failed to fetch roles for", guild.name, ":", e.message));
      await guild.members.fetch().catch(() => {});
      console.log(`[LEADERBOARD_ROLE_SYNC] Guild "${guild.name}" - Config top1RoleId="${cfg.top1RoleId}" top10RoleId="${cfg.top10RoleId}"`);
      console.log(`[LEADERBOARD_ROLE_SYNC] Available roles:`, guild.roles.cache.map((r) => `${r.name}(${r.id})`).join(", "));
      for (const member of guild.members.cache.values()) {
        if (member.user.bot) continue;
        // find linked ctfd account
        let linked = null;
        for (const [did, link] of Object.entries(ctfdLinks || {})) {
          if (did === member.id && link?.ctfdId) { linked = link; break; }
        }
        // also check by account_id match via ctfdLinks values
        const accountKey = linked ? String(linked.ctfdId) : null;
        if (!accountKey) continue;

        const isTop1 = top1Id && accountKey === top1Id;
        const isTop10 = top10Ids.has(accountKey);
        console.log("[LEADERBOARD_ROLE_SYNC] member", member.user.tag, "accountKey", accountKey, "isTop1", isTop1, "isTop10", isTop10);

        if (cfg.top1RoleId) {
          const role = guild.roles.cache.get(cfg.top1RoleId);
          if (!role) {
            console.error(`[LEADERBOARD_ROLE_SYNC] Top1 role ID "${cfg.top1RoleId}" not found in guild "${guild.name}". Save the role in the dashboard first.`);
          } else if (guild.members.me.roles.highest.position <= role.position) {
            console.error(`[LEADERBOARD_ROLE_SYNC] Bot role is not high enough to manage Top1 role (bot: ${guild.members.me.roles.highest.name}, top1: ${role.name}). Move the bot's role above the Top1 role in Discord.`);
          } else {
            if (isTop1 && !member.roles.cache.has(cfg.top1RoleId)) {
              await member.roles.add(cfg.top1RoleId).catch((e) => console.error("[LEADERBOARD_ROLE_SYNC] add top1 failed:", e.message));
              console.log("[LEADERBOARD_ROLE_SYNC] granted top1 to", member.user.tag);
            }
            if (!isTop1 && member.roles.cache.has(cfg.top1RoleId)) {
              await member.roles.remove(cfg.top1RoleId).catch((e) => console.error("[LEADERBOARD_ROLE_SYNC] remove top1 failed:", e.message));
            }
          }
        }
        if (cfg.top10RoleId) {
          const role = guild.roles.cache.get(cfg.top10RoleId);
          if (!role) {
            console.error(`[LEADERBOARD_ROLE_SYNC] Top10 role ID "${cfg.top10RoleId}" not found in guild "${guild.name}". Save the role in the dashboard first.`);
          } else if (guild.members.me.roles.highest.position <= role.position) {
            console.error(`[LEADERBOARD_ROLE_SYNC] Bot role is not high enough to manage Top10 role (bot: ${guild.members.me.roles.highest.name}, top10: ${role.name}). Move the bot's role above the Top10 role in Discord.`);
          } else {
            if (isTop10 && !member.roles.cache.has(cfg.top10RoleId)) {
              await member.roles.add(cfg.top10RoleId).catch((e) => console.error("[LEADERBOARD_ROLE_SYNC] add top10 failed:", e.message));
            }
            if (!isTop10 && member.roles.cache.has(cfg.top10RoleId)) {
              await member.roles.remove(cfg.top10RoleId).catch((e) => console.error("[LEADERBOARD_ROLE_SYNC] remove top10 failed:", e.message));
            }
          }
        }
      }
    }
    return { ok: true, topCount: top10.length };
  } catch (err) {
    console.error("[LEADERBOARD_ROLE_SYNC] Error:", err.message);
    return { ok: false, error: err.message };
  }
}

let leaderboardRoleSyncTimer = null;
function scheduleLeaderboardRoleSync() {
  if (leaderboardRoleSyncTimer) clearInterval(leaderboardRoleSyncTimer);
  const mins = Math.max(1, Number(botConfig.ctfd?.leaderboardRoleSyncIntervalMinutes || 5));
  if (botConfig.ctfd?.leaderboardRoleSyncEnabled === false) return;
  leaderboardRoleSyncTimer = setInterval(() => {
    if (botConfig.ctfd?.enabled) runLeaderboardRoleSync().catch(() => {});
  }, mins * 60 * 1000);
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

async function registerSlashCommands() {
  if (!client.user || !process.env.DISCORD_TOKEN) return;

  const builtInNames = new Set(["ping", "top10", "customize", "ticket", "linkuser", "unlinkuser", "purge"]);
  const commands = [
    new SlashCommandBuilder().setName("ping").setDescription("Check Unit 1819 bot latency"),
    new SlashCommandBuilder().setName("top10").setDescription("View the live CTFd Top 10 scoreboard"),
    new SlashCommandBuilder().setName("customize").setDescription("Opt in/out of nickname sync and points display"),
    new SlashCommandBuilder()
      .setName("ticket")
      .setDescription("Open a private support ticket")
      .addStringOption((opt) =>
        opt.setName("reason").setDescription("Brief description of your issue").setRequired(false)
      ),
    new SlashCommandBuilder()
      .setName("linkuser")
      .setDescription("Link a Discord user to a CTFd account (Mod only)")
      .addUserOption((opt) => opt.setName("user").setDescription("Discord member").setRequired(true))
      .addStringOption((opt) => opt.setName("ctfd_username").setDescription("CTFd username").setRequired(true)),
    new SlashCommandBuilder()
      .setName("unlinkuser")
      .setDescription("Unlink a Discord user's CTFd account (Mod only)")
      .addUserOption((opt) => opt.setName("user").setDescription("Discord member").setRequired(true)),
    new SlashCommandBuilder()
      .setName("purge")
      .setDescription("Delete recent messages in this channel (Mod only)")
      .addIntegerOption((opt) =>
        opt.setName("count").setDescription("Number of messages (1-100)").setRequired(true).setMinValue(1).setMaxValue(100)
      ),
    new SlashCommandBuilder()
      .setName("message")
      .setDescription("Anonymously send a DM to a member (Admin only)")
      .addUserOption((opt) => opt.setName("user").setDescription("Member to message").setRequired(true))
      .addStringOption((opt) => opt.setName("text").setDescription("Message to send").setRequired(true)),
    new SlashCommandBuilder()
      .setName("awardtop1")
      .setDescription("Award the #1 player role + announce (Admin only)"),
    new SlashCommandBuilder()
      .setName("testbot")
      .setDescription("Run a deep self-check and print a report (Admin only)"),
    new SlashCommandBuilder()
      .setName("runtrigger")
      .setDescription("Manually fire trigger rules (Admin only)")
      .addStringOption((opt) => opt.setName("name").setDescription("Trigger name (optional; fires all manual triggers if omitted)").setRequired(false)),
    new SlashCommandBuilder()
      .setName("postwriteup")
      .setDescription("Post a writeup to the writeup channel (Admin only)")
      .addStringOption((opt) => opt.setName("title").setDescription("Writeup title").setRequired(true))
      .addStringOption((opt) => opt.setName("content").setDescription("Writeup content (max 4000 chars)").setRequired(true)),
    new SlashCommandBuilder()
      .setName("endmessage")
      .setDescription("End the anonymous DM relay session (Admin only)")
  ];

  for (const c of botConfig.customCommands || []) {
    const clean = String(c.trigger || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32);
    if (!clean || builtInNames.has(clean)) continue;
    builtInNames.add(clean);
    commands.push(
      new SlashCommandBuilder()
        .setName(clean)
        .setDescription(`Unit 1819 command: /${clean}`)
    );
  }

  const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);
  const body = commands.map((c) => c.toJSON());

  for (const guild of client.guilds.cache.values()) {
    await rest.put(Routes.applicationGuildCommands(client.user.id, guild.id), { body }).catch((err) => {
      console.error(`[SLASH] Failed registering for ${guild.name}:`, err.message);
    });
  }
  console.log(`[SLASH] Synced ${body.length} ephemeral slash commands.`);
}

async function sendPrivatePrefixResponse(message, payload, slashNameHint = "") {
  const mode = botConfig.privatePrefixMode || "slash_hint";
  if (mode === "off") {
    return message.reply(payload);
  }

  await message.delete().catch(() => {});

  if (mode === "slash_hint" && slashNameHint) {
    const hintMsg = await message.channel
      .send(`<@${message.author.id}> Use \`/${slashNameHint}\` so your response is private (**Only you can see this**).`)
      .catch(() => null);
    if (hintMsg) setTimeout(() => hintMsg.delete().catch(() => {}), 8000);
    return;
  }

  if (mode === "dm_or_button") {
    try {
      await message.author.send(payload);
      return;
    } catch {
      // Fall through to ephemeral button if user's DMs are closed
    }
  }

  const token = crypto.randomBytes(8).toString("hex");
  privateResponses.set(token, {
    userId: message.author.id,
    payload,
    expiresAt: Date.now() + 2 * 60 * 1000
  });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`u1819_priv_resp:${token}`)
      .setLabel("View Private Response")
      .setStyle(ButtonStyle.Primary)
  );

  const promptMsg = await message.channel.send({
    content: `<@${message.author.id}> Click below to view your private response (only visible to you):`,
    components: [row]
  }).catch(() => null);

  if (promptMsg) {
    setTimeout(() => {
      promptMsg.delete().catch(() => {});
      privateResponses.delete(token);
    }, 25000);
  }
}

// --- Auto-Moderation Helper ---
async function checkAutoMod(message) {
  const am = botConfig.autoMod;
  if (!am || !am.enabled || !message.guild || !message.member) return false;
  if (
    message.member.permissions.has(PermissionFlagsBits.Administrator) ||
    message.member.permissions.has(PermissionFlagsBits.ManageMessages)
  ) {
    return false;
  }
  if ((am.exemptRoleIds || []).some((id) => message.member.roles.cache.has(id))) {
    return false;
  }

  const content = message.content || "";
  const lower = content.toLowerCase();
  let violation = null;

  for (const word of am.blockedWords || []) {
    if (word && lower.includes(word)) {
      violation = `Blocked word/phrase matched ("${word}")`;
      break;
    }
  }

  if (!violation && am.blockInvites && /(discord\.gg\/|discord\.com\/invite\/|discordapp\.com\/invite\/)/i.test(content)) {
    violation = "Unauthorized Discord invite link";
  }

  if (!violation && am.blockLinks) {
    const urls = content.match(/https?:\/\/[^\s]+/gi) || [];
    for (const u of urls) {
      const allowed = (am.allowedDomains || []).some((d) => u.toLowerCase().includes(d));
      if (!allowed) {
        violation = `Disallowed external URL`;
        break;
      }
    }
  }

  if (!violation && am.maxMentions > 0) {
    const mentionCount = message.mentions.users.size + message.mentions.roles.size;
    if (mentionCount >= am.maxMentions) {
      violation = `Mass mentions (${mentionCount} mentions)`;
    }
  }

  if (!violation && am.spamMaxMessages > 0) {
    const now = Date.now();
    const windowMs = Math.max(2, Number(am.spamWindowSeconds || 7)) * 1000;
    const recent = (spamTracker.get(message.author.id) || []).filter((ts) => now - ts < windowMs);
    recent.push(now);
    spamTracker.set(message.author.id, recent);
    if (recent.length > am.spamMaxMessages) {
      violation = `Spam rate limit exceeded (${recent.length} msgs / ${am.spamWindowSeconds}s)`;
    }
  }

  if (!violation) return false;

  await message.delete().catch(() => {});

  if (am.action === "delete_timeout") {
    const mins = Math.max(1, Number(am.timeoutMinutes || 5));
    await message.member.timeout(mins * 60 * 1000, `AutoMod: ${violation}`).catch(() => {});
  }

  if (am.action === "delete_warn" || am.action === "delete_timeout") {
    const warnMsg = await message.channel
      .send(`<@${message.author.id}> Your message was removed by Auto-Moderation: **${violation}**.`)
      .catch(() => null);
    if (warnMsg) setTimeout(() => warnMsg.delete().catch(() => {}), 6000);
  }

  addAuditLog("AUTOMOD", message.author.tag, violation, `Channel: #${message.channel.name} | Content: ${content.slice(0, 150)}`);
  await sendModLog(
    message.guild,
    `[AUTOMOD] **${message.author.tag}** in <#${message.channel.id}> — **${violation}**\n> ${content.slice(0, 200)}`
  );
  return true;
}


async function runTestbotReport(interaction) {
  const warnings = [];
  const errors = [];
  const ok = [];
  const lines = [];
  const add = (s) => lines.push(s);
  const warn = (s) => { warnings.push(s); };
  const err = (s) => { errors.push(s); };
  const good = (s) => { ok.push(s); };

  try {
    add("=== Unit 1819 Bot Deep Self-Check Report ===");
    add(`Generated: ${new Date().toISOString()}`);
    add(`Node: ${process.version} | Platform: ${process.platform} ${process.arch}`);
    add(`Uptime: ${Math.round(process.uptime())}s`);
    const mem = process.memoryUsage();
    add(`Memory: RSS ${Math.round(mem.rss/1024/1024)}MB, Heap ${Math.round(mem.heapUsed/1024/1024)}/${Math.round(mem.heapTotal/1024/1024)}MB`);
    add("");
    add("--- Discord ---");
    if (client.isReady()) good("Discord logged in"); else err("Discord NOT logged in");
    add(`Logged in: ${client.isReady() ? "YES" : "NO"}`);
    add(`Bot tag: ${client.user ? client.user.tag : "n/a"}`);
    add(`Guilds: ${client.guilds.cache.size}`);
    if (client.guilds.cache.size === 0) warn("Bot is in no guilds");
    add(`Channels (cached): ${client.channels.cache.size}`);
    add(`Users (cached): ${client.users.cache.size}`);
    add(`WS ping: ${client.ws.ping}ms`);
    if (client.ws.ping > 500) warn("High Discord latency (>500ms)");
    add("");
    add("--- Config ---");
    add(`Prefix: ${botConfig.prefix || "n/a"}`);
    add(`CTFd enabled: ${Boolean(botConfig.ctfd?.enabled)}`);
    add(`CTFd base URL: ${botConfig.ctfd?.baseUrl || "(not set)"}`);
    if (botConfig.ctfd?.enabled && !botConfig.ctfd?.baseUrl) err("CTFd enabled but base URL missing");
    add(`CTFd API token: ${botConfig.ctfd?.apiToken ? "SET" : "MISSING"}`);
    if (botConfig.ctfd?.enabled && !botConfig.ctfd?.apiToken) err("CTFd enabled but API token missing");
    add(`Tools sync enabled: ${botConfig.toolSync?.enabled !== false}`);
    add(`Tools publicBotUrl: ${botConfig.toolSync?.publicBotUrl || "(not set)"}`);
    if (botConfig.toolSync?.enabled !== false && !botConfig.toolSync?.publicBotUrl) warn("Tools sync enabled but publicBotUrl not set");
    add(`Welcome channel: ${botConfig.welcomeChannelId || "(not set)"}`);
    add(`Announce channel: ${botConfig.announceChannelId || "(not set)"}`);
    add(`Mod log channel: ${botConfig.modLogChannelId || "(not set)"}`);
    add(`Auto-mod enabled: ${Boolean(botConfig.autoMod?.enabled)}`);
    add(`Tickets enabled: ${Boolean(botConfig.tickets?.enabled)}`);
    add(`Verification enabled: ${Boolean(botConfig.verification?.enabled)}`);
    add(`Custom commands: ${(botConfig.customCommands || []).length}`);
    add(`Role rules: ${(botConfig.roleRules || []).length}`);
    add(`Trigger rules: ${triggerRules.length}`);
    add("");
    add("--- Files ---");
    const fs = require("fs");
    const checkFile = (f) => fs.existsSync(require("path").join(__dirname, f)) ? "OK" : "MISSING";
    const fChecks = ["config.json","users.json","triggerRules.json","auditLogs.json","tickets.json","links.json","userPrefs.json","public/index.html","tools.html","submit_tool.html"];
    for (const f of fChecks) {
      const status = checkFile(f);
      add(`${f}: ${status}`);
      if (status === "MISSING") warn(`Missing file: ${f}`);
    }
    add(`users.json: ${users.length} users`);
    add(`auditLogs.json: ${auditLogs.length} entries`);
    add("");
    add("--- Environment ---");
    add(`DISCORD_TOKEN: ${process.env.DISCORD_TOKEN ? "SET" : "MISSING"}`);
    if (!process.env.DISCORD_TOKEN) err("DISCORD_TOKEN missing");
    add(`CONSOLE_PORT: ${process.env.CONSOLE_PORT || "3080 (default)"}`);
    add(`ADMIN_USER: ${process.env.ADMIN_USER || "admin (default)"}`);
    add(`ADMIN_PASS: ${process.env.ADMIN_PASS ? "SET" : "MISSING (default used)"}`);
    if (!process.env.ADMIN_PASS) warn("ADMIN_PASS not set; default password in use");
    add(`Sessions active: ${sessions.size}`);
    add("");
    add("--- CTFd Connectivity ---");
    try {
      if (botConfig.ctfd?.enabled && botConfig.ctfd?.baseUrl && botConfig.ctfd?.apiToken) {
        const r = await ctfdRequest("/api/v1/scoreboard", "GET").catch((e) => { throw e; });
        add(`CTFd reachable: YES (scoreboard entries: ${Array.isArray(r?.data) ? r.data.length : "unknown"})`);
        good("CTFd reachable");
      } else {
        add("CTFd: not configured or disabled");
        if (botConfig.ctfd?.enabled) warn("CTFd enabled but not fully configured");
      }
    } catch (e) {
      add(`CTFd reachable: NO (${e.message})`);
      err(`CTFd not reachable: ${e.message}`);
    }
    add("");
    add("--- Tools Sync ---");
    try {
      const forums = getToolRepoForums();
      add(`Tool repo forums found: ${forums.length}`);
      if (forums.length === 0) warn("No tool repo forums found");
      for (const f of forums) add(`  - ${f.guildName} / #${f.channelName} (${f.channelId})`);
    } catch (e) {
      add(`Tool repo forums: error (${e.message})`);
      err(`Tool repo forums error: ${e.message}`);
    }
    add("");
    add("--- Channels ---");
    const checkCh = (label, id) => {
      if (!id) { add(`${label}: (not set)`); return; }
      const ch = client.channels.cache.get(id);
      if (ch) add(`${label}: OK (#${ch.name})`);
      else { add(`${label}: NOT FOUND (${id})`); warn(`${label} channel not found: ${id}`); }
    };
    checkCh("Welcome channel", botConfig.welcomeChannelId);
    checkCh("Announce channel", botConfig.announceChannelId);
    checkCh("Mod log channel", botConfig.modLogChannelId);
    checkCh("Top10 channel", botConfig.ctfd?.top10ChannelId);
    add("");
    add("--- Roles (this server) ---");
    const g = interaction.guild;
    if (g) {
      if (botConfig.ctfd?.top1RoleId) {
        const r = g.roles.cache.get(botConfig.ctfd.top1RoleId);
        add(`Top1 role: ${r ? r.name : "NOT FOUND"}`);
        if (!r) warn(`Top1 role not found in ${g.name}`);
      }
      if (botConfig.ctfd?.top10RoleId) {
        const r = g.roles.cache.get(botConfig.ctfd.top10RoleId);
        add(`Top10 role: ${r ? r.name : "NOT FOUND"}`);
        if (!r) warn(`Top10 role not found in ${g.name}`);
      }
      if (botConfig.autoRoleId) {
        const r = g.roles.cache.get(botConfig.autoRoleId);
        add(`Auto role: ${r ? r.name : "NOT FOUND"}`);
        if (!r) warn(`Auto role not found in ${g.name}`);
      }
    } else {
      add("No guild context (DM).");
    }
    add("");
    add("--- Warnings ---");
    if (warnings.length === 0) add("None");
    else warnings.forEach((w) => add(`- ${w}`));
    add("");
    add("--- Errors ---");
    if (errors.length === 0) add("None");
    else errors.forEach((e) => add(`- ${e}`));
    add("");
    add("--- OK ---");
    if (ok.length === 0) add("None");
    else ok.forEach((o) => add(`- ${o}`));
    add("");
    add("=== End of Report ===");

    const report = lines.join("\n");
    let brief = `**Self-Check Complete**\n\n✅ OK: ${ok.length}  ⚠️ Warnings: ${warnings.length}  ❌ Errors: ${errors.length}\n\nFull detailed report has been sent to your DMs.`;
    if (errors.length) brief += "\n\n**Errors:**\n" + errors.map((e) => "• " + e).join("\n");
    if (warnings.length) brief += "\n\n**Warnings:**\n" + warnings.map((w) => "• " + w).join("\n");
    if (!errors.length && !warnings.length) brief += "\n\nAll checks passed! No issues found.";
    await interaction.editReply({ content: brief.slice(0, 1900) });

    const reportChunks = [];
    {
      const chunkSize = 1900;
      for (let i = 0; i < report.length; i += chunkSize) reportChunks.push(report.slice(i, i + chunkSize));
    }
    try {
      for (let i = 0; i < reportChunks.length; i++) {
        await interaction.user.send({ content: "```\n" + reportChunks[i] + "\n```" });
      }
    } catch (e) {
      await interaction.followUp({ content: `Could not DM you the full report: ${e.message}`, ephemeral: true });
    }
    // Send to configured report channel if set
    const reportChId = botConfig.ctfd?.testbotReportChannelId;
    if (reportChId) {
      try {
        const ch = interaction.guild?.channels.cache.get(reportChId) || await client.channels.fetch(reportChId).catch(() => null);
        if (ch && ch.isTextBased()) {
          for (let i = 0; i < reportChunks.length; i++) {
            await ch.send({ content: "```\n" + reportChunks[i] + "\n```" }).catch(() => {});
          }
        }
      } catch (e) {
        console.error("[TESTBOT] channel report failed:", e.message);
      }
    }
    return;
  } catch (e) {
    console.error("[TESTBOT] Error:", e);
    try { await interaction.editReply({ content: `TestBot error: ${e && e.message ? e.message : String(e)}`.slice(0,1900) }); } catch {}
    try { await interaction.user.send({ content: `TestBot error: ${e && e.message ? e.message : String(e)}` }); } catch {}
  }
}


// --- Discord Event Handlers ---
client.once(Events.ClientReady, async (readyClient) => {
  try {
    console.log(`[BOT] Logged in as ${readyClient.user.tag}`);
      // Fetch members in background (don't block startup / slash registration)
  for (const guild of readyClient.guilds.cache.values()) {
    guild.members.fetch().catch(() => {});
  }
  applyPresence();
  scheduleCtfdSync();
  scheduleLeaderboardRoleSync();
  registerSlashCommands().catch((e) => console.error("[SLASH] Registration error:", e && e.message ? e.message : e));
  if (botConfig.ctfd.enabled) runCtfdSync().catch((e) => console.error("[CTFD] Sync error:", e && e.message ? e.message : e));
  console.log("[BOT] Startup tasks dispatched.");
  scheduleWriteupPoll();
  // Test writeups endpoint
  if (botConfig.ctfd?.enabled && botConfig.ctfd?.baseUrl && botConfig.ctfd?.apiToken) {
    ctfdRequest("/api/v1/writeups", "GET").then((p) => {
      const count = Array.isArray(p?.data) ? p.data.length : "unknown";
      console.log(`[WRITEUP] Writeups endpoint accessible. Found ${count} existing writeup(s).`);
    }).catch((e) => {
      console.error(`[WRITEUP] Writeups endpoint not accessible: ${e.message}`);
      console.error("[WRITEUP] Make sure writeups are enabled in CTFd Admin and your API token has admin permissions.");
    });
  }  scheduleAuditLogFetch();
  } catch (e) { console.error("[READY HANDLER ERROR]", e); }
});

client.on(Events.GuildMemberAdd, async (member) => {
  if (botConfig.autoRoleId) {
    await member.roles.add(botConfig.autoRoleId).catch(() => {});
  }
  await evaluateRoleRules("member_join", member.guild, member);
  await evaluateTriggers("member_join", member.guild, member);
  addAuditLog("MEMBER", member.user.tag, "Joined the server");

client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
  try {
    const added = newMember.roles.cache.filter((r) => !oldMember.roles.cache.has(r.id));
    for (const role of added.values()) {
      await evaluateTriggers("role_added", newMember.guild, newMember, { roleId: role.id, roleName: role.name });
    }
    const removed = oldMember.roles.cache.filter((r) => !newMember.roles.cache.has(r.id));
    for (const role of removed.values()) {
      await evaluateTriggers("role_removed", newMember.guild, newMember, { roleId: role.id, roleName: role.name });
    }
  } catch (e) {
    console.error("[TRIGGER] guildMemberUpdate error:", e.message);
  }
});

client.on(Events.GuildMemberRemove, async (member) => {
  try {
    await evaluateTriggers("member_leave", member.guild, member);
    addAuditLog("MEMBER", member.user?.tag || member.id, "Left the server");
  } catch (e) {
    console.error("[TRIGGER] member_leave error:", e.message);
  }
});

  if (!botConfig.welcomeChannelId) return;
  const channel = member.guild.channels.cache.get(botConfig.welcomeChannelId);
  if (!channel || !channel.isTextBased()) return;

  const text = applyMessageVars(botConfig.welcomeMessage || "", {
    user: member.user,
    guild: member.guild
  });

  if (text.trim()) {
    await channel.send(text).catch(() => {});
  }
});

client.on(Events.GuildMemberRemove, async (member) => {
  addAuditLog("MEMBER", member.user?.tag || member.id, "Left the server");
  if (!botConfig.leaveChannelId) return;
  const channel = member.guild.channels.cache.get(botConfig.leaveChannelId);
  if (!channel || !channel.isTextBased()) return;

  const text = applyMessageVars(botConfig.leaveMessage || "", {
    user: member.user,
    guild: member.guild
  });

  if (text.trim()) {
    await channel.send(text).catch(() => {});
  }
});

client.on(Events.MessageDelete, async (message) => {
  if (!message.guild || message.author?.bot) return;
  const author = message.author?.tag || "Unknown User";
  const content = message.content ? message.content.slice(0, 200) : "[Uncached message]";
  addAuditLog("MSG_DELETE", author, `Message deleted in #${message.channel?.name || message.channelId}`, content);
});

client.on(Events.ThreadCreate, async (thread) => {
  if (isToolRepoForum(thread.parent)) {
    setTimeout(() => {
      syncToolRepositoryToCtfd().catch(() => {});
    }, 2500);
  }
});

client.on(Events.ThreadUpdate, async (oldThread, newThread) => {
  if (isToolRepoForum(newThread.parent)) {
    syncToolRepositoryToCtfd().catch(() => {});
  }
});

client.on(Events.ThreadDelete, async (thread) => {
  if (isToolRepoForum(thread.parent)) {
    syncToolRepositoryToCtfd().catch(() => {});
  }
});

client.on(Events.MessageUpdate, async (oldMsg, newMsg) => {
  if (!newMsg.guild || newMsg.author?.bot) return;
  if (oldMsg.content === newMsg.content) return;
  if (newMsg.channel?.isThread() && isToolRepoForum(newMsg.channel.parent) && newMsg.id === newMsg.channel.id) {
    syncToolRepositoryToCtfd().catch(() => {});
  }
  await checkAutoMod(newMsg);
  addAuditLog(
    "MSG_EDIT",
    newMsg.author?.tag || "Unknown",
    `Edited message in #${newMsg.channel?.name || newMsg.channelId}`,
    `Before: ${(oldMsg.content || "[uncached]").slice(0, 100)} -> After: ${(newMsg.content || "").slice(0, 100)}`
  );
});

client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
  if (oldMember.nickname !== newMember.nickname) {
    addAuditLog(
      "NICKNAME",
      newMember.user.tag,
      `Nickname changed`,
      `"${oldMember.nickname || oldMember.user.username}" -> "${newMember.nickname || newMember.user.username}"`
    );
  }
  const addedRoles = newMember.roles.cache.filter((r) => !oldMember.roles.cache.has(r.id));
  const removedRoles = oldMember.roles.cache.filter((r) => !newMember.roles.cache.has(r.id));
  for (const r of addedRoles.values()) {
    addAuditLog("ROLE_ADD", newMember.user.tag, `Role added: @${r.name}`);
  }
  for (const r of removedRoles.values()) {
    addAuditLog("ROLE_REMOVE", newMember.user.tag, `Role removed: @${r.name}`);
  }
});

client.on(Events.GuildBanAdd, async (ban) => {
  addAuditLog("BAN", ban.user.tag, "User banned from server", ban.reason || "");
  await sendModLog(ban.guild, `[AUDIT] **${ban.user.tag}** was banned. Reason: ${ban.reason || "None"}`);
});

function matchReactionMapping(panel, reaction) {
  const rId = reaction.emoji.id;
  const rName = reaction.emoji.name;
  const rStr = reaction.emoji.toString();
  return (panel.mappings || []).find((m) => {
    const e = String(m.emoji || "").trim();
    if (!e) return false;
    if (e === rStr || e === rName || (rId && (e === rId || e.includes(`:${rId}>`)))) return true;
    return false;
  });
}

client.on(Events.MessageReactionAdd, async (reaction, user) => {
  try {
    if (user.bot) return;
    if (reaction.partial) await reaction.fetch().catch(() => null);
    if (!reaction.message?.guild) return;

    const panel = (botConfig.reactionPanels || []).find((p) => p.messageId === reaction.message.id);
    if (!panel) return;
    const mapping = matchReactionMapping(panel, reaction);
    if (!mapping || !mapping.roleId) return;

    const member = await reaction.message.guild.members.fetch(user.id).catch(() => null);
    if (!member) return;
    if (!member.roles.cache.has(mapping.roleId)) {
      await member.roles.add(mapping.roleId).catch(() => {});
      const role = reaction.message.guild.roles.cache.get(mapping.roleId);
      addAuditLog("REACTION_ROLE", user.tag, `Added @${role?.name || mapping.roleId} via reaction (${panel.title})`);
    }
  } catch (err) {
    console.error("[REACTION_ADD] Error:", err.message);
  }
});

client.on(Events.MessageReactionRemove, async (reaction, user) => {
  try {
    if (user.bot) return;
    if (reaction.partial) await reaction.fetch().catch(() => null);
    if (!reaction.message?.guild) return;

    const panel = (botConfig.reactionPanels || []).find((p) => p.messageId === reaction.message.id);
    if (!panel || panel.mode === "add_only") return;
    const mapping = matchReactionMapping(panel, reaction);
    if (!mapping || !mapping.roleId) return;

    const member = await reaction.message.guild.members.fetch(user.id).catch(() => null);
    if (!member) return;
    if (member.roles.cache.has(mapping.roleId)) {
      await member.roles.remove(mapping.roleId).catch(() => {});
      const role = reaction.message.guild.roles.cache.get(mapping.roleId);
      addAuditLog("REACTION_ROLE", user.tag, `Removed @${role?.name || mapping.roleId} via reaction (${panel.title})`);
    }
  } catch (err) {
    console.error("[REACTION_REMOVE] Error:", err.message);
  }
});

client.on(Events.GuildBanRemove, async (ban) => {
  addAuditLog("UNBAN", ban.user.tag, "User unbanned from server");
  await sendModLog(ban.guild, `[AUDIT] **${ban.user.tag}** was unbanned.`);
});

// --- Discord Audit Log Replication (mirrors Discord's audit log) ---
client.on(Events.ChannelCreate, async (channel) => {
  if (!channel.guild) return;
  addAuditLog("CHANNEL_CREATE", "System", `Channel created: #${channel.name}`, `Type: ${channel.type}, ID: ${channel.id}`);
  await sendModLog(channel.guild, `[AUDIT] Channel **#${channel.name}** created.`);
});

client.on(Events.ChannelDelete, async (channel) => {
  if (!channel.guild) return;
  addAuditLog("CHANNEL_DELETE", "System", `Channel deleted: #${channel.name || channel.id}`, `ID: ${channel.id}`);
  await sendModLog(channel.guild, `[AUDIT] Channel **#${channel.name || channel.id}** deleted.`);
});

client.on(Events.ChannelUpdate, async (oldChannel, newChannel) => {
  if (!newChannel.guild) return;
  const changes = [];
  if (oldChannel.name !== newChannel.name) changes.push(`Name: "${oldChannel.name}" -> "${newChannel.name}"`);
  if (oldChannel.topic !== newChannel.topic) changes.push("Topic changed");
  if (oldChannel.nsfw !== newChannel.nsfw) changes.push(`NSFW: ${oldChannel.nsfw} -> ${newChannel.nsfw}`);
  if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) changes.push(`Slowmode: ${oldChannel.rateLimitPerUser}s -> ${newChannel.rateLimitPerUser}s`);
  if (oldChannel.parentId !== newChannel.parentId) changes.push("Category moved");
  if (changes.length === 0) return;
  addAuditLog("CHANNEL_UPDATE", "System", `Channel updated: #${newChannel.name}`, changes.join("; "));
  await sendModLog(newChannel.guild, `[AUDIT] Channel **#${newChannel.name}** updated: ${changes.join(", ")}`);
});

client.on(Events.RoleCreate, async (role) => {
  if (!role.guild) return;
  addAuditLog("ROLE_CREATE", "System", `Role created: @${role.name}`, `ID: ${role.id}, Color: ${role.hexColor}`);
  await sendModLog(role.guild, `[AUDIT] Role **@${role.name}** created.`);
});

client.on(Events.RoleDelete, async (role) => {
  if (!role.guild) return;
  addAuditLog("ROLE_DELETE", "System", `Role deleted: @${role.name}`, `ID: ${role.id}`);
  await sendModLog(role.guild, `[AUDIT] Role **@${role.name}** deleted.`);
});

client.on(Events.RoleUpdate, async (oldRole, newRole) => {
  if (!newRole.guild) return;
  const changes = [];
  if (oldRole.name !== newRole.name) changes.push(`Name: "${oldRole.name}" -> "${newRole.name}"`);
  if (oldRole.color !== newRole.color) changes.push("Color changed");
  if (oldRole.hoist !== newRole.hoist) changes.push(`Hoist: ${oldRole.hoist} -> ${newRole.hoist}`);
  if (oldRole.mentionable !== newRole.mentionable) changes.push(`Mentionable: ${oldRole.mentionable} -> ${newRole.mentionable}`);
  if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) changes.push("Permissions changed");
  if (changes.length === 0) return;
  addAuditLog("ROLE_UPDATE", "System", `Role updated: @${newRole.name}`, changes.join("; "));
  await sendModLog(newRole.guild, `[AUDIT] Role **@${newRole.name}** updated: ${changes.join(", ")}`);
});

client.on(Events.GuildUpdate, async (oldGuild, newGuild) => {
  const changes = [];
  if (oldGuild.name !== newGuild.name) changes.push(`Name: "${oldGuild.name}" -> "${newGuild.name}"`);
  if (oldGuild.icon !== newGuild.icon) changes.push("Icon changed");
  if (oldGuild.banner !== newGuild.banner) changes.push("Banner changed");
  if (oldGuild.description !== newGuild.description) changes.push("Description changed");
  if (oldGuild.verificationLevel !== newGuild.verificationLevel) changes.push(`Verification level: ${oldGuild.verificationLevel} -> ${newGuild.verificationLevel}`);
  if (oldGuild.defaultMessageNotifications !== newGuild.defaultMessageNotifications) changes.push("Default notifications changed");
  if (changes.length === 0) return;
  addAuditLog("GUILD_UPDATE", "System", `Server settings updated: ${newGuild.name}`, changes.join("; "));
  await sendModLog(newGuild, `[AUDIT] Server settings updated: ${changes.join(", ")}`);
});

client.on(Events.InviteCreate, async (invite) => {
  if (!invite.guild) return;
  addAuditLog("INVITE_CREATE", invite.inviter?.tag || "Unknown", `Invite created: ${invite.code}`, `Channel: #${invite.channel?.name || invite.channelId}, Max uses: ${invite.maxUses || "unlimited"}, Expires: ${invite.expiresAt || "never"}`);
  await sendModLog(invite.guild, `[AUDIT] Invite \`${invite.code}\` created by **${invite.inviter?.tag || "Unknown"}** in #${invite.channel?.name || "unknown"}.`);
});

client.on(Events.InviteDelete, async (invite) => {
  if (!invite.guild) return;
  addAuditLog("INVITE_DELETE", "System", `Invite deleted: ${invite.code}`, `Channel: #${invite.channel?.name || invite.channelId}`);
  await sendModLog(invite.guild, `[AUDIT] Invite \`${invite.code}\` deleted.`);
});

client.on(Events.WebhooksUpdate, async (channel) => {
  if (!channel.guild) return;
  addAuditLog("WEBHOOK_UPDATE", "System", `Webhooks updated in #${channel.name}`, `Channel ID: ${channel.id}`);
  await sendModLog(channel.guild, `[AUDIT] Webhooks updated in **#${channel.name}**.`);
});

client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
  const member = newState.member || oldState.member;
  if (!member || member.user.bot) return;
  const guild = newState.guild || oldState.guild;
  if (!guild) return;
  if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
    addAuditLog("VOICE_MOVE", member.user.tag, `Moved from #${oldState.channel?.name || oldState.channelId} to #${newState.channel?.name || newState.channelId}`, "");
    await sendModLog(guild, `[AUDIT] **${member.user.tag}** moved from voice #${oldState.channel?.name || "?"} to #${newState.channel?.name || "?"}.`);
  }
  if (oldState.channelId && !newState.channelId) {
    addAuditLog("VOICE_LEAVE", member.user.tag, `Left voice channel #${oldState.channel?.name || oldState.channelId}`, "");
  }
  if (!oldState.channelId && newState.channelId) {
    addAuditLog("VOICE_JOIN", member.user.tag, `Joined voice channel #${newState.channel?.name || newState.channelId}`, "");
  }
  if (oldState.selfMute !== newState.selfMute) {
    addAuditLog("VOICE_MUTE", member.user.tag, `Self-mute: ${oldState.selfMute} -> ${newState.selfMute}`, `Channel: #${newState.channel?.name || "?"}`);
  }
  if (oldState.selfDeaf !== newState.selfDeaf) {
    addAuditLog("VOICE_DEAFEN", member.user.tag, `Self-deafen: ${oldState.selfDeaf} -> ${newState.selfDeaf}`, `Channel: #${newState.channel?.name || "?"}`);
  }
  if (oldState.serverMute !== newState.serverMute) {
    addAuditLog("VOICE_SERVER_MUTE", member.user.tag, `Server mute: ${oldState.serverMute} -> ${newState.serverMute} by moderator`, `Channel: #${newState.channel?.name || "?"}`);
    await sendModLog(guild, `[AUDIT] **${member.user.tag}** server ${newState.serverMute ? "muted" : "unmuted"} in #${newState.channel?.name || "?"}.`);
  }
  if (oldState.serverDeaf !== newState.serverDeaf) {
    addAuditLog("VOICE_SERVER_DEAFEN", member.user.tag, `Server deafen: ${oldState.serverDeaf} -> ${newState.serverDeaf} by moderator`, `Channel: #${newState.channel?.name || "?"}`);
  }
});

client.on(Events.MessageBulkDelete, async (messages, channel) => {
  if (!channel.guild) return;
  addAuditLog("MSG_BULK_DELETE", "System", `Bulk deleted ${messages.size} messages in #${channel.name}`, `Channel ID: ${channel.id}`);
  await sendModLog(channel.guild, `[AUDIT] ${messages.size} messages bulk-deleted in **#${channel.name}**.`);
});

client.on(Events.ThreadMembersUpdate, async (addedMembers, removedMembers, thread) => {
  if (!thread.guild) return;
  if (addedMembers && addedMembers.size > 0) {
    for (const m of addedMembers.values()) {
      addAuditLog("THREAD_MEMBER_ADD", m.user?.tag || m.id, `Added to thread #${thread.name}`, `Thread ID: ${thread.id}`);
    }
  }
  if (removedMembers && removedMembers.size > 0) {
    for (const m of removedMembers.values()) {
      addAuditLog("THREAD_MEMBER_REMOVE", m.user?.tag || m.id, `Removed from thread #${thread.name}`, `Thread ID: ${thread.id}`);
    }
  }
});

// Periodic Discord Audit Log fetcher (catches actions we can't via events: permission overwrites, integrations, etc.)
let auditLogFetchTimer = null;
function scheduleAuditLogFetch() {
  if (auditLogFetchTimer) clearInterval(auditLogFetchTimer);
  auditLogFetchTimer = setInterval(async () => {
    for (const guild of client.guilds.cache.values()) {
      try {
        const lastId = lastAuditLogFetch.get(guild.id);
        const logs = await guild.fetchAuditLogs({ limit: 20 }).catch(() => null);
        if (!logs) continue;
        const entries = [...logs.entries.values()];
        const newEntries = lastId
          ? entries.filter((e) => BigInt(e.id) > BigInt(lastId))
          : entries.slice(0, 5);
        for (const entry of newEntries.reverse()) {
          const actionName = String(entry.action || "UNKNOWN");
          const actor = entry.executor?.tag || entry.executor?.username || "Unknown";
          const target = entry.target?.tag || entry.target?.name || entry.target?.id || "Unknown";
          const reason = entry.reason || "";
          addAuditLog(
            `DISCORD_AUDIT:${actionName}`,
            actor,
            `${actionName}: ${target}`,
            reason ? `Reason: ${reason}` : `Action ID: ${entry.id}`
          );
        }
        if (entries.length > 0) {
          lastAuditLogFetch.set(guild.id, entries[0].id);
        }
      } catch (e) {
        // silently ignore (missing permissions etc.)
      }
    }
  }, 60 * 1000);
}

async function fetchAndPostWriteups() {
  if (!botConfig.ctfd?.enabled || !botConfig.ctfd?.baseUrl || !botConfig.ctfd?.apiToken) return;
  const channelId = botConfig.ctfd?.writeupChannelId;
  if (!channelId) return;
  const channel = client.channels.cache.get(channelId) || await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return;

  // Determine the writeup API URL (custom or standard)
  let writeupUrl = botConfig.ctfd?.writeupApiUrl;
  if (!writeupUrl) {
    writeupUrl = "/api/v1/writeups";
  }

  try {
    let payload = null;
    // If it's a full URL, fetch directly; otherwise use ctfdRequest
    if (writeupUrl.startsWith("http://") || writeupUrl.startsWith("https://")) {
      const res = await fetch(writeupUrl, {
        headers: { "Authorization": `Token ${botConfig.ctfd.apiToken}`, "Content-Type": "application/json" }
      });
      if (!res.ok) {
        console.error(`[WRITEUP] Custom URL returned ${res.status}: ${writeupUrl}`);
        return;
      }
      payload = await res.json();
    } else {
      try {
        payload = await ctfdRequest(writeupUrl, "GET");
      } catch (e) {
        console.error(`[WRITEUP] Failed to fetch writeups from ${writeupUrl}: ${e.message}`);
        // Try standard endpoint as fallback
        if (writeupUrl !== "/api/v1/writeups") {
          try {
            payload = await ctfdRequest("/api/v1/writeups", "GET");
            console.log("[WRITEUP] Fell back to standard /api/v1/writeups endpoint.");
          } catch (e2) {
            console.error("[WRITEUP] Standard endpoint also failed:", e2.message);
            return;
          }
        } else {
          return;
        }
      }
    }

    // Normalize: support {data: [...]}, {writeups: [...]}, or direct array
    let writeups = [];
    if (Array.isArray(payload)) writeups = payload;
    else if (Array.isArray(payload?.data)) writeups = payload.data;
    else if (Array.isArray(payload?.writeups)) writeups = payload.writeups;
    else if (Array.isArray(payload?.results)) writeups = payload.results;

    console.log(`[WRITEUP] Fetched ${writeups.length} writeup(s) from ${writeupUrl}`);

    for (const w of writeups) {
      const wid = String(w.id || w.writeup_id || w._id || "");
      if (!wid) continue;
      if (lastWriteupFetch.has(wid)) continue;
      lastWriteupFetch.add(wid);
      postedWriteups.push(wid);
      writeJsonSafe(POSTED_WRITEUPS_PATH, postedWriteups);

      // Resolve challenge name
      let challengeName = w.challenge_name || w.challenge || `Challenge #${w.challenge_id || w.challengeId || "?"}`;
      if (!w.challenge_name && !w.challenge && (w.challenge_id || w.challengeId)) {
        const cid = w.challenge_id || w.challengeId;
        try {
          const chPayload = await ctfdRequest(`/api/v1/challenges/${cid}`, "GET");
          if (chPayload?.data?.name) challengeName = chPayload.data.name;
        } catch {}
      }

      // Resolve author name
      let authorName = w.username || w.user_name || w.author || "Unknown";
      if (authorName === "Unknown" && (w.user_id || w.userId)) {
        try {
          const uPayload = await ctfdRequest(`/api/v1/users/${w.user_id || w.userId}`, "GET");
          if (uPayload?.data?.name) authorName = uPayload.data.name;
        } catch {}
      } else if (authorName === "Unknown" && (w.team_id || w.teamId)) {
        try {
          const tPayload = await ctfdRequest(`/api/v1/teams/${w.team_id || w.teamId}`, "GET");
          if (tPayload?.data?.name) authorName = tPayload.data.name;
        } catch {}
      }

      const content = String(w.content || w.writeup || w.text || w.body || "").slice(0, 3500);
      const embed = new EmbedBuilder()
        .setTitle(`Writeup: ${challengeName}`)
        .setDescription(content || "No content provided.")
        .setColor("#c9a24b")
        .setAuthor({ name: authorName })
        .setFooter({ text: `Writeup ID: ${wid} - Unit 1819` })
        .setTimestamp(w.created ? new Date(w.created) : (w.created_at ? new Date(w.created_at) : new Date()));

      await channel.send({ embeds: [embed] }).catch((e) => {
        console.error("[WRITEUP] Failed to post writeup:", e.message);
      });
      console.log(`[WRITEUP] Posted writeup ${wid} for challenge ${challengeName} by ${authorName}`);
    }
  } catch (e) {
    console.error("[WRITEUP] Fetch error:", e.message);
    if (e.message && e.message.includes("404")) {
      console.error("[WRITEUP] The /api/v1/writeups endpoint returned 404. Writeups may not be enabled in CTFd. Go to CTFd Admin -> Config -> Account Settings -> Enable Writeups.");
    }
    if (e.message && e.message.includes("403")) {
      console.error("[WRITEUP] The /api/v1/writeups endpoint returned 403. Your API token may not have admin permissions. Create an admin API token in CTFd.");
    }
  }
}

let writeupPollTimer = null;
function scheduleWriteupPoll() {
  if (writeupPollTimer) clearInterval(writeupPollTimer);
  if (!botConfig.ctfd?.writeupChannelId) return;
  writeupPollTimer = setInterval(() => {
    if (botConfig.ctfd?.enabled) fetchAndPostWriteups().catch(() => {});
  }, 2 * 60 * 1000);
  if (botConfig.ctfd?.enabled) fetchAndPostWriteups().catch(() => {});
}

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isButton() && interaction.customId.startsWith("u1819_priv_resp:")) {
      const token = interaction.customId.slice("u1819_priv_resp:".length);
      const entry = privateResponses.get(token);
      if (!entry || Date.now() > entry.expiresAt) {
        return interaction.reply({ content: "This private response has expired. Run the command again.", ephemeral: true });
      }
      if (entry.userId !== interaction.user.id) {
        return interaction.reply({ content: "Only the user who ran that command can view this response.", ephemeral: true });
      }
      return interaction.reply({ ...entry.payload, ephemeral: true });
    }

    if (interaction.isModalSubmit() && interaction.customId === "u1819_testbot_auth") {
      const username = String(interaction.fields.getTextInputValue("tb_user") || "").trim().toLowerCase();
      const password = String(interaction.fields.getTextInputValue("tb_pass") || "");
      const user = users.find((u) => u.username === username);
      if (!user || !user.enabled || !verifyPassword(password, user.passwordHash)) {
        return interaction.reply({ content: "Invalid credentials.", ephemeral: true });
      }
      if (!user.isOwner && !(user.permissions && user.permissions.manageUsers)) {
        return interaction.reply({ content: "Admin only.", ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });
      await runTestbotReport(interaction);
      return;
    }

    if (interaction.isChatInputCommand()) {
      const name = interaction.commandName;

      if (name === "runtrigger") {
        if (
          !interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
          !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)
        ) {
          return interaction.reply({ content: "Admin only.", ephemeral: true });
        }
        const nameFilter = interaction.options.getString("name");
        await interaction.deferReply({ ephemeral: true });
        const targets = triggerRules.filter((r) => r.enabled && (nameFilter ? r.name === nameFilter : r.trigger === "manual"));
        if (targets.length === 0) return interaction.editReply("No matching triggers found.");
        for (const rule of targets) {
          for (const act of rule.actions || []) {
            if (!act.message) continue;
            const msg = act.message.replace(/\{user\}/g, `<@${interaction.user.id}>`).replace(/\{username\}/g, interaction.user.username);
            try {
              if (act.type === "dm") await interaction.user.send({ content: msg });
              else if (act.type === "channel" && act.channelId) {
                const ch = interaction.guild.channels.cache.get(act.channelId) || await interaction.guild.channels.fetch(act.channelId).catch(() => null);
                if (ch && ch.isTextBased()) await ch.send({ content: act.mentionUser ? `<@${interaction.user.id}> ${msg}` : msg });
              } else if (act.type === "role_add" && act.roleId) {
                const role = interaction.guild.roles.cache.get(act.roleId) || await interaction.guild.roles.fetch(act.roleId).catch(() => null);
                if (role) await interaction.member.roles.add(role).catch(() => {});
              } else if (act.type === "role_remove" && act.roleId) {
                const role = interaction.guild.roles.cache.get(act.roleId) || await interaction.guild.roles.fetch(act.roleId).catch(() => null);
                if (role) await interaction.member.roles.remove(role).catch(() => {});
              }
            } catch (e) {
              console.error("[RUNTRIGGER] action failed:", e.message);
            }
          }
          addAuditLog("TRIGGER", interaction.user.tag, `Manual trigger "${rule.name}" ran`, "manual");
        }
        return interaction.editReply(`✅ Ran ${targets.length} trigger(s).`);
      }

      if (name === "ping") {
        return interaction.reply({
          content: `Unit 1819 online — latency: **${Math.round(client.ws.ping)}ms**`,
          ephemeral: true
        });
      }

      if (name === "message") {
        if (
          !interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
          !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)
        ) {
          return interaction.reply({ content: "Admin only.", ephemeral: true });
        }
        const target = interaction.options.getUser("user", true);
        const msgText = interaction.options.getString("text", true);
        await interaction.deferReply({ ephemeral: true });
        try {
          await target.send({ content: msgText });
          // Set up DM relay: forward the user's replies back to this admin
          dmRelay.set(target.id, interaction.user.id);
          dmRelayReverse.set(interaction.user.id, target.id);
          return interaction.editReply(`✅ Anonymous message sent to <@${target.id}>. Their replies will be forwarded to you via DM.`);
        } catch (err) {
          return interaction.editReply(`Could not DM <@${target.id}>: ${err.message}`);
        }
      }

      if (name === "awardtop1") {
        if (
          !interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
          !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)
        ) {
          return interaction.reply({ content: "Admin only.", ephemeral: true });
        }
        await interaction.deferReply({ ephemeral: true });
        try {
          const cfg = botConfig;
          if (!cfg.ctfd?.enabled || !cfg.ctfd?.baseUrl || !cfg.ctfd?.apiToken) {
            return interaction.editReply("CTFd is not configured.");
          }
          await runCtfdSync();
          // find top1 member
          // announce in announce channel if set
          if (cfg.announceChannelId) {
            const ch = interaction.guild.channels.cache.get(cfg.announceChannelId);
            if (ch && ch.isTextBased()) {
              await ch.send({ content: "🏆 **#1 Player Awarded!** Congratulations to our current top operator." }).catch(() => {});
            }
          }
          return interaction.editReply("✅ Top player awarded (sync + role update complete).");
        } catch (err) {
          return interaction.editReply(`Error: ${err.message}`);
        }
      }


      if (name === "testbot") {
        if (
          !interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
          !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)
        ) {
          return interaction.reply({ content: "Admin only.", ephemeral: true });
        }
        const modal = new ModalBuilder()
          .setCustomId("u1819_testbot_auth")
          .setTitle("TestBot Authentication");
        modal.addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder().setCustomId("tb_user").setLabel("Admin username").setStyle(TextInputStyle.Short).setRequired(true)
          ),
          new ActionRowBuilder().addComponents(
            new TextInputBuilder().setCustomId("tb_pass").setLabel("Admin password").setStyle(TextInputStyle.Short).setRequired(true)
          )
        );
        return interaction.showModal(modal);
      }

      if (name === "postwriteup") {
        if (
          !interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
          !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)
        ) {
          return interaction.reply({ content: "Admin only.", ephemeral: true });
        }
        const title = interaction.options.getString("title", true);
        const content = interaction.options.getString("content", true);
        const chId = botConfig.ctfd?.writeupChannelId;
        if (!chId) {
          return interaction.reply({ content: "No writeup channel configured. Set it in the dashboard CTFd tab.", ephemeral: true });
        }
        await interaction.deferReply({ ephemeral: true });
        try {
          const ch = interaction.guild.channels.cache.get(chId) || await client.channels.fetch(chId).catch(() => null);
          if (!ch || !ch.isTextBased()) {
            return interaction.editReply("Writeup channel not found or not a text channel.");
          }
          const embed = new EmbedBuilder()
            .setTitle(`📝 ${title}`)
            .setDescription(content.slice(0, 4096))
            .setColor("#c9a24b")
            .setFooter({ text: `Posted by ${interaction.user.tag} • Unit 1819` })
            .setTimestamp();
          await ch.send({ embeds: [embed] });
          return interaction.editReply(`✅ Writeup posted to <#${chId}>.`);
        } catch (err) {
          return interaction.editReply(`Failed to post writeup: ${err.message}`);
        }
      }

      if (name === "endmessage") {
        if (
          !interaction.member.permissions.has(PermissionFlagsBits.Administrator) &&
          !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)
        ) {
          return interaction.reply({ content: "Admin only.", ephemeral: true });
        }
        const userId = dmRelayReverse.get(interaction.user.id);
        if (userId) {
          dmRelay.delete(userId);
          dmRelayReverse.delete(interaction.user.id);
          return interaction.reply({ content: `✅ DM relay ended.`, ephemeral: true });
        }
        return interaction.reply({ content: "No active DM relay session.", ephemeral: true });
      }

      if (name === "customize") {
        return interaction.reply({
          ...buildCustomizePayload(interaction.user.id, interaction.user),
          ephemeral: true
        });
      }

      if (name === "ticket") {
        const tCfg = botConfig.tickets;
        if (!tCfg.enabled) {
          return interaction.reply({ content: "Ticket system is currently disabled.", ephemeral: true });
        }
        const topics = tCfg.topics || [];
        if (topics.length > 1 || (topics[0]?.subOptions?.length || 0) > 0) {
          const menu = new StringSelectMenuBuilder()
            .setCustomId("u1819_ticket_topic")
            .setPlaceholder("Select what you need help with...")
            .addOptions(
              topics.slice(0, 25).map((tp) => ({
                label: tp.label,
                value: tp.id,
                ...(tp.description ? { description: tp.description } : {})
              }))
            );
          return interaction.reply({
            content: "What do you need help with? Choose a category below:",
            components: [new ActionRowBuilder().addComponents(menu)],
            ephemeral: true
          });
        }
        await interaction.deferReply({ ephemeral: true });
        try {
          const reason = interaction.options.getString("reason") || "";
          const ch = await createSupportTicket(interaction.guild, interaction.user, topics[0]?.id || "general", reason);
          return interaction.editReply(`Ticket created: <#${ch.id}>`);
        } catch (err) {
          return interaction.editReply(`Could not create ticket: ${err.message}`);
        }
      }

      if (name === "linkuser") {
        if (
          !interaction.member.permissions.has(PermissionFlagsBits.ManageNicknames) &&
          !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
        ) {
          return interaction.reply({ content: "You need **Manage Nicknames** or **Administrator** permission.", ephemeral: true });
        }
        const targetUser = interaction.options.getUser("user", true);
        const ctfdName = interaction.options.getString("ctfd_username", true);
        await interaction.deferReply({ ephemeral: true });
        try {
          const { link } = await linkDiscordUserToCtfd(targetUser.id, ctfdName, targetUser.tag);
          return interaction.editReply(
            `Linked <@${targetUser.id}> to CTFd user **${link.ctfdName}**${link.ctfdTeamName ? ` (Team: **${link.ctfdTeamName}**)` : ""}.`
          );
        } catch (err) {
          return interaction.editReply(`Could not link user: ${err.message}`);
        }
      }

      if (name === "unlinkuser") {
        if (
          !interaction.member.permissions.has(PermissionFlagsBits.ManageNicknames) &&
          !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
        ) {
          return interaction.reply({ content: "You need **Manage Nicknames** or **Administrator** permission.", ephemeral: true });
        }
        const targetUser = interaction.options.getUser("user", true);
        if (!ctfdLinks[targetUser.id]) {
          return interaction.reply({ content: `<@${targetUser.id}> does not have a linked CTFd account.`, ephemeral: true });
        }
        delete ctfdLinks[targetUser.id];
        writeJsonSafe(LINKS_PATH, ctfdLinks);
        const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        if (targetMember) await evaluateRoleRules("ctfd_unlinked", interaction.guild, targetMember);
        addAuditLog("CTFD", interaction.user.tag, `Unlinked CTFd account for ${targetUser.tag}`);
        return interaction.reply({ content: `Unlinked CTFd account for <@${targetUser.id}>.`, ephemeral: true });
      }

      if (name === "top10") {
        if (!botConfig.ctfd.enabled) {
          return interaction.reply({ content: "CTFd integration is disabled.", ephemeral: true });
        }
        await interaction.deferReply({ ephemeral: true });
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
          return interaction.editReply({ embeds: [embed] });
        } catch (err) {
          return interaction.editReply(`Could not reach CTFd: ${err.message}`);
        }
      }

      if (name === "purge") {
        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
          return interaction.reply({ content: "You need **Manage Messages** permission to purge.", ephemeral: true });
        }
        const count = interaction.options.getInteger("count", true);
        await interaction.deferReply({ ephemeral: true });
        const deleted = await interaction.channel.bulkDelete(count, true).catch(() => null);
        if (deleted) {
          addAuditLog("PURGE", interaction.user.tag, `Purged ${deleted.size} messages in #${interaction.channel.name}`);
          await sendModLog(interaction.guild, `[MOD] **${interaction.user.tag}** purged ${deleted.size} messages in <#${interaction.channel.id}>.`);
          return interaction.editReply(`Purged ${deleted.size} messages.`);
        }
        return interaction.editReply("Could not purge messages (messages older than 14 days cannot be bulk-deleted).");
      }

      const matched = botConfig.customCommands.find(
        (item) => String(item.trigger || "").toLowerCase().replace(/[^a-z0-9_-]/g, "") === name
      );
      if (matched) {
        if (matched.requiredRoleId && !interaction.member.roles.cache.has(matched.requiredRoleId)) {
          return interaction.reply({ content: "You do not have the required role for this command.", ephemeral: true });
        }
        const components = buildCommandComponents(matched);
        const replyText = applyMessageVars(matched.reply, { user: interaction.user, guild: interaction.guild });
        return interaction.reply({
          content: replyText.slice(0, 2000),
          ...(components.length > 0 ? { components } : {}),
          ephemeral: true
        });
      }
    }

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
      await interaction.deferReply({ ephemeral: true });

      const challenge = generateCaptcha(botConfig.verification.captchaType);
      activeCaptchas.set(interaction.user.id, {
        answer: challenge.answer,
        guildId: interaction.guildId,
        expiresAt: Date.now() + 5 * 60 * 1000,
        mode: "dm"
      });

      try {
        const dmChannel = await interaction.user.createDM();
        await dmChannel.send(
          `**Unit 1819 Verification Check**\n${challenge.prompt}\n\nReply directly to this DM with your answer within 5 minutes.`
        );
        return interaction.editReply(
          "Check your Direct Messages! Reply to my DM with the captcha answer to unlock your roles."
        );
      } catch (err) {
        console.error("[VERIFY_DM] Could not send DM:", err.message);
        activeCaptchas.delete(interaction.user.id);
        return interaction.editReply(
          "I couldn't DM you (your server DMs may be closed). Click **Verify in Channel (Private)** instead!"
        );
      }
    }

    if (interaction.isModalSubmit() && interaction.customId === "u1819_verify_modal") {
      await interaction.deferReply({ ephemeral: true });
      const pending = activeCaptchas.get(interaction.user.id);
      if (!pending || Date.now() > pending.expiresAt) {
        activeCaptchas.delete(interaction.user.id);
        return interaction.editReply("Your captcha session expired. Click the verification button again.");
      }

      const submitted = interaction.fields.getTextInputValue("captcha_answer").trim().toUpperCase();
      if (submitted !== pending.answer.toUpperCase()) {
        return interaction.editReply("Incorrect captcha answer. Click the verification button to try a new challenge.");
      }

      activeCaptchas.delete(interaction.user.id);
      const res = await grantVerificationRoles(interaction.guild, interaction.user.id);
      if (!res.ok) {
        return interaction.editReply(`Verification passed, but role assignment failed: ${res.reason}`);
      }
      return interaction.editReply("Clearance verified. Your server roles have been granted!");
    }

    if (interaction.isButton() && interaction.customId === "u1819_pref_toggle_sync") {
      if (!botConfig.customize?.allowOptOutSync) return interaction.reply({ content: "Disabled by admin.", ephemeral: true });
      const cur = getUserPref(interaction.user.id);
      setUserPref(interaction.user.id, { syncNickname: !cur.syncNickname });
      await interaction.update(buildCustomizePayload(interaction.user.id, interaction.user));
      if (botConfig.ctfd.enabled && !cur.syncNickname) runCtfdSync().catch(() => {});
      return;
    }

    if (interaction.isButton() && interaction.customId === "u1819_pref_toggle_pts") {
      if (!botConfig.customize?.allowHidePoints) return interaction.reply({ content: "Disabled by admin.", ephemeral: true });
      const cur = getUserPref(interaction.user.id);
      setUserPref(interaction.user.id, { showPoints: !cur.showPoints });
      await interaction.update(buildCustomizePayload(interaction.user.id, interaction.user));
      if (botConfig.ctfd.enabled) runCtfdSync().catch(() => {});
      return;
    }

    if (interaction.isButton() && interaction.customId === "u1819_pref_toggle_source") {
      if (botConfig.customize?.allowDiscordName === false) return interaction.reply({ content: "Disabled by admin.", ephemeral: true });
      const cur = getUserPref(interaction.user.id);
      const nextSource = cur.nameSource === "discord" ? "ctfd" : "discord";
      setUserPref(interaction.user.id, { nameSource: nextSource, syncNickname: true });
      await interaction.update(buildCustomizePayload(interaction.user.id, interaction.user));
      if (botConfig.ctfd.enabled) runCtfdSync().catch(() => {});
      return;
    }

    if (interaction.isButton() && interaction.customId === "u1819_pref_custom_modal") {
      if (botConfig.customize?.allowCustomName === false) return interaction.reply({ content: "Disabled by admin.", ephemeral: true });
      const cur = getUserPref(interaction.user.id);
      const modal = new ModalBuilder()
        .setCustomId("u1819_pref_custom_modal_submit")
        .setTitle("Set Custom Nickname");
      const input = new TextInputBuilder()
        .setCustomId("custom_nick_input")
        .setLabel("Desired Name (before [pts])")
        .setPlaceholder("e.g. Loaded_Arrow")
        .setValue(cur.customName || interaction.user.globalName || interaction.user.username)
        .setMaxLength(24)
        .setStyle(TextInputStyle.Short)
        .setRequired(true);
      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    if (interaction.isModalSubmit() && interaction.customId === "u1819_pref_custom_modal_submit") {
      await interaction.deferReply({ ephemeral: true });
      const customName = interaction.fields.getTextInputValue("custom_nick_input").trim().slice(0, 24);
      setUserPref(interaction.user.id, { nameSource: "custom", customName, syncNickname: true });
      if (!botConfig.ctfd.enabled && interaction.member?.manageable) {
        await interaction.member.setNickname(customName).catch(() => {});
      }
      await interaction.editReply({
        content: `Custom name updated to **${customName}**!`,
        ...buildCustomizePayload(interaction.user.id, interaction.user)
      });
      if (botConfig.ctfd.enabled) runCtfdSync().catch(() => {});
      return;
    }

    if (interaction.isButton() && interaction.customId === "u1819_pref_reset_nick") {
      if (!botConfig.customize?.allowResetNickname) return interaction.reply({ content: "Disabled by admin.", ephemeral: true });
      setUserPref(interaction.user.id, { syncNickname: false });
      await interaction.update(buildCustomizePayload(interaction.user.id, interaction.user));
      const member = await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);
      if (member && member.manageable) {
        await member.setNickname(null).catch(() => {});
      }
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "u1819_ticket_topic") {
      const topicId = interaction.values?.[0] || "general";
      const topicObj = (botConfig.tickets?.topics || []).find((t) => t.id === topicId);
      if (topicObj && Array.isArray(topicObj.subOptions) && topicObj.subOptions.length > 0) {
        const subMenu = new StringSelectMenuBuilder()
          .setCustomId(`u1819_ticket_sub:${topicObj.id}`)
          .setPlaceholder(topicObj.subPrompt || "Select a specific module...")
          .addOptions(
            topicObj.subOptions.slice(0, 25).map((so) => ({
              label: so.label,
              value: so.id,
              ...(so.description ? { description: so.description } : {})
            }))
          );
        return interaction.reply({
          content: `**${topicObj.label}** — ${topicObj.subPrompt || "Select a specific module below:"}`,
          components: [new ActionRowBuilder().addComponents(subMenu)],
          ephemeral: true
        });
      }
      await interaction.deferReply({ ephemeral: true });
      try {
        const ch = await createSupportTicket(interaction.guild, interaction.user, topicId);
        return interaction.editReply(`Your private ticket has been created: <#${ch.id}>`);
      } catch (err) {
        return interaction.editReply(`Could not create ticket: ${err.message}`);
      }
    }

    if (interaction.isStringSelectMenu() && interaction.customId.startsWith("u1819_ticket_sub:")) {
      const topicId = interaction.customId.slice("u1819_ticket_sub:".length);
      const subOptionId = interaction.values?.[0] || "";
      await interaction.deferUpdate();
      try {
        const ch = await createSupportTicket(interaction.guild, interaction.user, topicId, "", subOptionId);
        return interaction.editReply({
          content: `Your private ticket has been created: <#${ch.id}>`,
          components: []
        });
      } catch (err) {
        return interaction.editReply({
          content: `Could not create ticket: ${err.message}`,
          components: []
        });
      }
    }

    if (
      interaction.isButton() &&
      (interaction.customId === "u1819_ticket_open_btn" || interaction.customId.startsWith("u1819_ticket_open_topic:"))
    ) {
      const topicId = interaction.customId.startsWith("u1819_ticket_open_topic:")
        ? interaction.customId.slice("u1819_ticket_open_topic:".length)
        : (botConfig.tickets?.topics?.[0]?.id || "general");
      const topicObj = (botConfig.tickets?.topics || []).find((t) => t.id === topicId);
      if (topicObj && Array.isArray(topicObj.subOptions) && topicObj.subOptions.length > 0) {
        const subMenu = new StringSelectMenuBuilder()
          .setCustomId(`u1819_ticket_sub:${topicObj.id}`)
          .setPlaceholder(topicObj.subPrompt || "Select a specific module...")
          .addOptions(
            topicObj.subOptions.slice(0, 25).map((so) => ({
              label: so.label,
              value: so.id,
              ...(so.description ? { description: so.description } : {})
            }))
          );
        return interaction.reply({
          content: `**${topicObj.label}** — ${topicObj.subPrompt || "Select a specific module below:"}`,
          components: [new ActionRowBuilder().addComponents(subMenu)],
          ephemeral: true
        });
      }
      await interaction.deferReply({ ephemeral: true });
      try {
        const ch = await createSupportTicket(interaction.guild, interaction.user, topicId);
        return interaction.editReply(`Your private ticket has been created: <#${ch.id}>`);
      } catch (err) {
        return interaction.editReply(`Could not create ticket: ${err.message}`);
      }
    }

    if (interaction.isButton() && interaction.customId === "u1819_ticket_claim") {
      const meta = ticketStore.open?.[interaction.channelId];
      if (meta) {
        meta.claimedBy = interaction.user.id;
        writeJsonSafe(TICKETS_PATH, ticketStore);
      }
      return interaction.reply({ content: `Ticket claimed by <@${interaction.user.id}>.` });
    }

    if (interaction.isButton() && interaction.customId === "u1819_ticket_close") {
      await interaction.reply({ content: "Generating transcript and closing ticket...", ephemeral: true });
      return closeSupportTicket(interaction.channel, interaction.user);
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
          if (interaction.member) await evaluateRoleRules("ctfd_linked", interaction.guild, interaction.member);
          addAuditLog("CTFD", interaction.user.tag, `Linked to CTFd user "${matchedUser.name}"`);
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

    if (interaction.isButton() && interaction.customId.startsWith("u1819_cmd_btn:")) {
      const [, trigger, btnId] = interaction.customId.split(":");
      const cmdObj = botConfig.customCommands.find((c) => c.trigger === trigger);
      const btn = cmdObj?.buttons?.find((b) => b.id === btnId);
      if (!btn) {
        return interaction.reply({ content: "This button action is no longer configured.", ephemeral: true });
      }
      if (btn.actionType === "ctfd_link") return openCtfdLinkLauncher(interaction);
      if (btn.actionType === "verify") return openCaptchaModal(interaction);
      if (btn.actionType === "customize") return interaction.reply({ ...buildCustomizePayload(interaction.user.id, interaction.user), ephemeral: true });
      if (btn.actionType === "ticket") {
        await interaction.deferReply({ ephemeral: true });
        try {
          const ch = await createSupportTicket(interaction.guild, interaction.user, "general");
          return interaction.editReply(`Ticket created: <#${ch.id}>`);
        } catch (err) {
          return interaction.editReply(err.message);
        }
      }
      await interaction.deferReply({ ephemeral: true });
      const msg = await applyRoleToggle(interaction.guild, interaction.user.id, btn.roleId);
      return interaction.editReply(msg);
    }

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
      if (opt.actionType === "customize") return interaction.reply({ ...buildCustomizePayload(interaction.user.id, interaction.user), ephemeral: true });
      if (opt.actionType === "ticket") {
        await interaction.deferReply({ ephemeral: true });
        try {
          const ch = await createSupportTicket(interaction.guild, interaction.user, "general");
          return interaction.editReply(`Ticket created: <#${ch.id}>`);
        } catch (err) {
          return interaction.editReply(err.message);
        }
      }
      await interaction.deferReply({ ephemeral: true });
      const msg = await applyRoleToggle(interaction.guild, interaction.user.id, opt.roleId);
      return interaction.editReply(`${opt.label}: ${msg}`);
    }
  } catch (err) {
    console.error("[INTERACTION] Error:", err);
    const msg = `An unexpected error occurred: ${err && err.message ? err.message : String(err)}`.slice(0, 1900);
    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({ content: msg }).catch(() => {});
      } else if (interaction.isRepliable()) {
        await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
      }
    } catch {}
  }
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  if (!message.guild) {
    // --- DM Relay: forward replies between admin and target user ---
    const authorId = message.author.id;
    // If the author is a user being messaged, forward to admin
    if (dmRelay.has(authorId)) {
      const adminId = dmRelay.get(authorId);
      try {
        const admin = await client.users.fetch(adminId).catch(() => null);
        if (admin) {
          await admin.send({ content: `📩 **Reply from <@${authorId}>:**\n${message.content}` });
        }
      } catch (e) {
        console.error("[DM_RELAY] Failed to forward to admin:", e.message);
      }
      return;
    }
    // If the author is an admin with an active relay, forward to the user
    if (dmRelayReverse.has(authorId)) {
      const userId = dmRelayReverse.get(authorId);
      try {
        const user = await client.users.fetch(userId).catch(() => null);
        if (user) {
          await user.send({ content: message.content });
        }
      } catch (e) {
        console.error("[DM_RELAY] Failed to forward to user:", e.message);
      }
      return;
    }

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
    const guild = client.guilds.cache.get(pending.guildId) || (await client.guilds.fetch(pending.guildId).catch(() => null));
    if (!guild) {
      await message.reply("Could not locate the server to apply roles.");
      return;
    }

    const res = await grantVerificationRoles(guild, message.author.id);
    if (!res.ok) {
      await message.reply(`Code accepted, but I couldn't assign roles: ${res.reason}`);
      return;
    }
    await message.reply("Clearance verified! Your server roles have been granted.");
    return;
  }

  const removedByAutoMod = await checkAutoMod(message);
  if (removedByAutoMod) return;

  const prefix = botConfig.prefix || "!1819";
  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/\s+/);
  const cmd = (args.shift() || "").toLowerCase();
  if (!cmd) return;

  if (cmd === "ping") {
    await sendPrivatePrefixResponse(message, {
      content: `Unit 1819 online — latency: **${Math.round(client.ws.ping)}ms**`
    }, "ping");
    return;
  }

  if (cmd === "customize") {
    const payload = buildCustomizePayload(message.author.id, message.author);
    await sendPrivatePrefixResponse(message, payload, "customize");
    return;
  }

  if (cmd === "ticket") {
    const sub = (args[0] || "").toLowerCase();
    if (sub === "close" && ticketStore.open?.[message.channel.id]) {
      await closeSupportTicket(message.channel, message.author);
      return;
    }
    if (sub === "add" && ticketStore.open?.[message.channel.id]) {
      const target = message.mentions.members.first();
      if (!target) {
        await sendPrivatePrefixResponse(message, { content: `Usage: \`${prefix}ticket add @User\`` }, "ticket");
        return;
      }
      await message.channel.permissionOverwrites.edit(target.id, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true
      }).catch(() => {});
      await message.channel.send(`Added <@${target.id}> to this ticket.`);
      return;
    }
    try {
      const ch = await createSupportTicket(message.guild, message.author, "general", args.join(" "));
      await sendPrivatePrefixResponse(message, { content: `Your private support ticket has been created: <#${ch.id}>` }, "ticket");
    } catch (err) {
      await sendPrivatePrefixResponse(message, { content: `Could not create ticket: ${err.message}` }, "ticket");
    }
    return;
  }

  if (cmd === "linkuser") {
    if (
      !message.member.permissions.has(PermissionFlagsBits.ManageNicknames) &&
      !message.member.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      await sendPrivatePrefixResponse(message, {
        content: "You need **Manage Nicknames** or **Administrator** permission to link other users."
      }, "linkuser");
      return;
    }
    const targetMember = message.mentions.members.first();
    const ctfdName = args.slice(1).join(" ").trim();
    if (!targetMember || !ctfdName) {
      await sendPrivatePrefixResponse(message, {
        content: `Usage: \`${prefix}linkuser @DiscordUser <ctfd_username>\``
      }, "linkuser");
      return;
    }
    try {
      const { link } = await linkDiscordUserToCtfd(targetMember.id, ctfdName, targetMember.user.tag);
      await sendPrivatePrefixResponse(message, {
        content: `Linked <@${targetMember.id}> to CTFd user **${link.ctfdName}**${link.ctfdTeamName ? ` (Team: **${link.ctfdTeamName}**)` : ""}.`
      }, "linkuser");
    } catch (err) {
      await sendPrivatePrefixResponse(message, { content: `Could not link user: ${err.message}` }, "linkuser");
    }
    return;
  }

  if (cmd === "unlinkuser") {
    if (
      !message.member.permissions.has(PermissionFlagsBits.ManageNicknames) &&
      !message.member.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      await sendPrivatePrefixResponse(message, {
        content: "You need **Manage Nicknames** or **Administrator** permission to unlink users."
      }, "unlinkuser");
      return;
    }
    const targetMember = message.mentions.members.first();
    if (!targetMember) {
      await sendPrivatePrefixResponse(message, { content: `Usage: \`${prefix}unlinkuser @DiscordUser\`` }, "unlinkuser");
      return;
    }
    if (!ctfdLinks[targetMember.id]) {
      await sendPrivatePrefixResponse(message, { content: `<@${targetMember.id}> does not have a linked CTFd account.` }, "unlinkuser");
      return;
    }
    delete ctfdLinks[targetMember.id];
    writeJsonSafe(LINKS_PATH, ctfdLinks);
    await evaluateRoleRules("ctfd_unlinked", message.guild, targetMember);
    addAuditLog("CTFD", message.author.tag, `Unlinked CTFd account for ${targetMember.user.tag}`);
    await sendPrivatePrefixResponse(message, { content: `Unlinked CTFd account for <@${targetMember.id}>.` }, "unlinkuser");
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
      await sendPrivatePrefixResponse(message, { embeds: [embed] }, "top10");
    } catch (err) {
      await sendPrivatePrefixResponse(message, { content: `Could not reach CTFd: ${err.message}` }, "top10");
    }
    return;
  }

  if (cmd === "purge" && botConfig.enablePurgeCommand) {
    if (!message.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await sendPrivatePrefixResponse(message, { content: "You need **Manage Messages** permission to purge." }, "purge");
      return;
    }
    const count = Math.min(Math.max(parseInt(args[0], 10) || 0, 1), 100);
    if (!count) {
      await sendPrivatePrefixResponse(message, { content: `Usage: \`${prefix}purge <1-100>\`` }, "purge");
      return;
    }
    await message.delete().catch(() => {});
    const deleted = await message.channel.bulkDelete(count, true).catch(() => null);
    if (deleted) {
      addAuditLog("PURGE", message.author.tag, `Purged ${deleted.size} messages in #${message.channel.name}`);
      await sendModLog(message.guild, `[MOD] **${message.author.tag}** purged ${deleted.size} messages in <#${message.channel.id}>.`);
    }
    return;
  }

  const matched = botConfig.customCommands.find(
    (item) => String(item.trigger || "").toLowerCase() === cmd
  );
  if (matched && matched.reply) {
    if (matched.requiredRoleId && !message.member.roles.cache.has(matched.requiredRoleId)) {
      await sendPrivatePrefixResponse(message, { content: "You do not have the required role for this command." }, cmd);
      return;
    }
    const components = buildCommandComponents(matched);
    const replyText = applyMessageVars(matched.reply, { user: message.author, guild: message.guild });
    const payload = {
      content: replyText.slice(0, 2000),
      ...(components.length > 0 ? { components } : {})
    };

    if (matched.dmOnly) {
      await message.delete().catch(() => {});
      await message.author.send(payload).catch(() => {
        sendPrivatePrefixResponse(message, { content: "Enable DMs from server members to receive this response." }, cmd);
      });
    } else {
      await sendPrivatePrefixResponse(message, payload, cmd);
    }
  }
});

// --- Express Web Console ---
const app = express();
app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/tools/sync-now", requireAuth, (req, res, next) => {
  const guildId = String(req.body?.guildId || req.query?.guildId || "").trim();
  const perms = getEffectivePermissions(req.user, guildId);
  if (perms.ctfd || perms.tools) return next();
  return res.status(403).json({ error: "Missing permission: tools" });
}, async (req, res) => {
  await syncToolRepositoryToCtfd();
  res.json({ ok: true });
});

app.post("/api/tools/submit", async (req, res) => {
  const tsCfg = botConfig.toolSync || DEFAULT_CONFIG.toolSync;
  if (tsCfg.enabled === false || tsCfg.allowSiteSubmissions === false) {
    return res.status(403).json({ error: "Site tool submissions are disabled." });
  }

  const title = String(req.body?.title || "").trim().slice(0, 100);
  const category = String(req.body?.category || "").trim();
  const description = String(req.body?.description || "").trim().slice(0, 1700);
  const toolUrl = String(req.body?.toolUrl || "").trim();
  const ctfdUserId = req.body?.ctfdUserId ? Number(req.body.ctfdUserId) : null;
  const ctfdUsername = String(req.body?.ctfdUsername || "").trim();

  if (tsCfg.requireCtfdLogin !== false && !ctfdUserId && !ctfdUsername) {
    return res.status(401).json({ error: "You must be signed into CTFd to submit a tool." });
  }
  if (!title || !description || !toolUrl) {
    return res.status(400).json({ error: "Tool Name, Tool Description, and Link to Tool are required." });
  }

  const targetChannelId = tsCfg.forumChannelId || TOOL_REPO_CHANNEL_ID;
  const forum = await client.channels.fetch(targetChannelId).catch(() => null);
  if (!forum || forum.type !== ChannelType.GuildForum) {
    return res.status(404).json({ error: "Tool Repository forum channel not found." });
  }

  const reqSiteRoles = Array.isArray(tsCfg.siteSubmitRoleIds) ? tsCfg.siteSubmitRoleIds.filter(Boolean) : [];
  if (reqSiteRoles.length > 0) {
    const matchedEntry = Object.entries(ctfdLinks).find(([, link]) =>
      (ctfdUserId && Number(link.ctfdId) === ctfdUserId) ||
      (ctfdUsername && String(link.ctfdName || "").toLowerCase() === ctfdUsername.toLowerCase())
    );
    if (!matchedEntry) {
      return res.status(403).json({
        error: "Your CTFd account must be linked to Discord (/link) and have the required role to submit tools."
      });
    }
    const discordMember = await forum.guild.members.fetch(matchedEntry[0]).catch(() => null);
    const hasRole = discordMember && reqSiteRoles.some((rid) => discordMember.roles.cache.has(rid));
    if (!hasRole) {
      return res.status(403).json({
        error: "You do not have the required Discord role to submit tools from the site."
      });
    }
  }

  let matchedTagIds = category
    ? forum.availableTags
        .filter((t) => t.name.toLowerCase() === category.toLowerCase())
        .map((t) => t.id)
    : [];
  if (matchedTagIds.length === 0 && forum.availableTags.length > 0) {
    matchedTagIds = [forum.availableTags[0].id];
  }

  const postBody = `${description}\n\nTool Link: ${toolUrl}${ctfdUsername ? `\nSubmitted by: ${ctfdUsername}` : ""}`;

  try {
    const created = await forum.threads.create({
      name: title,
      message: { content: postBody.slice(0, 2000) },
      ...(matchedTagIds.length > 0 ? { appliedTags: matchedTagIds.slice(0, 5) } : {})
    });
    const url = toolUrl || created.url || `https://discord.com/channels/${forum.guild.id}/${created.id}`;
    addAuditLog("CTFD_TOOLS", ctfdUsername || "Web Submission", `Submitted tool "${title}" from /add-tool`);
    setTimeout(() => syncToolRepositoryToCtfd().catch(() => {}), 1500);
    return res.json({ ok: true, url });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});


app.get("/api/tools/list", requireAuth, (req, res, next) => {
  const guildId = String(req.query?.guildId || "").trim();
  const perms = getEffectivePermissions(req.user, guildId);
  if (perms.ctfd || perms.tools) return next();
  return res.status(403).json({ error: "Missing permission: tools" });
}, async (req, res) => {
  try {
    const tsCfg = botConfig.toolSync || DEFAULT_CONFIG.toolSync;
    const result = { siteTools: [], discordSources: [], discordTargets: [] };

    try {
      const targetRoute = String(tsCfg.ctfdPageRoute || "tools").trim();
      const targetTitle = String(tsCfg.ctfdPageTitle || "Tool Repository").trim();
      const existing = await ctfdFindPage(targetRoute, targetTitle);
      if (!existing) {
        result.siteError = `No CTFd page found for route "${targetRoute}" / title "${targetTitle}".`;
      } else if (!existing?.content) {
        result.siteError = "CTFd page found but content is empty.";
      } else {
        const markerRegex = /(<script[^>]*id=["']toolsData["'][^>]*>)([\s\S]*?)(<\/script>)/i;
        const m = existing.content.match(markerRegex);
        if (!m) {
          result.siteError = "CTFd tools page found, but toolsData marker was not found (page format mismatch).";
        } else {
          try { result.siteTools = JSON.parse((m[2] || "[]").trim()); } catch (e) { result.siteError = "Failed to parse toolsData JSON from CTFd page."; }
        }
      }
    } catch (e) {
      result.siteError = e.message;
    }

    const forums = getToolRepoForums();
    result.discordTargets = forums.map((f) => ({ guildId: f.guildId, guildName: f.guildName, channelId: f.channelId, channelName: f.channelName }));
    const catSet = new Set();
    for (const f of forums) {
      for (const t of (f.forum.availableTags || [])) { if (t?.name) catSet.add(t.name); }
    }
    for (const t of (result.siteTools || [])) {
      for (const c of (t.categories || [])) { if (c) catSet.add(c); }
    }
    for (const target of forums) {
      const source = { guildId: target.guildId, guildName: target.guildName, channelId: target.channelId, channelName: target.channelName, tools: [] };
      try {
        const active = await target.forum.threads.fetchActive().catch(() => null);
        const archived = await target.forum.threads.fetchArchived({ limit: 100 }).catch(() => null);
        const threadMap = new Map();
        if (active?.threads) for (const [id, th] of active.threads) threadMap.set(id, th);
        if (archived?.threads) for (const [id, th] of archived.threads) threadMap.set(id, th);
        for (const thread of threadMap.values()) {
          const starter = await thread.fetchStarterMessage().catch(() => null);
          const rawDesc = (starter?.content || "").trim();
          const linkMatch = rawDesc.match(/^Tool Link:\s*(https?:\/\/\S+)/im);
          const submittedByMatch = rawDesc.match(/^Submitted by:\s*(.+)$/im);
          const cleanDescription = rawDesc.replace(/^Tool Link:\s*https?:\/\/\S+\s*/im, "").replace(/^Submitted by:\s*.+$/im, "").trim() || rawDesc;
          const tagNames = (thread.appliedTags || []).map((tid) => target.forum.availableTags.find((t) => t.id === tid)?.name).filter(Boolean);
          source.tools.push({
            id: thread.id,
            title: thread.name,
            description: cleanDescription,
            url: (linkMatch ? linkMatch[1].trim() : "") || thread.url || "",
            categories: tagNames.length ? tagNames : ["Uncategorized"],
            submittedBy: submittedByMatch ? stripPointsFromName(submittedByMatch[1]) : ""
          });
        }
        source.tools.sort((a, b) => a.title.localeCompare(b.title));
      } catch (e) {
        source.error = e.message;
      }
      for (const t of (source.tools || [])) {
        for (const c of (t.categories || [])) { if (c) catSet.add(c); }
      }
      result.discordSources.push(source);
    }

    result.availableCategories = dedupeCategories([...catSet]);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


function triggerAuth(req, res, next) {
  const guildId = String(req.query?.guildId || req.body?.guildId || "").trim();
  const perms = getEffectivePermissions(req.user, guildId);
  if (req.user?.isOwner || perms.manageUsers || perms.ctfd || perms.tools) return next();
  return res.status(403).json({ error: "Missing permission" });
}

app.get("/api/triggers", requireAuth, triggerAuth, (req, res) => {
  res.json({ ok: true, triggers: triggerRules });
});

app.post("/api/triggers", requireAuth, triggerAuth, (req, res) => {
  const body = req.body || {};
  if (Array.isArray(body.triggers)) {
    triggerRules = body.triggers.map(sanitizeTriggerRule);
  } else if (body.trigger) {
    const idx = triggerRules.findIndex((t) => t.id === body.trigger.id);
    const sanitized = sanitizeTriggerRule(body.trigger);
    if (idx >= 0) triggerRules[idx] = sanitized;
    else triggerRules.push(sanitized);
  } else if (body.deleteId) {
    triggerRules = triggerRules.filter((t) => t.id !== body.deleteId);
  }
  writeTriggerRules();
  res.json({ ok: true, triggers: triggerRules });
});

app.post("/api/tools/update", requireAuth, (req, res, next) => {
  const guildId = String(req.body?.guildId || req.query?.guildId || "").trim();
  const perms = getEffectivePermissions(req.user, guildId);
  if (perms.ctfd || perms.tools) return next();
  return res.status(403).json({ error: "Missing permission: tools" });
}, async (req, res) => {
  try {
    const tsCfg = botConfig.toolSync || DEFAULT_CONFIG.toolSync;
    const body = req.body || {};
    const originalTitle = String(body.originalTitle || "").trim();
    const originalUrl = String(body.originalUrl || "").trim();
    const newTitle = String(body.title || "").trim().slice(0, 100);
    const newDescription = String(body.description || "").trim().slice(0, 2000);
    const newUrl = String(body.url || "").trim();
    const newCategories = Array.isArray(body.categories) ? body.categories.map((c) => String(c).trim()).filter(Boolean) : [];
    const updateSite = Boolean(body.updateSite);
    const requestedGuildIds = Array.isArray(body.discordGuildIds) ? body.discordGuildIds.map((x) => String(x)).filter(Boolean) : [];
    const updateAllDiscord = body.updateAllDiscord === true;

    if (!originalTitle) return res.status(400).json({ error: "Original tool title is required." });
    if (!newTitle) return res.status(400).json({ error: "Tool title is required." });
    if (!updateSite && !updateAllDiscord && requestedGuildIds.length === 0) {
      return res.status(400).json({ error: "Select at least one place to update." });
    }

    if (updateSite && (!botConfig.ctfd?.enabled || !botConfig.ctfd?.baseUrl || !botConfig.ctfd?.apiToken)) {
      return res.status(400).json({ error: "CTFd is not configured on the bot (needed to update site)." });
    }

    const result = { site: false, discord: [] };

    // Update Discord threads
    const targets = getToolRepoForums().filter((f) => updateAllDiscord || requestedGuildIds.includes(f.guildId));
    for (const target of targets) {
      const forum = target.forum;
      let updated = false;
      const active = await forum.threads.fetchActive().catch(() => null);
      const archived = await forum.threads.fetchArchived({ limit: 100 }).catch(() => null);
      const all = [];
      if (active?.threads) for (const [, th] of active.threads) all.push(th);
      if (archived?.threads) for (const [, th] of archived.threads) all.push(th);
      const match = all.find((th) => String(th.name || "").trim().toLowerCase() === originalTitle.toLowerCase());
      if (match) {
        try {
          if (newTitle && newTitle !== match.name) await match.setName(newTitle).catch(() => {});
          // Update starter message if bot authored it
          const starter = await match.fetchStarterMessage().catch(() => null);
          let starterUpdated = false;
          let starterNote = "";
          if (starter && starter.author?.id === client.user?.id) {
            const existingSubmittedBy = String(starter.content || "").match(/^Submitted by:\s*(.+)$/im)?.[1]?.trim() || "";
            const submittedLine = existingSubmittedBy ? `\n\nSubmitted by: ${existingSubmittedBy}` : "";
            const bodyText = `${newDescription}\n\nTool Link: ${newUrl || originalUrl || match.url}${submittedLine}`;
            await starter.edit({ content: bodyText.slice(0, 2000) });
            starterUpdated = true;
          } else {
            const changes = [];
            if (newTitle && newTitle !== originalTitle) changes.push(`Title: ${originalTitle} -> ${newTitle}`);
            if (newDescription) changes.push(`Description: ${newDescription}`);
            if (newUrl) changes.push(`Link: ${newUrl}`);
            if (newCategories.length) changes.push(`Categories: ${newCategories.join(", ")}`);
            const msg = `**An admin updated the tool:**\n${changes.map(c => `- ${c}`).join("\n") || "- Tool details updated."}`;
            await match.send({ content: msg.slice(0, 2000) }).catch(() => {});
            starterNote = starter
              ? "starter message not authored by bot (posted update comment instead)"
              : "starter message not found (posted update comment instead)";
          }
          // Update tags if categories provided
          if (newCategories.length > 0) {
            const matchedTagIds = newCategories
              .map((catName) => forum.availableTags.find((t) => t.name.toLowerCase() === String(catName).trim().toLowerCase())?.id)
              .filter(Boolean)
              .slice(0, 5);
            if (matchedTagIds.length > 0) await match.setAppliedTags(matchedTagIds).catch(() => {});
          }
          updated = true;
          result.discord.push({ guildId: target.guildId, guildName: target.guildName, updated, starterUpdated, note: starterNote || undefined });
          continue;
        } catch (e) {
          result.discord.push({ guildId: target.guildId, guildName: target.guildName, updated: false, error: e.message });
          continue;
        }
      }
      result.discord.push({ guildId: target.guildId, guildName: target.guildName, updated, note: "tool thread not found" });
    }

    // Update CTFd site
    if (updateSite) {
      try {
        const targetRoute = String(tsCfg.ctfdPageRoute || "tools").trim();
        const targetTitle = String(tsCfg.ctfdPageTitle || "Tool Repository").trim();
        const existing = await ctfdFindPage(targetRoute, targetTitle);
        if (existing?.content) {
          const markerRegex = /(<script[^>]*id=["']toolsData["'][^>]*>)([\s\S]*?)(<\/script>)/i;
          const m = existing.content.match(markerRegex);
          if (m) {
            let siteTools = [];
            try { siteTools = JSON.parse((m[2] || "[]").trim()); } catch { siteTools = []; }
            let changed = false;
            siteTools = siteTools.map((t) => {
              const sameTitle = String(t.title || "").trim().toLowerCase() === originalTitle.toLowerCase();
              const sameUrl = originalUrl && String(t.url || "").trim() === originalUrl;
              if (sameTitle && (sameUrl || !originalUrl || !t.url)) {
                changed = true;
                return {
                  ...t,
                  title: newTitle,
                  description: newDescription || t.description,
                  url: newUrl || t.url,
                  categories: newCategories.length ? newCategories : (t.categories || ["Uncategorized"])
                };
              }
              return t;
            });
            if (changed) {
              const safeJson = JSON.stringify(siteTools, null, 2).replace(/<\/script>/gi, "<\\/script>");
              const newContent = existing.content.replace(markerRegex, `$1\n${safeJson}\n  $3`);
              await ctfdRequest(`/api/v1/pages/${existing.id}`, "PATCH", { content: newContent });
              result.site = true;
            } else {
              result.siteError = "Tool not found on site page (title/URL did not match).";
            }
          }
        }
      } catch (e) {
        result.siteError = e.message;
      }
    }

    addAuditLog("CTFD_TOOLS", req.user?.username || "Admin", `Updated tool "${originalTitle}"`);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});
app.post("/api/tools/delete", async (req, res) => {
  try {
    const tsCfg = botConfig.toolSync || DEFAULT_CONFIG.toolSync;
    const title = String(req.body?.title || "").trim();
    const url = String(req.body?.url || "").trim();
    const ctfdUserId = req.body?.ctfdUserId ? Number(req.body.ctfdUserId) : null;
    const ctfdUsername = String(req.body?.ctfdUsername || "").trim();

    // Targets (backward compatible defaults)
    const body = req.body || {};
    const hasTargets = typeof body.removeFromSite === "boolean" || Array.isArray(body.removeFromDiscordGuildIds) || typeof body.removeFromAllDiscord === "boolean";
    const removeFromSite = hasTargets ? Boolean(body.removeFromSite) : true;
    const requestedGuildIds = Array.isArray(body.removeFromDiscordGuildIds)
      ? body.removeFromDiscordGuildIds.map((x) => String(x)).filter(Boolean)
      : [];
    const removeFromAllDiscord = hasTargets ? (body.removeFromAllDiscord === true) : true; // legacy/default: all discord

    if (!removeFromSite && !removeFromAllDiscord && requestedGuildIds.length === 0) {
      return res.status(400).json({ error: "Select at least one place to remove the tool from." });
    }

    // Allow either: authenticated bot-console user with tools/ctfd permission, OR CTFd admin
    let authorized = false;
    let actorName = ctfdUsername || "CTFd Admin";
    const cookies = parseCookies(req);
    const sid = cookies["u1819_sid"];
    const session = sid ? sessions.get(sid) : null;
    if (session && session.expiresAt > Date.now()) {
      const consoleUser = users.find((u) => u.username === session.username && u.enabled);
      if (consoleUser) {
        const perms = getEffectivePermissions(consoleUser, String(body.guildId || req.query?.guildId || "").trim());
        if (perms.ctfd || perms.tools || consoleUser.isOwner) {
          authorized = true;
          actorName = consoleUser.username;
        }
      }
    }

    if (!authorized) {
      if (!ctfdUserId && !ctfdUsername) {
        return res.status(401).json({ error: "CTFd login required." });
      }
      if (!botConfig.ctfd?.enabled || !botConfig.ctfd?.baseUrl || !botConfig.ctfd?.apiToken) {
        return res.status(400).json({ error: "CTFd is not configured on the bot." });
      }

      // Verify admin via CTFd API
      let isAdmin = false;
      if (ctfdUserId) {
        const payload = await ctfdRequest(`/api/v1/users/${ctfdUserId}`, "GET").catch(() => null);
        const u = payload?.data;
        isAdmin = Boolean(u && (u.type === "admin" || u.type === "staff"));
      }
      if (!isAdmin && ctfdUsername) {
        const payload = await ctfdRequest(`/api/v1/users?field=name&q=${encodeURIComponent(ctfdUsername)}`, "GET").catch(() => null);
        const usersList = Array.isArray(payload?.data) ? payload.data : [];
        const match = usersList.find((x) => String(x.name || "").toLowerCase() === ctfdUsername.toLowerCase());
        if (match && (match.type === "admin" || match.type === "staff")) isAdmin = true;
      }
      if (!isAdmin) {
        return res.status(403).json({ error: "Only CTFd admins can remove tools." });
      }
      authorized = true;
      actorName = ctfdUsername || "CTFd Admin";
    }

    if (removeFromSite && (!botConfig.ctfd?.enabled || !botConfig.ctfd?.baseUrl || !botConfig.ctfd?.apiToken)) {
      return res.status(400).json({ error: "CTFd is not configured on the bot (needed to remove from site)." });
    }

    const results = { site: false, discord: [] };

    // Remove from selected Discord forum(s)
    const targets = getToolRepoForums().filter((f) => removeFromAllDiscord || requestedGuildIds.includes(f.guildId));
    for (const target of targets) {
      const forum = target.forum;
      let deleted = false;

      const m = String(url || "").match(/\/channels\/\d+\/(\d+)/);
      let threadId = m ? m[1] : "";
      if (threadId) {
        const thread = await forum.threads.fetch(threadId).catch(() => null);
        if (thread) {
          await thread.delete("Deleted by CTFd admin from tools page").catch(async () => {
            await thread.setArchived(true, "Archived by CTFd admin from tools page");
          });
          deleted = true;
        }
      }

      if (!deleted && title) {
        const active = await forum.threads.fetchActive().catch(() => null);
        const archived = await forum.threads.fetchArchived({ limit: 100 }).catch(() => null);
        const all = [];
        if (active?.threads) for (const [, th] of active.threads) all.push(th);
        if (archived?.threads) for (const [, th] of archived.threads) all.push(th);
        const match = all.find((th) => String(th.name || "").trim().toLowerCase() === title.toLowerCase());
        if (match) {
          await match.delete("Deleted by CTFd admin from tools page").catch(async () => {
            await match.setArchived(true, "Archived by CTFd admin from tools page");
          });
          deleted = true;
        }
      }

      results.discord.push({ guildId: target.guildId, guildName: target.guildName, deleted });
    }

    // Remove from CTFd site page (immediate)
    if (removeFromSite) {
      try {
        const targetRoute = String(tsCfg.ctfdPageRoute || "tools").trim();
        const targetTitle = String(tsCfg.ctfdPageTitle || "Tool Repository").trim();
        const existing = await ctfdFindPage(targetRoute, targetTitle);
        if (existing?.content) {
          const markerRegex = /(<script[^>]*id=["']toolsData["'][^>]*>)([\s\S]*?)(<\/script>)/i;
          const m = existing.content.match(markerRegex);
          if (m) {
            let siteTools = [];
            try { siteTools = JSON.parse((m[2] || "[]").trim()); } catch { siteTools = []; }
            const before = siteTools.length;
            siteTools = siteTools.filter((t) => {
              const sameTitle = String(t.title || "").trim().toLowerCase() === String(title || "").trim().toLowerCase();
              const sameUrl = url && String(t.url || "").trim() === String(url).trim();
              return !(sameTitle && (sameUrl || !url || !t.url));
            });
            if (siteTools.length !== before) {
              const safeJson = JSON.stringify(siteTools, null, 2).replace(/<\/script>/gi, "<\\/script>");
              const newContent = existing.content.replace(markerRegex, `$1\n${safeJson}\n  $3`);
              await ctfdRequest(`/api/v1/pages/${existing.id}`, "PATCH", { content: newContent });
              results.site = true;
            }
          }
        }
      } catch (e) {
        // don't fail whole request; discord deletions may have succeeded
        results.siteError = e.message;
      }
    }

    addAuditLog("CTFD_TOOLS", actorName, `Removed tool "${title || url}" (site=${removeFromSite}, discord=${results.discord.filter(d=>d.deleted).map(d=>d.guildName).join(", ") || "none"})`);

    // If Discord posts were deleted but the admin chose to KEEP the tool on the site,
    // do NOT resync here. Sync rebuilds the site from Discord sources and would remove it from the site.
    // Site-only/site+discord removals are already applied directly above.
    const anyDiscordDeleted = results.discord.some((d) => d.deleted);
    if (anyDiscordDeleted && removeFromSite) {
      // Site was already patched directly; avoid extra resync race.
    }

    return res.json({ ok: true, ...results });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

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
    expiresAt: Date.now() + SESSION_TTL_MS,
    mustChangePassword: Boolean(user.mustChangePassword)
  });

  res.setHeader(
    "Set-Cookie",
    `u1819_sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`
  );
  res.json({ ok: true, mustChangePassword: Boolean(user.mustChangePassword) });
});

app.post("/api/change-password", requireAuth, (req, res) => {
  const user = req.user;
  const currentPassword = String(req.body?.currentPassword || "");
  const newPassword = String(req.body?.newPassword || "");
  if (newPassword.length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters." });
  }
  if (!user.mustChangePassword) {
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      return res.status(401).json({ error: "Current password is incorrect." });
    }
  }
  user.passwordHash = hashPassword(newPassword);
  user.mustChangePassword = false;
  const cookies = parseCookies(req);
  const token = cookies.u1819_sid;
  const session = token ? sessions.get(token) : null;
  if (session) session.mustChangePassword = false;
  writeJsonSafe(USERS_PATH, users);
  addAuditLog("USER", user.username, "Changed own password");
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
  const serverPermissions = req.user.isOwner ? {} : sanitizeServerPermissions(req.user.serverPermissions);

  const guilds = [];
  const memberDirectory = [];
  for (const g of client.guilds.cache.values()) {
    await g.members.fetch().catch(() => {});
    guilds.push({
      id: g.id,
      name: g.name,
      icon: g.iconURL({ size: 128 }),
      memberCount: g.memberCount,
      channels: g.channels.cache
        .filter((c) => c.isTextBased() && !c.isThread())
        .map((c) => ({ id: c.id, name: c.name })),
      forums: g.channels.cache
        .filter((c) => c.type === ChannelType.GuildForum)
        .map((c) => ({ id: c.id, name: c.name })),
      categories: g.channels.cache
        .filter((c) => c.type === ChannelType.GuildCategory)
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
      permissions: perms,
      serverPermissions
    },
    botOnline: Boolean(client.user),
    botTag: client.user ? client.user.tag : "Connecting...",
    config: botConfig,
    linkedCount: Object.keys(ctfdLinks).length,
    openTicketsCount: Object.keys(ticketStore.open || {}).length,
    ctfdLinks: perms.ctfd ? ctfdLinks : {},
    members: perms.ctfd || perms.manageUsers ? memberDirectory : [],
    guilds,
    auditLogs: perms.moderation ? auditLogs.slice(0, 100) : [],
    users: perms.manageUsers
      ? users.map((u) => ({
          username: u.username,
          isOwner: Boolean(u.isOwner),
          enabled: Boolean(u.enabled),
          permissions: u.isOwner ? fullPermissions(true) : sanitizePermissions(u.permissions),
          serverPermissions: u.isOwner ? {} : sanitizeServerPermissions(u.serverPermissions)
        }))
      : []
  });
});

app.get("/api/audit-logs", requireAuth, requirePerm("moderation"), (req, res) => {
  res.json({ ok: true, logs: auditLogs });
});

app.delete("/api/audit-logs", requireAuth, requirePerm("moderation"), (req, res) => {
  auditLogs = [];
  writeJsonSafe(AUDIT_PATH, auditLogs);
  res.json({ ok: true });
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

app.post("/api/config", requireAuth, async (req, res) => {
  const body = req.body || {};
  const guildId = String(body.guildId || "").trim();
  const perms = getEffectivePermissions(req.user, guildId);
  const next = structuredClone(botConfig);

  if (body.settingsPane && typeof body.settingsPane === "object") {
    const sp = body.settingsPane;
    for (const key of Object.keys(next.settingsPane)) {
      if (typeof sp[key] === "boolean") next.settingsPane[key] = sp[key];
    }
  }

  if (perms.presence) {
    if (typeof body.prefix === "string" && body.prefix.trim()) next.prefix = body.prefix.trim();
    if (["slash_hint", "dm_or_button", "button_only", "off"].includes(body.privatePrefixMode)) {
      next.privatePrefixMode = body.privatePrefixMode;
    }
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
    if (body.autoMod && typeof body.autoMod === "object") {
      const am = body.autoMod;
      next.autoMod = {
        enabled: Boolean(am.enabled),
        logChannelId: String(am.logChannelId || "").trim(),
        exemptRoleIds: Array.isArray(am.exemptRoleIds) ? am.exemptRoleIds.map(String).filter(Boolean) : [],
        blockedWords: Array.isArray(am.blockedWords)
          ? am.blockedWords.map((w) => String(w).trim().toLowerCase()).filter(Boolean)
          : [],
        blockInvites: Boolean(am.blockInvites),
        blockLinks: Boolean(am.blockLinks),
        allowedDomains: Array.isArray(am.allowedDomains)
          ? am.allowedDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
          : next.autoMod.allowedDomains,
        maxMentions: Math.max(0, Number(am.maxMentions || 0)),
        spamMaxMessages: Math.max(0, Number(am.spamMaxMessages || 0)),
        spamWindowSeconds: Math.max(2, Number(am.spamWindowSeconds || 7)),
        action: ["delete", "delete_warn", "delete_timeout"].includes(am.action) ? am.action : "delete_warn",
        timeoutMinutes: Math.max(1, Number(am.timeoutMinutes || 5))
      };
    }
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
      writeupChannelId: String(c.writeupChannelId || "").trim(),
      writeupApiUrl: String(c.writeupApiUrl || "").trim(),
      top1RoleId: String(c.top1RoleId || "").trim(),
      top10RoleId: String(c.top10RoleId || "").trim(),
      testbotReportChannelId: String(c.testbotReportChannelId || "").trim(),
      leaderboardRoleSyncEnabled: c.leaderboardRoleSyncEnabled !== false,
      leaderboardRoleSyncIntervalMinutes: Math.max(1, Number(c.leaderboardRoleSyncIntervalMinutes || 5)),
      requireUserTokenOnLink: Boolean(c.requireUserTokenOnLink)
    };
  }

  if ((perms.ctfd || perms.tools) && body.toolSync) {
    const ts = body.toolSync;
    next.toolSync = {
      enabled: Boolean(ts.enabled),
      forumChannelId: String(ts.forumChannelId || TOOL_REPO_CHANNEL_ID).trim(),
      ctfdPageRoute: String(ts.ctfdPageRoute || "tools").trim().replace(/^\/+/, ""),
      ctfdPageTitle: String(ts.ctfdPageTitle || "Tool Repository").trim(),
      addToolPageRoute: String(ts.addToolPageRoute || "add-tool").trim().replace(/^\/+/, ""),
      addToolPageTitle: String(ts.addToolPageTitle || "Submit Tool").trim(),
      noPostKeyword: String(ts.noPostKeyword || "#nopost").trim(),
      allowSiteSubmissions: typeof ts.allowSiteSubmissions === "boolean" ? ts.allowSiteSubmissions : true,
      requireCtfdLogin: typeof ts.requireCtfdLogin === "boolean" ? ts.requireCtfdLogin : true,
      siteSubmitRoleIds: Array.isArray(ts.siteSubmitRoleIds) ? ts.siteSubmitRoleIds.map(String).filter(Boolean) : [],
      discordPostRoleIds: Array.isArray(ts.discordPostRoleIds) ? ts.discordPostRoleIds.map(String).filter(Boolean) : [],
      discordButtonLabel: String(ts.discordButtonLabel || "Open Post in Discord").trim(),
      externalButtonLabel: String(ts.externalButtonLabel || "Link to Tool").trim(),
      publicBotUrl: String(ts.publicBotUrl || "").trim().replace(/\/+$/, "")
    };
  }

  if (perms.ctfd && body.customize) {
    const cz = body.customize;
    next.customize = {
      enabled: Boolean(cz.enabled),
      panelTitle: String(cz.panelTitle || next.customize.panelTitle).trim(),
      panelDescription: String(cz.panelDescription || next.customize.panelDescription).trim(),
      allowOptOutSync: Boolean(cz.allowOptOutSync),
      allowHidePoints: Boolean(cz.allowHidePoints),
      allowDiscordName: typeof cz.allowDiscordName === "boolean" ? cz.allowDiscordName : true,
      allowCustomName: typeof cz.allowCustomName === "boolean" ? cz.allowCustomName : true,
      allowResetNickname: Boolean(cz.allowResetNickname),
      optInLabel: String(cz.optInLabel || "Opt In to Name Changes").trim().slice(0, 80),
      optOutLabel: String(cz.optOutLabel || "Opt Out of Name Changes").trim().slice(0, 80),
      showPtsLabel: String(cz.showPtsLabel || "Show [pts] in Name").trim().slice(0, 80),
      hidePtsLabel: String(cz.hidePtsLabel || "Hide [pts] from Name").trim().slice(0, 80),
      resetLabel: String(cz.resetLabel || "Reset My Nickname").trim().slice(0, 80)
    };
  }

  if (perms.tickets && body.tickets) {
    const t = body.tickets;
    next.tickets = {
      enabled: Boolean(t.enabled),
      panelChannelId: String(t.panelChannelId || "").trim(),
      categoryId: String(t.categoryId || "").trim(),
      transcriptChannelId: String(t.transcriptChannelId || "").trim(),
      supportRoleIds: Array.isArray(t.supportRoleIds) ? t.supportRoleIds.map(String).filter(Boolean) : [],
      panelTitle: String(t.panelTitle || next.tickets.panelTitle).trim(),
      panelDescription: String(t.panelDescription || next.tickets.panelDescription),
      welcomeMessage: String(t.welcomeMessage || next.tickets.welcomeMessage),
      namingFormat: String(t.namingFormat || "ticket-{username}-{num}").trim(),
      maxOpenPerUser: Math.max(1, Number(t.maxOpenPerUser || 2)),
      autoDmTranscript: typeof t.autoDmTranscript === "boolean" ? t.autoDmTranscript : true,
      saveTranscriptToChannel: typeof t.saveTranscriptToChannel === "boolean" ? t.saveTranscriptToChannel : true,
      deleteDelaySeconds: Math.max(1, Number(t.deleteDelaySeconds || 5)),
      creatorPermissions: sanitizeTicketPerms(t.creatorPermissions, next.tickets.creatorPermissions),
      supportPermissions: sanitizeTicketPerms(t.supportPermissions, next.tickets.supportPermissions),
      topics: sanitizeTicketTopics(t.topics, next.tickets.topics)
    };
  }

  if (perms.rules) {
    if (Array.isArray(body.roleRules)) {
      next.roleRules = body.roleRules.map(sanitizeRoleRule);
    }
    if (Array.isArray(body.reactionPanels)) {
      next.reactionPanels = body.reactionPanels.map(sanitizeReactionPanel);
    }
  }

  botConfig = next;
  writeJsonSafe(CONFIG_PATH, botConfig);
  applyPresence();
  scheduleCtfdSync();
  await registerSlashCommands().catch(() => {});
  res.json({ ok: true, config: botConfig });
});

app.post("/api/deploy-reaction-panel", requireAuth, requirePerm("rules"), async (req, res) => {
  const panelId = String(req.body?.panelId || "").trim();
  const panel = (botConfig.reactionPanels || []).find((p) => p.id === panelId);
  if (!panel) return res.status(404).json({ error: "Reaction panel not found. Save settings first." });
  if (!panel.channelId) return res.status(400).json({ error: "Select a target channel for this reaction panel." });
  if (!panel.mappings || panel.mappings.length === 0) {
    return res.status(400).json({ error: "Add at least one Emoji -> Role mapping first." });
  }

  const channel = await client.channels.fetch(panel.channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    return res.status(404).json({ error: "Target channel not found." });
  }

  const lines = panel.mappings.map((m) => `${m.emoji} — <@&${m.roleId}>${m.label ? ` (${m.label})` : ""}`);
  const embed = new EmbedBuilder()
    .setTitle(panel.title || "Self-Assign Roles")
    .setDescription(`${panel.description || "React below to get your roles:"}\n\n${lines.join("\n")}`)
    .setColor("#c9a24b")
    .setFooter({ text: panel.mode === "add_only" ? "React to claim role" : "React to add • Unreact to remove" });

  try {
    const sent = await channel.send({ embeds: [embed] });
    for (const m of panel.mappings) {
      await sent.react(m.emoji).catch((err) => {
        console.warn(`[REACTION_PANEL] Failed reacting with ${m.emoji}:`, err.message);
      });
    }
    panel.messageId = sent.id;
    writeJsonSafe(CONFIG_PATH, botConfig);
    res.json({ ok: true, messageId: sent.id });
  } catch (err) {
    res.status(403).json({ error: `Discord rejected post (${err.message}). Check bot permissions.` });
  }
});

app.post("/api/deploy-tickets", requireAuth, requirePerm("tickets"), async (req, res) => {
  const t = botConfig.tickets;
  const targetId = String(req.body?.channelId || t.panelChannelId || "").trim();
  if (!targetId) {
    return res.status(400).json({ error: "Select a Ticket Panel Channel and save first." });
  }
  const channel = await client.channels.fetch(targetId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    return res.status(404).json({ error: "Ticket panel channel not found." });
  }

  const embed = new EmbedBuilder()
    .setTitle(t.panelTitle || "Unit 1819 // Support & Help Desk")
    .setDescription(t.panelDescription || "Open a private support ticket below.")
    .setColor("#c9a24b")
    .setFooter({ text: "Norwich University Flagsmiths • Support System" });

  const requestedIds = Array.isArray(req.body?.topicIds) ? req.body.topicIds.map(String) : null;
  const selectedTopics = requestedIds && requestedIds.length > 0
    ? (t.topics || []).filter((tp) => requestedIds.includes(tp.id))
    : (t.topics || []);

  if (selectedTopics.length === 0) {
    return res.status(400).json({ error: "Select at least one topic to include on this panel." });
  }

  const components = [];
  if (selectedTopics.length > 1) {
    const menu = new StringSelectMenuBuilder()
      .setCustomId("u1819_ticket_topic")
      .setPlaceholder("Select a support topic to open a ticket...")
      .addOptions(
        selectedTopics.slice(0, 25).map((tp) => ({
          label: tp.label,
          value: tp.id,
          ...(tp.description ? { description: tp.description } : {})
        }))
      );
    components.push(new ActionRowBuilder().addComponents(menu));
  } else {
    const single = selectedTopics[0];
    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`u1819_ticket_open_topic:${single.id}`)
          .setLabel(`Open ${single.label}`.slice(0, 80))
          .setStyle(ButtonStyle.Primary)
      )
    );
  }

  try {
    await channel.send({ embeds: [embed], components });
    res.json({ ok: true });
  } catch (err) {
    res.status(403).json({ error: `Discord rejected post (${err.message}). Check bot channel permissions.` });
  }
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

app.delete("/api/ctfd/links/:discordUserId", requireAuth, requirePerm("ctfd"), async (req, res) => {
  const discordUserId = String(req.params.discordUserId || "").trim();
  if (!ctfdLinks[discordUserId]) {
    return res.status(404).json({ error: "Link not found." });
  }
  delete ctfdLinks[discordUserId];
  writeJsonSafe(LINKS_PATH, ctfdLinks);
  for (const guild of client.guilds.cache.values()) {
    const member = await guild.members.fetch(discordUserId).catch(() => null);
    if (member) await evaluateRoleRules("ctfd_unlinked", guild, member);
  }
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

app.post("/api/ctfd/role-sync-now", requireAuth, requirePerm("ctfd"), async (req, res) => {
  const r = await runLeaderboardRoleSync();
  res.json(r);
});

app.post("/api/ctfd/sync-now", requireAuth, requirePerm("ctfd"), async (req, res) => {
  const result = await runCtfdSync();
  if (!result.ok) return res.status(400).json(result);
  res.json(result);
});

// --- Writeup Receiver (webhook from custom CTFd pages) ---
// Accepts POST from custom CTFd writeup pages and posts to Discord writeup channel.
// No auth required (CTFd page can't easily send bot auth), but validates required fields.
app.post("/api/writeups/receive", async (req, res) => {
  try {
    const body = req.body || {};
    const challengeName = String(body.challenge_name || body.challenge || "").trim();
    const challengeId = body.challenge_id || body.challengeId || null;
    const username = String(body.username || body.user_name || body.author || "Unknown").trim();
    const userId = body.user_id || body.userId || null;
    const content = String(body.content || body.writeup || body.text || body.body || "").trim();

    if (!content) {
      return res.status(400).json({ error: "Writeup content is required." });
    }
    if (!challengeName && !challengeId) {
      return res.status(400).json({ error: "Challenge name or ID is required." });
    }

    const channelId = botConfig.ctfd?.writeupChannelId;
    if (!channelId) {
      return res.status(400).json({ error: "No writeup channel configured on the bot." });
    }
    const channel = client.channels.cache.get(channelId) || await client.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      return res.status(404).json({ error: "Writeup channel not found." });
    }

    // Deduplication: use a hash of challenge + user + content prefix
    const dedupKey = `webhook_${challengeId || challengeName}_${userId || username}_${content.slice(0, 50)}`;
    if (lastWriteupFetch.has(dedupKey)) {
      return res.json({ ok: true, message: "Already posted." });
    }
    lastWriteupFetch.add(dedupKey);
    postedWriteups.push(dedupKey);
    writeJsonSafe(POSTED_WRITEUPS_PATH, postedWriteups);

    const title = challengeName ? `Writeup: ${challengeName}` : "Writeup";
    const embed = new EmbedBuilder()
      .setTitle(`📝 ${title}`)
      .setDescription(content.slice(0, 4096))
      .setColor("#c9a24b")
      .setAuthor({ name: username })
      .setFooter({ text: `Submitted via CTFd • Unit 1819` })
      .setTimestamp();

    await channel.send({ embeds: [embed] });
    console.log(`[WRITEUP] Received and posted writeup for "${challengeName}" by ${username}`);
    res.json({ ok: true, message: "Writeup posted to Discord." });
  } catch (err) {
    console.error("[WRITEUP] Receive error:", err.message);
    res.status(500).json({ error: err.message });
  }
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
    mustChangePassword: Boolean(req.body?.forcePasswordReset),
    permissions: sanitizePermissions(req.body?.permissions, false),
    serverPermissions: sanitizeServerPermissions(req.body?.serverPermissions)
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

  // Rename account
  if (typeof req.body?.newUsername === "string" && req.body.newUsername.trim()) {
    const newName = req.body.newUsername.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,24}$/.test(newName)) {
      return res.status(400).json({ error: "Username must be 3-24 chars (a-z, 0-9, ., _, -)." });
    }
    if (newName !== target.username && users.some((u) => u.username === newName)) {
      return res.status(409).json({ error: "Username already exists." });
    }
    // update sessions
    for (const [tok, sess] of sessions.entries()) {
      if (sess.username === target.username) sess.username = newName;
    }
    target.username = newName;
  }

  if (typeof req.body?.password === "string" && req.body.password.length > 0) {
    if (req.body.password.length < 6) {
      return res.status(400).json({ error: "New password must be at least 6 characters." });
    }
    target.passwordHash = hashPassword(req.body.password);
  }
  if (typeof req.body?.forcePasswordReset === "boolean") {
    target.mustChangePassword = req.body.forcePasswordReset;
  }
  if (req.body?.forcePasswordReset === true && !(typeof req.body?.password === "string" && req.body.password.length > 0)) {
    // force reset without setting password: keep current hash but flag
    target.mustChangePassword = true;
  }

  if (!target.isOwner) {
    if (typeof req.body?.enabled === "boolean") target.enabled = req.body.enabled;
    if (req.body?.permissions) {
      target.permissions = sanitizePermissions(req.body.permissions, false);
    }
    if (req.body?.serverPermissions && typeof req.body.serverPermissions === "object") {
      target.serverPermissions = sanitizeServerPermissions(req.body.serverPermissions);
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
  client.on(Events.Error, (err) => console.error("[DISCORD ERROR]", err));
  client.on(Events.ShardError, (err) => console.error("[SHARD ERROR]", err));
  process.on("unhandledRejection", (err) => console.error("[UNHANDLED]", err));
  client.login(process.env.DISCORD_TOKEN).catch((err) => {
    console.error("[LOGIN FAILED]", err && err.message ? err.message : err);
    process.exit(1);
  });
}