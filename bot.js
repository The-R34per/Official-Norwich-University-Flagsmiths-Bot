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
    top1RoleId: "",
    top10RoleId: "",
    requireUserTokenOnLink: false,
    alumniRoleId: "",
    alumniFieldName: "Academic Year",
    alumniFieldValue: "Alumni",
    removeAlumniRoleOnUnlink: true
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
    publicBotUrl: "",
    submitRateLimitMax: 30,
    submitRateLimitWindowMinutes: 5
  },
  autoReply: {
    enabled: false,
    rules: [], // [{ id, label, enabled, keywords, matchMode, replyText, mentionUser, cooldownSeconds }]
    disabledChannelIds: [],
    cooldownSeconds: 30,
    ignoreStaff: false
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

function sanitizeAutoReplyRule(raw = {}, index = 0, defaultCooldown = 30) {
  const seen = new Set();
  const keywords = (Array.isArray(raw.keywords) ? raw.keywords : [])
    .map((k) => String(k || "").trim().slice(0, 80))
    .filter(Boolean)
    .filter((k) => {
      const key = k.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 25);
  return {
    id: String(raw.id || "").trim().slice(0, 48) || `rule_${index + 1}`,
    enabled: raw.enabled !== false,
    label: String(raw.label || "").trim().slice(0, 60) || `Rule ${index + 1}`,
    keywords,
    matchMode: raw.matchMode === "all" ? "all" : "any",
    replyText: String(raw.replyText || "").slice(0, 1900),
    mentionUser: typeof raw.mentionUser === "boolean" ? raw.mentionUser : true,
    cooldownSeconds: Math.min(3600, Math.max(0, Number(raw.cooldownSeconds ?? defaultCooldown) || 0))
  };
}

function sanitizeAutoReply(raw = {}, fallback = DEFAULT_CONFIG.autoReply) {
  const base = fallback || DEFAULT_CONFIG.autoReply;
  const globalCooldown = Math.min(3600, Math.max(0, Number(raw.cooldownSeconds ?? base.cooldownSeconds) || 0));

  let rules = Array.isArray(raw.rules)
    ? raw.rules.slice(0, 25).map((r, i) => sanitizeAutoReplyRule(r, i, globalCooldown))
    : [];

  // Upgrade a config saved by the original single-reply version.
  if (!rules.length && Array.isArray(raw.keywords) && raw.keywords.length) {
    rules = [
      sanitizeAutoReplyRule(
        {
          label: "Auto-Help",
          keywords: raw.keywords,
          matchMode: raw.matchMode,
          replyText: raw.replyText,
          mentionUser: raw.mentionUser,
          cooldownSeconds: raw.cooldownSeconds
        },
        0,
        globalCooldown
      )
    ];
  }

  const usedIds = new Set();
  rules = rules.map((r, i) => {
    let id = r.id;
    while (usedIds.has(id)) id = `${r.id}_${i + 1}`;
    usedIds.add(id);
    return { ...r, id };
  });

  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : base.enabled,
    rules,
    disabledChannelIds: Array.isArray(raw.disabledChannelIds)
      ? [...new Set(raw.disabledChannelIds.map((c) => String(c || "").trim()).filter(Boolean))]
      : base.disabledChannelIds,
    cooldownSeconds: globalCooldown,
    ignoreStaff: typeof raw.ignoreStaff === "boolean" ? raw.ignoreStaff : base.ignoreStaff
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
    const adminPass = process.env.ADMIN_PASS || "1*ChangeMe";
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
    },
    toolSync: {
      ...DEFAULT_CONFIG.toolSync,
      ...(raw.toolSync || {}),
      siteSubmitRoleIds: Array.isArray(raw.toolSync?.siteSubmitRoleIds) ? raw.toolSync.siteSubmitRoleIds.map(String).filter(Boolean) : [],
      discordPostRoleIds: Array.isArray(raw.toolSync?.discordPostRoleIds) ? raw.toolSync.discordPostRoleIds.map(String).filter(Boolean) : []
    },
    autoReply: sanitizeAutoReply(raw.autoReply || {}, DEFAULT_CONFIG.autoReply),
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

const sessions = new Map();
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

function normalizeUsername(raw) {
  return String(raw || "").trim().toLowerCase();
}

function isValidUsername(username) {
  return /^[a-z0-9._-]{3,24}$/.test(username);
}

function hasOtherEnabledOwner(target) {
  return users.some((u) => u !== target && u.isOwner && u.enabled);
}

function updateSessionUsernames(oldName, newName) {
  for (const session of sessions.values()) {
    if (session.username === oldName) session.username = newName;
  }
}

function revokeUserSessions(username, keepToken = null) {
  for (const [token, session] of sessions) {
    if (session.username === username && token !== keepToken) sessions.delete(token);
  }
}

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
    category: String(category || "SYSTEM").slice(0, 40),
    actor: String(actor || "System").slice(0, 100),
    summary: String(summary || "").slice(0, 300),
    details: String(details || "").slice(0, 500)
  };
  auditLogs.unshift(entry);
  if (auditLogs.length > 1000) auditLogs.length = 1000;
  writeJsonSafe(AUDIT_PATH, auditLogs);
  return entry;
}

function describeGuild(guildId) {
  const id = String(guildId || "").trim();
  if (!id) return "";
  const guild = client.guilds.cache.get(id);
  return guild ? `${guild.name} (${id})` : id;
}

// Lists changed config keys only (never values, so secrets like the CTFd token
// are not copied into the audit log).
function collectChangedConfigPaths(oldValue, newValue, prefix = "", out = []) {
  if (out.length >= 40) return out;
  const isPlainObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  if (isPlainObject(oldValue) && isPlainObject(newValue)) {
    const keys = new Set([...Object.keys(oldValue), ...Object.keys(newValue)]);
    for (const key of keys) {
      collectChangedConfigPaths(oldValue[key], newValue[key], prefix ? `${prefix}.${key}` : key, out);
      if (out.length >= 40) break;
    }
    return out;
  }
  if (Array.isArray(oldValue) && Array.isArray(newValue)) {
    if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) out.push(prefix);
    return out;
  }
  if (oldValue !== newValue) out.push(prefix);
  return out;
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

function requireSession(req, res, next) {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  req.user = user;
  next();
}

function requireAuth(req, res, next) {
  requireSession(req, res, () => {
    if (req.user.mustChangePassword) {
      return res.status(403).json({
        error: "You must set a new password before continuing.",
        code: "PASSWORD_CHANGE_REQUIRED"
      });
    }
    next();
  });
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
  addAuditLog("VERIFY", member.user.tag, "Passed captcha verification");
  await sendModLog(guild, `[VERIFY] <@${userId}> passed captcha verification.`);

  if (errors.length > 0) {
    return { ok: false, reason: `Role error: ${errors[0]}. Ensure the bot's role is above the verified role.` };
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
const DEFAULT_ADD_TOOL_HTML = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n  <title>Submit Tool // Norwich University Flagsmiths</title>\n  <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n  <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n  <link href=\"https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap\" rel=\"stylesheet\">\n  <style>\n    :root {\n      --bg-void: #08080a;\n      --bg-panel: #101014;\n      --bg-elevated: #16161c;\n      --bg-input: #0b0b0e;\n      --gold: #c9a24b;\n      --gold-bright: #e4c16f;\n      --gold-glow: rgba(201, 162, 75, 0.14);\n      --crimson: #7f1d2d;\n      --crimson-soft: rgba(127, 29, 45, 0.24);\n      --text-main: #f3efe6;\n      --text-muted: #a69f91;\n      --text-dim: #6f6a60;\n      --border-subtle: rgba(201, 162, 75, 0.18);\n      --border-strong: rgba(201, 162, 75, 0.42);\n      --success: #38b778;\n      --danger: #e04f5f;\n      --radius-sm: 6px;\n      --radius-md: 12px;\n      --radius-lg: 18px;\n      --font-display: 'Cinzel', Georgia, serif;\n      --font-sans: 'Inter', system-ui, -apple-system, sans-serif;\n      --font-mono: 'JetBrains Mono', monospace;\n    }\n\n    * { box-sizing: border-box; margin: 0; padding: 0; }\n\n    body {\n      background-color: var(--bg-void);\n      color: var(--text-main);\n      font-family: var(--font-sans);\n      line-height: 1.6;\n      min-height: 100vh;\n      background-image:\n        radial-gradient(circle at 50% 0%, rgba(201, 162, 75, 0.08), transparent 55%),\n        radial-gradient(circle at 85% 20%, rgba(127, 29, 45, 0.08), transparent 45%),\n        linear-gradient(to right, rgba(201, 162, 75, 0.03) 1px, transparent 1px),\n        linear-gradient(to bottom, rgba(201, 162, 75, 0.03) 1px, transparent 1px);\n      background-size: 100% 100%, 100% 100%, 48px 48px, 48px 48px;\n    }\n\n    a { color: inherit; text-decoration: none; }\n    button, input, select, textarea { font-family: inherit; }\n\n    body .navbar,\n    body nav.navbar,\n    body .navbar.bg-dark,\n    body .navbar-dark {\n      --bs-dark-rgb: 8, 8, 10;\n      --bs-navbar-color: #a69f91;\n      --bs-navbar-hover-color: #e4c16f;\n      --bs-navbar-active-color: #e4c16f;\n      background-color: #08080a !important;\n      background-image: none !important;\n      border-bottom: 1px solid rgba(201, 162, 75, 0.24) !important;\n    }\n    body .navbar .nav-link, body .navbar .navbar-brand, body .navbar .dropdown-toggle { color: #a69f91 !important; }\n    body .navbar .nav-link:hover, body .navbar .nav-link.active { color: #e4c16f !important; }\n\n    .container { max-width: 760px; margin: 2.5rem auto; padding: 0 1.5rem 3rem; }\n\n    .eyebrow {\n      display: inline-flex; align-items: center; gap: 0.5rem;\n      font-family: var(--font-mono); font-size: 0.76rem; letter-spacing: 0.15em;\n      text-transform: uppercase; color: var(--gold); background: var(--gold-glow);\n      border: 1px solid var(--border-subtle); padding: 0.35rem 0.8rem;\n      border-radius: 999px; margin-bottom: 1rem;\n    }\n\n    .card {\n      background: var(--bg-panel); border: 1px solid var(--border-subtle);\n      border-radius: var(--radius-lg); padding: 1.8rem;\n    }\n\n    h1 {\n      font-family: var(--font-display); font-size: 1.85rem;\n      color: var(--text-main); margin-bottom: 0.45rem;\n    }\n    h1 span { color: var(--gold-bright); }\n    .muted { color: var(--text-muted); font-size: 0.92rem; margin-bottom: 1.35rem; }\n\n    .form-group { margin-bottom: 1.1rem; }\n    label {\n      display: block; font-family: var(--font-mono); font-size: 0.75rem;\n      text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); margin-bottom: 0.4rem;\n    }\n    input, select, textarea {\n      width: 100%; background: var(--bg-input); border: 1px solid var(--border-strong);\n      color: var(--text-main); padding: 0.7rem 0.85rem; border-radius: var(--radius-sm);\n      font-size: 0.92rem; outline: none;\n    }\n    input:focus, textarea:focus { border-color: var(--gold-bright); }\n    textarea { min-height: 120px; resize: vertical; }\n\n    .btn {\n      display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;\n      padding: 0.75rem 1.3rem; border-radius: var(--radius-sm); font-weight: 600;\n      font-size: 0.9rem; cursor: pointer; border: 1px solid transparent; transition: all 0.18s ease;\n    }\n    .btn-gold { background: linear-gradient(135deg, var(--gold-bright), var(--gold)); color: #0b0a07; }\n    .btn-gold:hover { filter: brightness(1.06); }\n    .btn-outline { background: var(--bg-panel); color: var(--text-main); border-color: var(--border-strong); }\n    .btn-outline:hover { border-color: var(--gold-bright); color: var(--gold-bright); }\n\n    .auth-box {\n      background: var(--bg-elevated); border: 1px solid var(--border-subtle);\n      border-radius: var(--radius-md); padding: 1.4rem; text-align: center;\n    }\n\n    .status-banner {\n      margin-top: 1rem; padding: 0.85rem 1rem; border-radius: var(--radius-sm);\n      font-family: var(--font-mono); font-size: 0.82rem; display: none;\n    }\n    .status-banner.ok { display: block; background: rgba(56, 183, 120, 0.12); border: 1px solid rgba(56, 183, 120, 0.45); color: var(--success); }\n    .status-banner.err { display: block; background: var(--crimson-soft); border: 1px solid rgba(168, 40, 62, 0.55); color: #f7c5ce; }\n    .hidden { display: none !important; }\n  </style>\n</head>\n<body>\n  <main class=\"container\">\n    <div class=\"card\">\n      <div class=\"eyebrow\">UNIT 1819 &bull; TOOL REPOSITORY</div>\n      <h1>Submit a <span>New Tool</span></h1>\n      <p class=\"muted\">\n        Add a utility, script, or framework to the Unit 1819 Tool Repository. Approved submissions sync to Discord <code>#tool-repository</code> and appear on <a href=\"/tools\" style=\"color:var(--gold-bright);text-decoration:underline;\">/tools</a>.\n      </p>\n\n      <div id=\"authRequiredBox\" class=\"auth-box hidden\">\n        <h2 style=\"font-family:var(--font-display);font-size:1.2rem;color:var(--gold-bright);margin-bottom:0.5rem;\">\n          CTFd Login Required\n        </h2>\n        <p class=\"muted\" style=\"margin-bottom:1rem;\">\n          You must be signed into your CTFd account (and have the required Discord role if enabled) to submit a tool.\n        </p>\n        <div style=\"display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;\">\n          <a href=\"/log-in?next=/add-tool\" class=\"btn btn-gold\">Login to CTFd &rarr;</a>\n          <a href=\"/tools\" class=\"btn btn-outline\">Back to Tools</a>\n        </div>\n      </div>\n\n      <form id=\"submitToolForm\" class=\"hidden\">\n        <div id=\"signedInBanner\" style=\"font-family:var(--font-mono);font-size:0.8rem;color:var(--text-muted);margin-bottom:1rem;\">\n          Signed in as: <strong id=\"ctfdUserLabel\" style=\"color:var(--gold-bright);\">...</strong>\n        </div>\n\n        <div class=\"form-group\">\n          <label for=\"toolName\">Tool Name *</label>\n          <input type=\"text\" id=\"toolName\" placeholder=\"e.g. Gobuster\" maxlength=\"100\" required />\n        </div>\n\n        <div class=\"form-group\">\n          <label for=\"toolCategory\">Category Tag *</label>\n          <input type=\"text\" id=\"toolCategory\" list=\"catOptions\" placeholder=\"e.g. OSINT, Web, Forensics...\" required />\n          <datalist id=\"catOptions\">\n            <option value=\"OSINT\"></option>\n            <option value=\"Web\"></option>\n            <option value=\"Forensics\"></option>\n            <option value=\"Reverse Engineering\"></option>\n            <option value=\"Binary / Pwn\"></option>\n            <option value=\"Network Log Analyst\"></option>\n            <option value=\"Crypto\"></option>\n          </datalist>\n        </div>\n\n        <div class=\"form-group\">\n          <label for=\"toolDesc\">Tool Description *</label>\n          <textarea id=\"toolDesc\" placeholder=\"Describe what the tool does and how operators use it.\" required></textarea>\n        </div>\n\n        <div class=\"form-group\">\n          <label for=\"toolLink\">Link to Tool *</label>\n          <input type=\"url\" id=\"toolLink\" placeholder=\"https://github.com/... or https://discord.com/channels/...\" required />\n        </div>\n\n        <div style=\"display:flex;gap:0.75rem;flex-wrap:wrap;\">\n          <button type=\"submit\" class=\"btn btn-gold\" style=\"flex:1;\">Submit Tool</button>\n          <a href=\"/tools\" class=\"btn btn-outline\">Back to /tools</a>\n        </div>\n\n        <div id=\"submitStatus\" class=\"status-banner\" role=\"status\"></div>\n      </form>\n    </div>\n  </main>\n\n  <!-- UNIT1819_ADD_TOOL_CONFIG_START -->\n  <script id=\"addToolConfig\" type=\"application/json\">\n{\n  \"botApiUrl\": \"\",\n  \"requireCtfdLogin\": true\n}\n  </script>\n  <!-- UNIT1819_ADD_TOOL_CONFIG_END -->\n\n  <script>\n    let CFG = { botApiUrl: \"\", requireCtfdLogin: true };\n    try {\n      CFG = { ...CFG, ...JSON.parse(document.getElementById(\"addToolConfig\").textContent.trim() || \"{}\") };\n    } catch {}\n\n    let currentUser = null;\n    const authBox = document.getElementById(\"authRequiredBox\");\n    const formEl = document.getElementById(\"submitToolForm\");\n    const statusEl = document.getElementById(\"submitStatus\");\n\n    async function checkAuth() {\n      try {\n        const res = await fetch(\"/api/v1/users/me\");\n        if (res.ok) {\n          const payload = await res.json();\n          if (payload?.data?.id) {\n            currentUser = payload.data;\n            document.getElementById(\"ctfdUserLabel\").textContent = `${currentUser.name} (ID #${currentUser.id})`;\n            authBox.classList.add(\"hidden\");\n            formEl.classList.remove(\"hidden\");\n            return;\n          }\n        }\n      } catch {}\n\n      if (CFG.requireCtfdLogin !== false) {\n        authBox.classList.remove(\"hidden\");\n        formEl.classList.add(\"hidden\");\n      } else {\n        document.getElementById(\"ctfdUserLabel\").textContent = \"Guest\";\n        authBox.classList.add(\"hidden\");\n        formEl.classList.remove(\"hidden\");\n      }\n    }\n\n    formEl.addEventListener(\"submit\", async (e) => {\n      e.preventDefault();\n      const title = document.getElementById(\"toolName\").value.trim();\n      const category = document.getElementById(\"toolCategory\").value.trim();\n      const description = document.getElementById(\"toolDesc\").value.trim();\n      const toolUrl = document.getElementById(\"toolLink\").value.trim();\n\n      const apiBase = String(CFG.botApiUrl || \"\").trim().replace(/\\/+$/, \"\");\n      if (!apiBase) {\n        statusEl.className = \"status-banner err\";\n        statusEl.textContent = \"Bot Public URL is not configured in the Bot Admin Panel (Tools Sync tab).\";\n        return;\n      }\n\n      statusEl.className = \"status-banner\";\n      statusEl.style.display = \"block\";\n      statusEl.textContent = \"Submitting tool...\";\n\n      try {\n        const res = await fetch(`${apiBase}/api/tools/submit`, {\n          method: \"POST\",\n          headers: { \"Content-Type\": \"application/json\" },\n          body: JSON.stringify({\n            title,\n            category,\n            description,\n            toolUrl,\n            ctfdUserId: currentUser?.id || null,\n            ctfdUsername: currentUser?.name || \"\"\n          })\n        });\n        const data = await res.json();\n        if (!res.ok) throw new Error(data.error || \"Submission failed\");\n\n        statusEl.className = \"status-banner ok\";\n        statusEl.textContent = \"Tool submitted! Synced to Discord #tool-repository and /tools.\";\n        formEl.reset();\n      } catch (err) {\n        statusEl.className = \"status-banner err\";\n        statusEl.textContent = err.message;\n      }\n    });\n\n    checkAuth();\n  </script>\n</body>\n</html>\n";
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

        // Keep the external link + submitter in the starter message so the
        // Discord -> site step does not replace the tool URL with the thread URL.
        const siteSubmittedBy = stripPointsFromName(String(st.submittedBy || ""));
        const siteLink = String(st.url || "").trim();
        const starterParts = [String(st.description || "Synced from CTFd Tool Repository.").trim()];
        if (siteLink) starterParts.push(`Tool Link: ${siteLink}`);
        if (siteSubmittedBy) starterParts.push(`Submitted by: ${siteSubmittedBy}`);
        const starterContent = starterParts.join("\n\n").slice(0, 2000);

        const created = await forum.threads
          .create({
            name: cleanTitle.slice(0, 100),
            message: { content: starterContent },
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
          requireCtfdLogin: tsCfg.requireCtfdLogin !== false,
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
      // NOTE: `pages` is local to ctfdFindPage(); fetch the list again here so the
      // add-tool page lookup does not throw a ReferenceError and abort the sync.
      const pagesPayload = await ctfdRequest("/api/v1/pages", "GET").catch(() => null);
      const allPages = Array.isArray(pagesPayload?.data) ? pagesPayload.data : [];
      const existingAdd =
        allPages.find(
          (p) =>
            String(p.route || "").toLowerCase() === addRoute ||
            String(p.title || "").toLowerCase() === addTitle.toLowerCase()
        ) || null;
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
        // Let guests load the page so it can show its themed "login required" card.
        // If auth_required is true, CTFd redirects to the default /login before the
        // page renders, bypassing the custom /log-in flow.
        auth_required: false,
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

  // Fetch the full user record (admin view) so custom fields like "Academic Year" are available.
  let fullUser = matchedUser;
  const fullPayload = await ctfdFetch(`/api/v1/users/${matchedUser.id}`).catch(() => null);
  if (fullPayload?.data) fullUser = fullPayload.data;

  return {
    ctfdId: matchedUser.id,
    ctfdName: matchedUser.name,
    ctfdTeamId: matchedUser.team_id || null,
    ctfdTeamName: teamName,
    ctfdFields: Array.isArray(fullUser.fields) ? fullUser.fields : [],
    ctfdAffiliation: fullUser.affiliation || ""
  };
}

function extractCtfdField(user, fieldName) {
  const target = String(fieldName || "").trim().toLowerCase();
  const fields = Array.isArray(user?.fields) ? user.fields : [];
  // exact match
  if (target) {
    for (const f of fields) {
      const name = String(f?.name || f?.field || f?.fieldName || f?.label || "").trim().toLowerCase();
      if (name === target) return f?.value;
    }
    // contains
    for (const f of fields) {
      const name = String(f?.name || f?.field || f?.fieldName || f?.label || "").trim().toLowerCase();
      if (name.includes(target)) return f?.value;
    }
  }
  // fallback: any field with academic/year/class in name
  for (const f of fields) {
    const name = String(f?.name || f?.field || f?.fieldName || f?.label || "").trim().toLowerCase();
    if (/academic|year|class/.test(name)) return f?.value;
  }
  // direct properties
  const directKeys = ["academic_year", "academicYear", "class_year", "classYear", "year", "academicYearField"];
  for (const k of directKeys) {
    if (user?.[k] != null && String(user[k]).trim() !== "") return user[k];
  }
  if (user?.affiliation) return user.affiliation;
  return "";
}

function isAlumniValue(value, configuredValue) {
  const v = String(value || "").trim().toLowerCase();
  const c = String(configuredValue || "Alumni").trim().toLowerCase();
  if (!v) return false;
  if (v === c) return true;
  if (c && v.includes(c)) return true;
  if (v.includes("alumn")) return true;
  return false;
}

async function refreshAlumniRole(discordUserId, guild) {
  const cfg = botConfig.ctfd || {};
  const alumniRoleId = String(cfg.alumniRoleId || "").trim();
  if (!alumniRoleId) return;
  const link = ctfdLinks[discordUserId];
  if (!link) return;
  const member = await guild.members.fetch(discordUserId).catch(() => null);
  if (!member) return;
  const role = guild.roles.cache.get(alumniRoleId);
  if (!role) return;
  const botMember = guild.members.me;
  if (!botMember || botMember.roles.highest.comparePositionTo(role) <= 0) return;

  let academicYear = link.academicYear || "";
  const payload = await ctfdFetch(`/api/v1/users/${link.ctfdId}`).catch(() => null);
  if (payload?.data) {
    academicYear = extractCtfdField(payload.data, cfg.alumniFieldName || "Academic Year");
  }
  const isAlumni = isAlumniValue(academicYear, cfg.alumniFieldValue || "Alumni");

  if (isAlumni) {
    if (!member.roles.cache.has(alumniRoleId)) await member.roles.add(alumniRoleId).catch(() => {});
  } else if (cfg.removeAlumniRoleOnUnlink !== false) {
    if (member.roles.cache.has(alumniRoleId)) await member.roles.remove(alumniRoleId).catch(() => {});
  }

  ctfdLinks[discordUserId] = { ...ctfdLinks[discordUserId], academicYear, isAlumni };
  writeJsonSafe(LINKS_PATH, ctfdLinks);
}

async function linkDiscordUserToCtfd(discordUserId, ctfdUsername, discordTagHint = "") {
  const resolved = await resolveCtfdUserByName(ctfdUsername);

  let discordTag = discordTagHint;
  if (!discordTag) {
    const fetchedUser = await client.users.fetch(discordUserId).catch(() => null);
    discordTag = fetchedUser ? fetchedUser.tag : discordUserId;
  }

  const cfg = botConfig.ctfd || {};
  const alumniRoleId = String(cfg.alumniRoleId || "").trim();
  const academicYear = alumniRoleId
    ? extractCtfdField({ fields: resolved.ctfdFields, affiliation: resolved.ctfdAffiliation }, cfg.alumniFieldName || "Academic Year")
    : "";
  const isAlumni = alumniRoleId ? isAlumniValue(academicYear, cfg.alumniFieldValue || "Alumni") : false;

  ctfdLinks[discordUserId] = {
    ...resolved,
    discordTag,
    academicYear,
    isAlumni,
    linkedAt: new Date().toISOString()
  };
  writeJsonSafe(LINKS_PATH, ctfdLinks);

  for (const guild of client.guilds.cache.values()) {
    const member = await guild.members.fetch(discordUserId).catch(() => null);
    if (!member) continue;
    if (alumniRoleId) {
      const role = guild.roles.cache.get(alumniRoleId);
      const botMember = guild.members.me;
      if (role && botMember && botMember.roles.highest.comparePositionTo(role) > 0) {
        if (isAlumni) {
          await member.roles.add(alumniRoleId).catch(() => {});
        } else if (cfg.removeAlumniRoleOnUnlink !== false) {
          await member.roles.remove(alumniRoleId).catch(() => {});
        }
      }
    }
    await evaluateRoleRules("ctfd_linked", guild, member);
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

        await evaluateRoleRules("ctfd_linked", guild, member, { points });
        await evaluateRoleRules("ctfd_points_gte", guild, member, { points });
        await evaluateRoleRules("ctfd_max_points", guild, member, {
          points,
          maxPoints,
          isMaxPoints: maxPoints > 0 && points >= maxPoints
        });
      }
    }

    await syncToolRepositoryToCtfd().catch(() => {});

    // Refresh alumni roles for linked users based on CTFd "Academic Year" field.
    const acfg = botConfig.ctfd || {};
    if (acfg.alumniRoleId) {
      for (const discordId of Object.keys(ctfdLinks)) {
        for (const guild of client.guilds.cache.values()) {
          await refreshAlumniRole(discordId, guild).catch(() => {});
        }
      }
    }

    return { ok: true, topCount: top10.length, maxPoints, updatedNicknames, skippedOwners };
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

const BUILT_IN_SLASH_NAMES = ["ping", "top10", "customize", "ticket", "linkuser", "unlinkuser", "purge", "testbot", "massrole"];

async function registerSlashCommands() {
  if (!client.user || !process.env.DISCORD_TOKEN) return;

  const builtInNames = new Set(BUILT_IN_SLASH_NAMES);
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
      .setName("testbot")
      .setDescription("Run a bot health check (console admin login required)")
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    new SlashCommandBuilder()
      .setName("massrole")
      .setDescription("Add/remove a role from many members at once (Mod only)")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
      .addStringOption((opt) =>
        opt.setName("action").setDescription("Add or remove the role").setRequired(true)
          .addChoices({ name: "Add", value: "add" }, { name: "Remove", value: "remove" })
      )
      .addRoleOption((opt) => opt.setName("role").setDescription("Role to add/remove").setRequired(true))
      .addStringOption((opt) =>
        opt.setName("scope").setDescription("Who to affect").setRequired(true)
          .addChoices({ name: "Everyone in server", value: "everyone" }, { name: "Members with a role", value: "hasrole" })
      )
      .addRoleOption((opt) => opt.setName("filter_role").setDescription("Only affect members who have this role (scope: hasrole)").setRequired(false))
      .addBooleanOption((opt) => opt.setName("include_bots").setDescription("Include bot accounts (default: false)").setRequired(false))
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

function openTestBotAuthModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("u1819_testbot_auth")
    .setTitle("Bot Health Check Login");

  const usernameInput = new TextInputBuilder()
    .setCustomId("testbot_username")
    .setLabel("Console admin username")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(24);

  const passwordInput = new TextInputBuilder()
    .setCustomId("testbot_password")
    .setLabel("Console admin password")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(200);

  modal.addComponents(
    new ActionRowBuilder().addComponents(usernameInput),
    new ActionRowBuilder().addComponents(passwordInput)
  );
  return interaction.showModal(modal);
}

function formatUptime(ms) {
  const totalSeconds = Math.floor(Number(ms || 0) / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);
  return parts.join(" ");
}

function formatCheckList(items, max = 10) {
  if (!items.length) return "None";
  const shown = items.slice(0, max).map((item) => `• ${item}`).join("\n");
  const suffix = items.length > max ? `\n…and ${items.length - max} more` : "";
  return (shown + suffix).slice(0, 1020);
}

function buildHealthReportEmbed(report, consoleUsername, discordUser) {
  const { errors, warnings, passed } = report;
  const color = errors.length ? "#e04f5f" : warnings.length ? "#c9a24b" : "#38b778";
  const status = errors.length ? "❌ Issues found" : warnings.length ? "⚠️ Mostly healthy" : "✅ All checks passed";

  const embed = new EmbedBuilder()
    .setTitle("UNIT 1819 // Bot Health Check")
    .setDescription(
      `${status}\nChecked by <@${discordUser.id}> (console: **${consoleUsername}**)\n` +
      `✅ Passed: **${passed.length}** • ⚠️ Warnings: **${warnings.length}** • ❌ Errors: **${errors.length}**`
    )
    .setColor(color)
    .setFooter({ text: "Unit 1819 Diagnostics" })
    .setTimestamp(report.checkedAt || new Date());

  if (errors.length) {
    embed.addFields({ name: `Errors (${errors.length})`, value: formatCheckList(errors), inline: false });
  }
  if (warnings.length) {
    embed.addFields({ name: `Warnings (${warnings.length})`, value: formatCheckList(warnings), inline: false });
  }
  embed.addFields({ name: `Passed checks (${passed.length})`, value: formatCheckList(passed, 8), inline: false });
  return embed;
}

async function handleTestBotAuth(interaction) {
  if (!interaction.guild || !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({ content: "Only server administrators can use /testbot.", ephemeral: true });
  }

  const username = normalizeUsername(interaction.fields.getTextInputValue("testbot_username"));
  const password = String(interaction.fields.getTextInputValue("testbot_password") || "");
  const account = users.find((u) => u.username === username);
  const isConsoleAdmin = Boolean(account && account.enabled);

  if (!isConsoleAdmin || !verifyPassword(password, account.passwordHash)) {
    addAuditLog(
      "AUTH",
      username || "unknown",
      "Failed /testbot authentication",
      `Discord: ${interaction.user.tag} | Server: ${interaction.guild.name}`
    );
    return interaction.reply({
      content: "Invalid console admin credentials. The health check was not run.",
      ephemeral: true
    });
  }

  await interaction.deferReply({ ephemeral: true });
  try {
    const report = await runBotHealthCheck(interaction.guild);
    addAuditLog(
      "DIAGNOSTIC",
      account.username,
      "Ran /testbot health check",
      `Discord: ${interaction.user.tag} | Server: ${interaction.guild.name} | ${report.errors.length} error(s), ${report.warnings.length} warning(s)`
    );
    return interaction.editReply({ embeds: [buildHealthReportEmbed(report, account.username, interaction.user)] });
  } catch (e) {
    console.error("[TESTBOT] Health check failed:", e);
    addAuditLog(
      "DIAGNOSTIC",
      account.username,
      "Ran /testbot health check",
      `Failed: ${e.message} | Discord: ${interaction.user.tag} | Server: ${interaction.guild.name}`
    );
    return interaction.editReply(`Health check failed unexpectedly: ${e.message}`);
  }
}

async function runBotHealthCheck(guild) {
  const errors = [];
  const warnings = [];
  const passed = [];
  const err = (msg) => errors.push(String(msg));
  const warn = (msg) => warnings.push(String(msg));
  const pass = (msg) => passed.push(String(msg));

  const cfg = botConfig || {};
  const v = cfg.verification || {};
  const ctfd = cfg.ctfd || {};
  const ts = cfg.toolSync || {};
  const tk = cfg.tickets || {};
  const am = cfg.autoMod || {};

  if (!client.user) err("Discord client is not logged in.");
  else pass(`Discord connected as ${client.user.tag}`);

  const ping = Math.round(client.ws.ping);
  if (ping > 500) warn(`Discord gateway latency is high (${ping}ms).`);
  else pass(`Discord gateway latency is ${ping}ms.`);

  pass(`Bot uptime: ${formatUptime(client.uptime || 0)}.`);
  pass(`Connected servers: ${client.guilds.cache.size}.`);

  if (!process.env.DISCORD_TOKEN) err("DISCORD_TOKEN is not set in .env.");
  else pass("DISCORD_TOKEN is set.");

  if (!guild) {
    err("Health check must be run inside a server.");
    return { errors, warnings, passed, checkedAt: new Date() };
  }

  const me = guild.members.me || (await guild.members.fetchMe().catch(() => null));
  if (!me) {
    err(`The bot is not a member of ${guild.name}.`);
    return { errors, warnings, passed, checkedAt: new Date() };
  }
  pass(`Checking server: ${guild.name} (${guild.memberCount} members).`);

  if (me.permissions.has(PermissionFlagsBits.Administrator)) {
    pass("Bot has the Administrator permission.");
  } else {
    const needed = [
      ["ViewChannel", "view channels"],
      ["SendMessages", "send messages"],
      ["EmbedLinks", "embed links"],
      ["ReadMessageHistory", "read message history"],
      ["ManageRoles", "manage roles"],
      ["ManageChannels", "manage channels"],
      ["ManageMessages", "manage messages"],
      ["ManageNicknames", "manage nicknames"],
      ["ModerateMembers", "timeout members"]
    ];
    for (const [flag, label] of needed) {
      if (!me.permissions.has(PermissionFlagsBits[flag])) warn(`Bot is missing the "${label}" permission.`);
    }
  }

  const channelById = (id) => (id ? guild.channels.cache.get(String(id)) || null : null);
  const roleById = (id) => (id ? guild.roles.cache.get(String(id)) || null : null);

  const checkChannel = (id, label, opts = {}) => {
    const { required = false, kind = "text" } = opts;
    if (!id) {
      if (required) err(`${label} is not configured.`);
      return null;
    }
    const ch = channelById(id);
    if (!ch) {
      (required ? err : warn)(`${label} channel is missing (ID ${id}).`);
      return null;
    }
    if (kind === "text" && !ch.isTextBased()) warn(`${label} channel #${ch.name} is not a text channel.`);
    if (kind === "forum" && ch.type !== ChannelType.GuildForum) warn(`${label} channel #${ch.name} is not a forum channel.`);
    if (kind === "category" && ch.type !== ChannelType.GuildCategory) warn(`${label} #${ch.name} is not a category.`);
    if (kind !== "category") {
      const perms = me ? ch.permissionsFor(me) : null;
      if (perms && (!perms.has(PermissionFlagsBits.ViewChannel) || !perms.has(PermissionFlagsBits.SendMessages))) {
        warn(`Bot cannot view/send in ${label} channel #${ch.name}.`);
      }
    }
    return ch;
  };

  const checkRole = (id, label, opts = {}) => {
    const { required = false } = opts;
    if (!id) {
      if (required) err(`${label} role is not configured.`);
      return null;
    }
    const role = roleById(id);
    if (!role) {
      (required ? err : warn)(`${label} role is missing (ID ${id}).`);
      return null;
    }
    if (role.managed) warn(`${label} role "@${role.name}" is managed by an integration and cannot be assigned.`);
    if (role.position >= me.roles.highest.position) warn(`${label} role "@${role.name}" is not below the bot's highest role.`);
    return role;
  };

  // Presence / prefix
  const validPriv = ["slash_hint", "dm_or_button", "button_only", "off"];
  if (!String(cfg.prefix || "").trim()) warn("Command prefix is empty.");
  if (!validPriv.includes(cfg.privatePrefixMode)) warn("Prefix command privacy mode is invalid.");
  if (!["online", "idle", "dnd", "invisible"].includes(cfg.onlineStatus)) warn("Online status is invalid.");
  if (!["Playing", "Watching", "Listening", "Competing"].includes(cfg.statusType)) warn("Activity type is invalid.");
  pass("Presence and prefix settings checked.");

  // Welcome / leave / auto-role
  checkChannel(cfg.welcomeChannelId, "Welcome");
  checkRole(cfg.autoRoleId, "Auto-role");
  checkChannel(cfg.leaveChannelId, "Leave");
  pass("Welcome, leave, and auto-role settings checked.");

  // Verification
  if (v.enabled) {
    checkChannel(v.channelId, "Verification", { required: true });
    checkRole(v.verifiedRoleId, "Verified", { required: true });
    if (v.secondaryRoleId) checkRole(v.secondaryRoleId, "Secondary verified");
    if (v.removeRoleId) checkRole(v.removeRoleId, "Remove-on-verify");
    if (!["code", "math"].includes(v.captchaType)) warn("Verification captcha type is invalid.");
    if (!String(v.panelTitle || "").trim()) warn("Verification panel title is empty.");
    if (!String(v.panelDescription || "").trim()) warn("Verification panel description is empty.");
    pass("Verification configuration checked.");
  } else {
    pass("Verification is disabled.");
  }

  // CTFd
  if (ctfd.enabled) {
    if (!String(ctfd.baseUrl || "").trim()) err("CTFd is enabled but its Base URL is missing.");
    else if (!/^https?:\/\//i.test(String(ctfd.baseUrl))) err("CTFd Base URL is not a valid http(s) URL.");
    if (!String(ctfd.apiToken || "").trim()) err("CTFd is enabled but its API token is missing.");
    if (!["users", "teams"].includes(ctfd.mode)) warn("CTFd scoreboard mode is invalid.");
    if (Number(ctfd.syncIntervalMinutes) < 1) warn("CTFd sync interval must be at least 1 minute.");
    if (ctfd.syncNicknames) {
      if (!String(ctfd.nicknameFormat || "").includes("{name}")) warn("CTFd nickname format is missing {name}.");
      if (!String(ctfd.nicknameFormat || "").includes("{points}")) warn("CTFd nickname format is missing {points}.");
    }
    if (ctfd.top10ChannelId) checkChannel(ctfd.top10ChannelId, "CTFd Top 10");
    if (ctfd.top1RoleId) checkRole(ctfd.top1RoleId, "CTFd Top 1");
    if (ctfd.top10RoleId) checkRole(ctfd.top10RoleId, "CTFd Top 10");

    if (ctfd.baseUrl && ctfd.apiToken) {
      try {
        await Promise.race([
          ctfdFetch("/api/v1/scoreboard"),
          new Promise((_, reject) => setTimeout(() => reject(new Error("timed out after 8s")), 8000))
        ]);
        pass("CTFd API responded successfully.");
      } catch (e) {
        warn(`CTFd API check failed: ${e.message}`);
      }
    }
  } else {
    pass("CTFd integration is disabled.");
  }

  // Tool sync
  if (ts.enabled !== false) {
    if (!ts.forumChannelId) warn("Tool sync is enabled but no forum channel is configured.");
    checkChannel(ts.forumChannelId, "Tool repository forum", { kind: "forum" });
    if (!String(ts.ctfdPageRoute || "").trim()) warn("Tools page route is empty.");
    if (!String(ts.ctfdPageTitle || "").trim()) warn("Tools page title is empty.");
    if (ts.allowSiteSubmissions !== false && !String(ts.publicBotUrl || "").trim()) {
      warn("Site tool submissions are enabled but the Public Bot API URL is empty.");
    }
    for (const id of ts.siteSubmitRoleIds || []) checkRole(id, "Tool submit");
    for (const id of ts.discordPostRoleIds || []) checkRole(id, "Tool Discord post");
    if (!ctfd.enabled) warn("Tool sync is enabled but CTFd integration is disabled.");
    pass("Tool sync configuration checked.");
  } else {
    pass("Tool sync is disabled.");
  }

  // Tickets
  if (tk.enabled) {
    checkChannel(tk.panelChannelId, "Ticket panel", { required: true });
    if (!tk.categoryId) err("Ticket category is not configured.");
    else checkChannel(tk.categoryId, "Ticket category", { kind: "category" });
    if (tk.transcriptChannelId) checkChannel(tk.transcriptChannelId, "Ticket transcript");
    for (const id of tk.supportRoleIds || []) checkRole(id, "Ticket support");
    if (!(tk.supportRoleIds || []).length) warn("Tickets are enabled but no support roles are configured.");

    if (!Array.isArray(tk.topics) || tk.topics.length === 0) {
      err("Tickets are enabled but no topics are configured.");
    } else {
      const topicIds = new Set();
      for (const [i, tp] of tk.topics.entries()) {
        const label = String(tp.label || `Topic ${i + 1}`);
        if (!tp.id) warn(`Ticket topic "${label}" has no ID.`);
        else if (topicIds.has(tp.id)) warn(`Duplicate ticket topic ID "${tp.id}".`);
        else topicIds.add(tp.id);
        if (!String(tp.label || "").trim()) warn(`Ticket topic ${i + 1} has no label.`);
        if (tp.defaultRoleId) checkRole(tp.defaultRoleId, `Ticket topic "${label}" default`);
        for (const so of tp.subOptions || []) {
          if (!so.id || !so.label) warn(`Ticket topic "${label}" has an incomplete sub-option.`);
          if (so.pingRoleId) checkRole(so.pingRoleId, `Ticket sub-option "${so.label || so.id}" ping`);
        }
      }
    }

    if (!/\{(username|num|id|module|topic)\}/.test(String(tk.namingFormat || ""))) {
      warn("Ticket naming format has no placeholders.");
    }
    if (Number(tk.maxOpenPerUser) < 1 || Number(tk.maxOpenPerUser) > 10) warn("Ticket max open per user should be 1-10.");
    if (Number(tk.deleteDelaySeconds) < 1 || Number(tk.deleteDelaySeconds) > 60) warn("Ticket delete delay should be 1-60 seconds.");
    if (!String(tk.panelTitle || "").trim()) warn("Ticket panel title is empty.");
    if (!String(tk.panelDescription || "").trim()) warn("Ticket panel description is empty.");
    pass("Ticket configuration checked.");
  } else {
    pass("Ticket system is disabled.");
  }

  // Auto-mod
  if (am.enabled) {
    checkChannel(am.logChannelId || cfg.modLogChannelId, "Mod/Audit log", { required: true });
    if (!["delete", "delete_warn", "delete_timeout"].includes(am.action)) warn("Auto-mod action is invalid.");
    if (Number(am.timeoutMinutes) < 1) warn("Auto-mod timeout must be at least 1 minute.");
    if (Number(am.maxMentions) < 0) warn("Auto-mod max mentions is invalid.");
    if (Number(am.spamMaxMessages) < 0 || Number(am.spamWindowSeconds) < 2) warn("Auto-mod spam thresholds are invalid.");
    if (!Array.isArray(am.blockedWords)) warn("Auto-mod blocked words list is invalid.");
    pass("Auto-mod configuration checked.");
  } else {
    pass("Auto-mod is disabled.");
  }

  // Custom commands
  const builtIn = new Set(BUILT_IN_SLASH_NAMES);
  const seenTriggers = new Set();
  for (const [i, cmd] of (cfg.customCommands || []).entries()) {
    const trigger = String(cmd.trigger || "").trim();
    const label = trigger || `Command ${i + 1}`;
    if (!trigger) warn(`Custom command ${i + 1} has no trigger.`);
    else if (builtIn.has(trigger.toLowerCase())) warn(`Custom command "/${trigger}" conflicts with a built-in command.`);
    else if (seenTriggers.has(trigger.toLowerCase())) warn(`Duplicate custom command "/${trigger}".`);
    if (trigger) seenTriggers.add(trigger.toLowerCase());
    if (!String(cmd.reply || "").trim()) warn(`Custom command "/${label}" has no reply text.`);
    if (cmd.requiredRoleId) checkRole(cmd.requiredRoleId, `Custom command "/${label}" required`);
    for (const btn of cmd.buttons || []) {
      if (btn.actionType === "url" && !/^https?:\/\//i.test(String(btn.url || ""))) {
        warn(`Button "${btn.label}" on /${label} has an invalid URL.`);
      }
      if (btn.actionType === "role" && !btn.roleId) warn(`Button "${btn.label}" on /${label} has no role selected.`);
      if (btn.actionType === "role" && btn.roleId) checkRole(btn.roleId, `Button "${btn.label}" role`);
    }
    for (const opt of cmd.selectMenu?.options || []) {
      if (opt.actionType === "role" && !opt.roleId) warn(`Dropdown option "${opt.label}" on /${label} has no role selected.`);
      if (opt.actionType === "role" && opt.roleId) checkRole(opt.roleId, `Dropdown option "${opt.label}" role`);
    }
  }
  pass(`Custom commands checked (${(cfg.customCommands || []).length}).`);

  // Role rules
  for (const [i, rule] of (cfg.roleRules || []).entries()) {
    const label = String(rule.name || `Rule ${i + 1}`);
    if (rule.enabled === false) continue;
    if (!Array.isArray(rule.actions) || rule.actions.length === 0) warn(`Role rule "${label}" has no actions.`);
    for (const action of rule.actions || []) {
      if (!["add", "remove"].includes(action.action)) warn(`Role rule "${label}" has an invalid action.`);
      if (!action.roleId) warn(`Role rule "${label}" has an action without a role.`);
      else checkRole(action.roleId, `Role rule "${label}"`);
    }
    if (!["ctfd_linked", "ctfd_unlinked", "ctfd_max_points", "ctfd_points_gte", "verified", "member_join"].includes(rule.trigger)) {
      warn(`Role rule "${label}" has an invalid trigger.`);
    }
  }
  pass(`Role rules checked (${(cfg.roleRules || []).length}).`);

  // Reaction panels
  for (const [i, panel] of (cfg.reactionPanels || []).entries()) {
    const label = String(panel.title || `Panel ${i + 1}`);
    if (panel.channelId) checkChannel(panel.channelId, `Reaction panel "${label}"`);
    if (!Array.isArray(panel.mappings) || panel.mappings.length === 0) warn(`Reaction panel "${label}" has no mappings.`);
    for (const mapping of panel.mappings || []) {
      if (!mapping.emoji) warn(`Reaction panel "${label}" has a mapping without an emoji.`);
      if (!mapping.roleId) warn(`Reaction panel "${label}" has a mapping without a role.`);
      else checkRole(mapping.roleId, `Reaction panel "${label}" role`);
    }
    if (!panel.messageId) warn(`Reaction panel "${label}" has not been deployed yet.`);
  }
  pass(`Reaction panels checked (${(cfg.reactionPanels || []).length}).`);

  // Console accounts
  const enabledOwners = users.filter((u) => u.isOwner && u.enabled);
  if (enabledOwners.length === 0) err("No enabled console owner account exists.");
  const usernames = new Set();
  for (const u of users) {
    if (!u.username) err("A console user has no username.");
    else if (usernames.has(u.username)) warn(`Duplicate console username "${u.username}".`);
    if (u.username) usernames.add(u.username);
    if (!u.passwordHash) warn(`Console user "${u.username || "(unknown)"}" has no password hash.`);
    if (!u.isOwner && u.permissions && typeof u.permissions === "object") {
      for (const key of Object.keys(u.permissions)) {
        if (!ALL_PERMISSIONS.includes(key)) warn(`Console user "${u.username}" has an unknown permission "${key}".`);
      }
    }
  }
  pass(`Console accounts checked (${users.length}).`);

  // JSON files
  const files = [
    ["config.json", CONFIG_PATH],
    ["users.json", USERS_PATH],
    ["links.json", LINKS_PATH],
    ["userPrefs.json", PREFS_PATH],
    ["tickets.json", TICKETS_PATH],
    ["auditLogs.json", AUDIT_PATH]
  ];
  for (const [name, file] of files) {
    if (!fs.existsSync(file)) {
      warn(`${name} is missing; the bot will recreate it with defaults.`);
      continue;
    }
    try {
      JSON.parse(fs.readFileSync(file, "utf8"));
      pass(`${name} is valid JSON.`);
    } catch (e) {
      err(`${name} is not valid JSON: ${e.message}`);
    }
  }

  // CTFd links
  const linkEntries = Object.entries(ctfdLinks || {});
  let badLinks = 0;
  for (const [discordId, link] of linkEntries) {
    if (!link || !link.ctfdName) {
      warn(`CTFd link for Discord user ${discordId} is missing a CTFd username.`);
      badLinks++;
    }
  }
  pass(`CTFd links checked (${linkEntries.length}${badLinks ? `, ${badLinks} incomplete` : ""}).`);

  // Registered slash commands
  try {
    const registered = await guild.commands.fetch();
    const names = new Set(registered.map((c) => c.name));
    for (const name of BUILT_IN_SLASH_NAMES) {
      if (!names.has(name)) warn(`Slash command /${name} is not registered in this server.`);
    }
    const missingCustom = (cfg.customCommands || [])
      .map((c) => String(c.trigger || "").toLowerCase().replace(/[^a-z0-9_-]/g, ""))
      .filter((name) => name && !names.has(name));
    if (missingCustom.length) {
      warn(`Custom slash command(s) not registered: ${missingCustom.map((n) => `/${n}`).join(", ")}.`);
    }
    pass(`Registered slash commands checked (${registered.size}).`);
  } catch (e) {
    warn(`Could not verify registered slash commands: ${e.message}`);
  }

  return { errors, warnings, passed, checkedAt: new Date() };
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

// --- Auto-Reply / Auto-Help ---
const autoReplyCooldowns = new Map();
const autoReplyNoticedMutes = new Set();
let autoReplyWarnedEmpty = false;

async function handleAutoReply(message) {
  const cfg = botConfig.autoReply;
  if (!cfg || !cfg.enabled) return false;
  if (!message.guild || !message.member) return false;

  const content = String(message.content || "").trim();
  if (!content) return false;

  // Don't hijack bot commands.
  const prefix = botConfig.prefix || "!1819";
  if (prefix && content.startsWith(prefix)) return false;

  const muted = cfg.disabledChannelIds || [];
  if (muted.includes(message.channelId) || muted.includes(message.channel?.parentId)) {
    if (!autoReplyNoticedMutes.has(message.channelId)) {
      autoReplyNoticedMutes.add(message.channelId);
      console.log(
        `[AUTOREPLY] #${message.channel?.name || message.channelId} is muted in the dashboard, so messages there are ignored.`
      );
    }
    return false;
  }

  if (cfg.ignoreStaff) {
    const p = message.member.permissions;
    if (p.has(PermissionFlagsBits.ManageMessages) || p.has(PermissionFlagsBits.Administrator)) return false;
  }

  const rules = (cfg.rules || []).filter((r) => r && r.enabled !== false);
  if (!rules.length) {
    if (!autoReplyWarnedEmpty) {
      autoReplyWarnedEmpty = true;
      console.log("[AUTOREPLY] Enabled, but no enabled reply rules are configured.");
    }
    return false;
  }

  const lower = content.toLowerCase();
  const now = Date.now();

  for (const rule of rules) {
    const keywords = (rule.keywords || []).filter(Boolean);
    const template = String(rule.replyText || "").trim();
    if (!keywords.length || !template) continue;

    const matched = keywords.filter((k) => lower.includes(String(k).toLowerCase()));
    if (!matched.length) continue;
    if (rule.matchMode === "all" && matched.length < keywords.length) continue;

    const cooldownMs =
      Math.max(0, Number(rule.cooldownSeconds ?? cfg.cooldownSeconds) || 0) * 1000;
    const cdKey = `${message.guild.id}:${message.channelId}:${message.author.id}:${rule.id}`;
    if (cooldownMs > 0) {
      const last = autoReplyCooldowns.get(cdKey) || 0;
      if (now - last < cooldownMs) return false;
    }

    const text = applyMessageVars(template, {
      user: message.author,
      guild: message.guild,
      extra: { keywords: matched.join(", ") }
    }).slice(0, 2000);

    const allowedMentions = {
      repliedUser: Boolean(rule.mentionUser),
      // `parse: []` would render {user} as plain text without notifying anyone.
      parse: rule.mentionUser ? ["users"] : []
    };

    if (cooldownMs > 0) {
      autoReplyCooldowns.set(cdKey, now);
      if (autoReplyCooldowns.size > 5000) {
        autoReplyCooldowns.forEach((ts, key) => {
          if (now - ts > cooldownMs) autoReplyCooldowns.delete(key);
        });
      }
    }

    try {
      await message.reply({ content: text, allowedMentions });
      console.log(
        `[AUTOREPLY] Replied with rule "${rule.label}" in #${message.channel?.name || message.channelId}.`
      );
    } catch (err) {
      // Never fail silently again: this is exactly why "it didn't respond" was invisible.
      console.error(
        `[AUTOREPLY] Reply failed with rule "${rule.label}" in #${message.channel?.name || message.channelId}: ${err?.message || err}`
      );
      // A referenced reply can fail where a plain send succeeds (e.g. missing
      // "Read Message History" while "Send Messages" is granted).
      try {
        await message.channel.send({ content: text, allowedMentions });
        console.log(`[AUTOREPLY] Sent as a plain message instead (reply reference failed).`);
      } catch (err2) {
        console.error(
          `[AUTOREPLY] Plain send also failed in #${message.channel?.name || message.channelId}: ${err2?.message || err2}`
        );
      }
    }
    return true;
  }

  return false;
}
client.once(Events.ClientReady, async (readyClient) => {
  console.log(`[BOT] Logged in as ${readyClient.user.tag}`);
  for (const guild of readyClient.guilds.cache.values()) {
    await guild.members.fetch().catch(() => {});
  }
  applyPresence();
  scheduleCtfdSync();
  await registerSlashCommands();
  if (botConfig.ctfd.enabled) runCtfdSync();
});

client.on(Events.GuildMemberAdd, async (member) => {
  if (botConfig.autoRoleId) {
    await member.roles.add(botConfig.autoRoleId).catch(() => {});
  }
  await evaluateRoleRules("member_join", member.guild, member);
  addAuditLog("MEMBER", member.user.tag, "Joined the server");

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

    if (interaction.isChatInputCommand()) {
      const name = interaction.commandName;

      if (name === "ping") {
        return interaction.reply({
          content: `Unit 1819 online — latency: **${Math.round(client.ws.ping)}ms**`,
          ephemeral: true
        });
      }

      if (name === "testbot") {
        if (!interaction.guild) {
          return interaction.reply({ content: "Run /testbot inside a server.", ephemeral: true });
        }
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
          return interaction.reply({ content: "Only server administrators can use /testbot.", ephemeral: true });
        }
        return openTestBotAuthModal(interaction);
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
        const removedLink = ctfdLinks[targetUser.id];
        delete ctfdLinks[targetUser.id];
        writeJsonSafe(LINKS_PATH, ctfdLinks);
        const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        const cfg = botConfig.ctfd || {};
        if (targetMember && cfg.removeAlumniRoleOnUnlink !== false && removedLink?.isAlumni && cfg.alumniRoleId) {
          const role = interaction.guild.roles.cache.get(cfg.alumniRoleId);
          const botMember = interaction.guild.members.me;
          if (role && botMember && botMember.roles.highest.comparePositionTo(role) > 0 && targetMember.roles.cache.has(cfg.alumniRoleId)) {
            await targetMember.roles.remove(cfg.alumniRoleId).catch(() => {});
          }
        }
        if (targetMember) await evaluateRoleRules("ctfd_unlinked", interaction.guild, targetMember);
        addAuditLog("CTFD", interaction.user.tag, `Unlinked CTFd account for ${targetUser.tag}`);
        return interaction.reply({ content: `Unlinked CTFd account for <@${targetUser.id}>.`, ephemeral: true });
      }

      if (name === "massrole") {
        if (!interaction.guild) {
          return interaction.reply({ content: "Run /massrole inside a server.", ephemeral: true });
        }
        if (
          !interaction.member.permissions.has(PermissionFlagsBits.ManageRoles) &&
          !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
        ) {
          return interaction.reply({ content: "You need **Manage Roles** or **Administrator** permission.", ephemeral: true });
        }
        const action = interaction.options.getString("action", true);
        const role = interaction.options.getRole("role", true);
        const scope = interaction.options.getString("scope", true);
        const filterRole = interaction.options.getRole("filter_role");
        const includeBots = interaction.options.getBoolean("include_bots") || false;

        if (scope === "hasrole" && !filterRole) {
          return interaction.reply({ content: "filter_role is required when scope is 'Members with a role'.", ephemeral: true });
        }
        if (role.managed) {
          return interaction.reply({ content: "Can't mass-assign a managed (integration) role.", ephemeral: true });
        }
        const botMember = interaction.guild.members.me;
        if (!botMember || botMember.roles.highest.comparePositionTo(role) <= 0) {
          return interaction.reply({ content: "I can't manage that role — my highest role must be above it.", ephemeral: true });
        }

        await interaction.deferReply({ ephemeral: true });
        try {
          await interaction.guild.members.fetch().catch(() => {});
          const members = [...interaction.guild.members.cache.values()];
          const targets = members.filter((m) => {
            if (m.id === interaction.client.user.id) return false;
            if (!includeBots && m.user.bot) return false;
            if (scope === "hasrole") return m.roles.cache.has(filterRole.id);
            return true;
          });

          let success = 0, skipped = 0, failed = 0;
          const failures = [];
          for (const m of targets) {
            try {
              if (action === "add") {
                if (m.roles.cache.has(role.id)) { skipped++; continue; }
                await m.roles.add(role);
              } else {
                if (!m.roles.cache.has(role.id)) { skipped++; continue; }
                await m.roles.remove(role);
              }
              success++;
            } catch (err) {
              failed++;
              if (failures.length < 5) failures.push(`${m.user.tag}: ${err.message}`);
            }
          }

          const lines = [
            `**Mass role ${action === "add" ? "add" : "remove"}** complete for <@&${role.id}>.`,
            `Scope: ${scope === "everyone" ? "everyone in server" : `members with <@&${filterRole.id}>`}`,
            `Processed ${targets.length} member(s): ${success} changed, ${skipped} already ${action === "add" ? "had" : "lacked"} it, ${failed} failed.`
          ];
          if (failures.length) lines.push(`Sample failures:\\n${failures.map((f) => `• ${f}`).join("\\n")}`);
          addAuditLog("MASSROLE", interaction.user.tag, `Mass ${action} @${role.name} (${scope}) — ${success} changed, ${failed} failed`);
          await sendModLog(interaction.guild, `[MASSROLE] ${interaction.user.tag}: ${action} @${role.name} — ${success} changed, ${failed} failed.`);
          return interaction.editReply(lines.join("\\n"));
        } catch (err) {
          return interaction.editReply(`Mass role failed: ${err.message}`);
        }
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

    if (interaction.isModalSubmit() && interaction.customId === "u1819_testbot_auth") {
      return handleTestBotAuth(interaction);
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
    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: "An unexpected error occurred.", ephemeral: true }).catch(() => {});
    }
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

  await handleAutoReply(message);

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
  const origin = req.headers.origin;
  if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
  else res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Credentials", "true");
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
  const guildId = String(req.body?.guildId || req.query?.guildId || "").trim();
  addAuditLog(
    "CTFD_TOOLS",
    req.user.username,
    "Triggered a manual tools sync",
    guildId ? `Server: ${describeGuild(guildId)}` : ""
  );
  res.json({ ok: true });
});

const toolSubmitHits = new Map();
function isToolSubmitRateLimited(key, max = 5, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const hits = (toolSubmitHits.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    toolSubmitHits.set(key, hits);
    return true;
  }
  hits.push(now);
  toolSubmitHits.set(key, hits);
  if (toolSubmitHits.size > 2000) {
    for (const [k, v] of toolSubmitHits) {
      if (!v.some((t) => now - t < windowMs)) toolSubmitHits.delete(k);
    }
  }
  return false;
}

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

  const ip =
    String(req.headers["cf-connecting-ip"] || "").trim() ||
    String(req.headers["x-forwarded-for"] || "").split(",").pop().trim() ||
    String(req.socket?.remoteAddress || "").trim();
  const rlCfg = botConfig.toolSync || {};
  const rlMax = Math.max(1, Number(rlCfg.submitRateLimitMax || 30));
  const rlWindowMs = Math.max(1, Number(rlCfg.submitRateLimitWindowMinutes || 5)) * 60 * 1000;
  const authedUser = getAuthenticatedUser(req);
  const rateKey = authedUser ? `tool-submit:user:${authedUser.username}` : `tool-submit:${ip || "unknown"}`;
  if (isToolSubmitRateLimited(rateKey, rlMax, rlWindowMs)) {
    return res.status(429).json({ error: "Too many tool submissions. Try again later." });
  }

  if (tsCfg.requireCtfdLogin !== false && !ctfdUserId && !ctfdUsername) {
    return res.status(401).json({ error: "You must be signed into CTFd to submit a tool." });
  }
  if (!title || !description) {
    return res.status(400).json({ error: "Tool Name, Tool Description, and Link to Tool are required." });
  }
  let parsedToolUrl = null;
  try {
    parsedToolUrl = new URL(toolUrl);
  } catch {
    parsedToolUrl = null;
  }
  if (!parsedToolUrl || !["http:", "https:"].includes(parsedToolUrl.protocol)) {
    return res.status(400).json({ error: "Link to Tool must be a valid http(s) URL." });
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
        // Resolve starter messages in parallel; sequential fetches made this endpoint
        // very slow once the forum had more than a handful of posts.
        const threads = [...threadMap.values()];
        const toolEntries = await Promise.all(
          threads.map(async (thread) => {
            const starter = await thread.fetchStarterMessage().catch(() => null);
            const rawDesc = (starter?.content || "").trim();
            const linkMatch = rawDesc.match(/^Tool Link:\s*(https?:\/\/\S+)/im);
            const submittedByMatch = rawDesc.match(/^Submitted by:\s*(.+)$/im);
            const cleanDescription =
              rawDesc.replace(/^Tool Link:\s*https?:\/\/\S+\s*/im, "").replace(/^Submitted by:\s*.+$/im, "").trim() || rawDesc;
            const tagNames = (thread.appliedTags || [])
              .map((tid) => target.forum.availableTags.find((t) => t.id === tid)?.name)
              .filter(Boolean);
            return {
              id: thread.id,
              title: thread.name,
              description: cleanDescription,
              url: (linkMatch ? linkMatch[1].trim() : "") || thread.url || "",
              categories: tagNames.length ? tagNames : ["Uncategorized"],
              submittedBy: submittedByMatch ? stripPointsFromName(submittedByMatch[1]) : ""
            };
          })
        );
        source.tools = toolEntries.sort((a, b) => a.title.localeCompare(b.title));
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
            const starterRaw = String(starter.content || "");
            const existingSubmittedBy = starterRaw.match(/^Submitted by:\s*(.+)$/im)?.[1]?.trim() || "";
            const existingDesc =
              starterRaw
                .replace(/^Tool Link:\s*https?:\/\/\S+\s*/im, "")
                .replace(/^Submitted by:\s*.+$/im, "")
                .trim() || starterRaw.trim();
            const submittedLine = existingSubmittedBy ? `\n\nSubmitted by: ${existingSubmittedBy}` : "";
            const descToUse = newDescription || existingDesc || "No description provided.";
            const bodyText = `${descToUse}\n\nTool Link: ${newUrl || originalUrl || match.url}${submittedLine}`;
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

    // Auth: authenticated dashboard user with tools/ctfd permission, OR a real CTFd
    // admin API token verified via /api/v1/users/me. A client-supplied user ID alone
    // is NOT proof of identity (IDs are predictable), so legacy ID-only auth is opt-in.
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

    const ctfdToken = String(body.ctfdToken || req.headers["x-ctfd-token"] || "").trim();
    if (!authorized && ctfdToken) {
      if (!botConfig.ctfd?.enabled || !botConfig.ctfd?.baseUrl) {
        return res.status(400).json({ error: "CTFd is not configured on the bot." });
      }
      const mePayload = await ctfdFetch("/api/v1/users/me", ctfdToken).catch(() => null);
      const me = mePayload?.data;
      if (!me || !(me.type === "admin" || me.type === "staff")) {
        return res.status(403).json({ error: "That CTFd API token does not belong to an admin account." });
      }
      authorized = true;
      actorName = `${me.name || "CTFd Admin"} (CTFd token)`;
    }

    if (!authorized && tsCfg.allowLegacyAdminDelete === true) {
      if (!ctfdUserId && !ctfdUsername) {
        return res.status(401).json({ error: "CTFd login required." });
      }
      if (!botConfig.ctfd?.enabled || !botConfig.ctfd?.baseUrl || !botConfig.ctfd?.apiToken) {
        return res.status(400).json({ error: "CTFd is not configured on the bot." });
      }

      // Legacy (opt-in) admin check: verifies the claimed account is an admin, but
      // cannot prove the caller owns that account. Keep disabled unless required.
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

    if (!authorized) {
      return res.status(401).json({
        error: "CTFd admin authorization required. Use the bot dashboard, or enter your CTFd API token in the Remove dialog."
      });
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
    addAuditLog(
      "AUTH",
      username || "unknown",
      "Failed console sign-in",
      `IP: ${req.ip || "unknown"}`
    );
    return res.status(401).json({ error: "Invalid username or password, or account disabled." });
  }

  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, {
    username: user.username,
    expiresAt: Date.now() + SESSION_TTL_MS
  });

  addAuditLog("AUTH", user.username, "Signed in to the console", `IP: ${req.ip || "unknown"}`);

  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
  const cookieSameSite = isHttps ? "None" : "Lax";
  const cookieSecure = isHttps ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `u1819_sid=${token}; HttpOnly; SameSite=${cookieSameSite}; Path=/; Max-Age=${SESSION_TTL_MS / 1000}${cookieSecure}`
  );
  res.json({
    ok: true,
    username: user.username,
    mustChangePassword: Boolean(user.mustChangePassword)
  });
});

app.post("/api/logout", (req, res) => {
  const cookies = parseCookies(req);
  if (cookies.u1819_sid) {
    const session = sessions.get(cookies.u1819_sid);
    sessions.delete(cookies.u1819_sid);
    if (session?.username) {
      addAuditLog("AUTH", session.username, "Signed out of the console");
    }
  }
  const isHttpsOut = req.secure || req.headers["x-forwarded-proto"] === "https";
  res.setHeader("Set-Cookie", `u1819_sid=; HttpOnly; SameSite=${isHttpsOut ? "None" : "Lax"}; Path=/; Max-Age=0${isHttpsOut ? "; Secure" : ""}`);
  res.json({ ok: true });
});

app.post("/api/me/password", requireSession, (req, res) => {
  const currentPassword = String(req.body?.currentPassword || "");
  const newPassword = String(req.body?.newPassword || "");

  if (!verifyPassword(currentPassword, req.user.passwordHash)) {
    return res.status(401).json({ error: "Current password is incorrect." });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters." });
  }
  if (newPassword === currentPassword) {
    return res.status(400).json({ error: "New password must be different from the current password." });
  }

  req.user.passwordHash = hashPassword(newPassword);
  req.user.mustChangePassword = false;
  writeJsonSafe(USERS_PATH, users);

  // Keep this browser signed in, but sign out every other session for this account.
  revokeUserSessions(req.user.username, parseCookies(req).u1819_sid);
  addAuditLog("AUTH", req.user.username, "Changed own password");
  res.json({ ok: true });
});

app.get("/api/state", requireAuth, async (req, res) => {
  const perms = req.user.isOwner ? fullPermissions(true) : sanitizePermissions(req.user.permissions);
  const serverPermissions = req.user.isOwner ? {} : sanitizeServerPermissions(req.user.serverPermissions);

  const guilds = [];
  const memberDirectory = [];
  const permsByGuild = new Map();
  for (const g of client.guilds.cache.values()) {
    const guildPerms = getEffectivePermissions(req.user, g.id);
    // Only expose servers this account can actually manage.
    const hasAccess = req.user.isOwner || ALL_PERMISSIONS.some((p) => guildPerms[p]);
    if (!hasAccess) continue;
    permsByGuild.set(g.id, guildPerms);

    await g.members.fetch().catch(() => {});
    guilds.push({
      id: g.id,
      name: g.name,
      icon: g.iconURL({ size: 128 }),
      memberCount: g.memberCount,
      channels: (() => {
        const me = g.members.me;
        return g.channels.cache
          .filter((c) => c.isTextBased() && !c.isThread())
          // Servers often keep bot-inaccessible channels under a "__hidden__" name
          // or category; never offer them as auto-help targets.
          .filter((c) => {
            const category = c.parent?.name || "";
            return c.name.toLowerCase() !== "__hidden__" && category.toLowerCase() !== "__hidden__";
          })
          .map((c) => ({
            id: c.id,
            name: c.name,
            canPost: me
              ? Boolean(c.permissionsFor(me)?.has(PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages))
              : true
          }))
          // Channels the bot cannot view/send in are useless for auto-help; do not
          // ship them to the dashboard at all.
          .filter((c) => c.canPost);
      })(),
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

    if (guildPerms.ctfd || guildPerms.manageUsers) {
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
  }

  const anyPerm = (perm) =>
    req.user.isOwner || [...permsByGuild.values()].some((guildPerms) => guildPerms[perm]);

  // Never ship the instance-wide CTFd API token to a user without CTFd access.
  const clientConfig = structuredClone(botConfig);
  if (!anyPerm("ctfd") && clientConfig.ctfd) clientConfig.ctfd.apiToken = "";

  res.json({
    me: {
      username: req.user.username,
      isOwner: Boolean(req.user.isOwner),
      mustChangePassword: Boolean(req.user.mustChangePassword),
      permissions: perms,
      serverPermissions
    },
    botOnline: Boolean(client.user),
    botTag: client.user ? client.user.tag : "Connecting...",
    config: clientConfig,
    linkedCount: Object.keys(ctfdLinks).length,
    openTicketsCount: Object.keys(ticketStore.open || {}).length,
    ctfdLinks: anyPerm("ctfd") ? ctfdLinks : {},
    members: memberDirectory,
    guilds,
    auditLogs: anyPerm("moderation") ? auditLogs.slice(0, 250) : [],
    users: anyPerm("manageUsers")
      ? users.map((u) => ({
          username: u.username,
          isOwner: Boolean(u.isOwner),
          enabled: Boolean(u.enabled),
          mustChangePassword: Boolean(u.mustChangePassword),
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
  addAuditLog("AUDIT", req.user.username, "Cleared the audit log");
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
      const previousNickname = member.nickname || "";
      await member.setNickname(nickname || null);
      addAuditLog(
        "MEMBER",
        req.user.username,
        `Changed nickname for ${member.user.tag}`,
        `Server: ${guild.name} | ${previousNickname || "(none)"} -> ${nickname || "(reset)"}`
      );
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
  const previousConfig = botConfig;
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
      top1RoleId: String(c.top1RoleId || "").trim(),
      top10RoleId: String(c.top10RoleId || "").trim(),
      requireUserTokenOnLink: Boolean(c.requireUserTokenOnLink),
      alumniRoleId: String(c.alumniRoleId || "").trim(),
      alumniFieldName: String(c.alumniFieldName || "Academic Year").trim(),
      alumniFieldValue: String(c.alumniFieldValue || "Alumni").trim(),
      removeAlumniRoleOnUnlink: c.removeAlumniRoleOnUnlink !== false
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
      publicBotUrl: String(ts.publicBotUrl || "").trim().replace(/\/+$/, ""),
      submitRateLimitMax: Math.max(1, Number(ts.submitRateLimitMax || next.toolSync.submitRateLimitMax || 30)),
      submitRateLimitWindowMinutes: Math.max(1, Number(ts.submitRateLimitWindowMinutes || next.toolSync.submitRateLimitWindowMinutes || 5))
    };
  }

  if (perms.commands && body.autoReply) {
    next.autoReply = sanitizeAutoReply(body.autoReply, next.autoReply || DEFAULT_CONFIG.autoReply);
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

  const changedPaths = collectChangedConfigPaths(previousConfig, botConfig);
  addAuditLog(
    "CONSOLE",
    req.user.username,
    `Saved dashboard settings${guildId ? ` for ${describeGuild(guildId)}` : ""}`,
    changedPaths.length
      ? `Changed: ${changedPaths.slice(0, 12).join(", ")}${changedPaths.length > 12 ? ` (+${changedPaths.length - 12} more)` : ""}`
      : "No settings changed"
  );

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
    addAuditLog(
      "DEPLOY",
      req.user.username,
      `Deployed reaction panel "${panel.title || panel.id}"`,
      `Server: ${channel.guild?.name || "unknown"} | Channel: #${channel.name} | ${panel.mappings.length} mapping(s)`
    );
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
    addAuditLog(
      "DEPLOY",
      req.user.username,
      "Deployed ticket panel",
      `Server: ${channel.guild?.name || "unknown"} | Channel: #${channel.name} | Topics: ${selectedTopics.map((tp) => tp.label).join(", ")}`
    );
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
    addAuditLog(
      "CTFD",
      req.user.username,
      `Linked Discord user ${result.link?.discordTag || discordUserId} to CTFd "${ctfdUsername}"`,
      [
        req.body?.guildId ? `Server: ${describeGuild(req.body.guildId)}` : "",
        `Discord ID: ${discordUserId}`
      ].filter(Boolean).join(" | ")
    );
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
  const removedLink = ctfdLinks[discordUserId];
  delete ctfdLinks[discordUserId];
  writeJsonSafe(LINKS_PATH, ctfdLinks);
  const cfg = botConfig.ctfd || {};
  for (const guild of client.guilds.cache.values()) {
    const member = await guild.members.fetch(discordUserId).catch(() => null);
    if (!member) continue;
    if (cfg.removeAlumniRoleOnUnlink !== false && removedLink?.isAlumni && cfg.alumniRoleId) {
      const role = guild.roles.cache.get(cfg.alumniRoleId);
      const botMember = guild.members.me;
      if (role && botMember && botMember.roles.highest.comparePositionTo(role) > 0 && member.roles.cache.has(cfg.alumniRoleId)) {
        await member.roles.remove(cfg.alumniRoleId).catch(() => {});
      }
    }
    await evaluateRoleRules("ctfd_unlinked", guild, member);
  }
  addAuditLog(
    "CTFD",
    req.user.username,
    `Unlinked CTFd account for Discord user ${discordUserId}`,
    removedLink?.ctfdName ? `CTFd user: ${removedLink.ctfdName}` : ""
  );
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
    addAuditLog(
      "DEPLOY",
      req.user.username,
      "Deployed verification panel",
      `Server: ${channel.guild?.name || "unknown"} | Channel: #${channel.name}`
    );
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
    addAuditLog(
      "DEPLOY",
      req.user.username,
      "Deployed CTFd link panel",
      `Server: ${channel.guild?.name || "unknown"} | Channel: #${channel.name}`
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(403).json({ error: `Discord rejected post (${err.message}). Check bot channel permissions.` });
  }
});

app.post("/api/ctfd/sync-now", requireAuth, requirePerm("ctfd"), async (req, res) => {
  const result = await runCtfdSync();
  if (!result.ok) {
    addAuditLog("CTFD", req.user.username, "Manual CTFd sync failed", result.error || "");
    return res.status(400).json(result);
  }
  addAuditLog(
    "CTFD",
    req.user.username,
    "Ran a manual CTFd sync",
    `Top ${result.topCount || 0} | ${result.updatedNicknames || 0} nickname(s) updated`
  );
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
    addAuditLog(
      "ANNOUNCE",
      req.user.username,
      `Sent an announcement${useEmbed ? " (embed)" : ""}`,
      `Server: ${channel.guild?.name || "unknown"} | Channel: #${channel.name} | ${text.slice(0, 150)}`
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(403).json({ error: `Discord rejected post (${err.message}). Check bot channel permissions.` });
  }
});

// --- Admin User Management ---
app.post("/api/admin/users", requireAuth, requirePerm("manageUsers"), (req, res) => {
  const username = normalizeUsername(req.body?.username);
  const password = String(req.body?.password || "");
  const wantsOwner = Boolean(req.body?.isOwner);
  const mustChangePassword = Boolean(req.body?.mustChangePassword);

  if (!isValidUsername(username)) {
    return res.status(400).json({ error: "Username must be 3-24 chars (a-z, 0-9, ., _, -)." });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }
  if (users.some((u) => u.username === username)) {
    return res.status(409).json({ error: "Username already exists." });
  }
  if (wantsOwner && !req.user.isOwner) {
    return res.status(403).json({ error: "Only the owner can create another owner." });
  }

  users.push({
    username,
    passwordHash: hashPassword(password),
    isOwner: wantsOwner,
    enabled: true,
    permissions: wantsOwner ? fullPermissions(true) : sanitizePermissions(req.body?.permissions, false),
    serverPermissions: wantsOwner ? {} : sanitizeServerPermissions(req.body?.serverPermissions),
    mustChangePassword
  });
  writeJsonSafe(USERS_PATH, users);
  addAuditLog(
    "USERS",
    req.user.username,
    `Created ${wantsOwner ? "owner" : "admin"} user "${username}"`,
    mustChangePassword ? "Password change required at next login" : ""
  );
  res.json({ ok: true, username });
});

app.put("/api/admin/users/:username", requireAuth, requirePerm("manageUsers"), (req, res) => {
  const targetName = normalizeUsername(req.params.username);
  const target = users.find((u) => u.username === targetName);
  if (!target) return res.status(404).json({ error: "User not found." });

  const viewerIsOwner = Boolean(req.user.isOwner);
  const isSelf = req.user.username === target.username;

  const previousEnabled = Boolean(target.enabled);
  const previousIsOwner = Boolean(target.isOwner);
  const previousPermissions = { ...(target.permissions || {}) };
  const previousServerPermissions = JSON.parse(JSON.stringify(target.serverPermissions || {}));

  if (target.isOwner && !viewerIsOwner) {
    return res.status(403).json({ error: "Only the owner can modify the owner account." });
  }

  // Validate the proposed identity/role before changing anything.
  const requestedUsername = normalizeUsername(req.body?.username);
  const nextUsername = requestedUsername || target.username;
  if (nextUsername !== target.username) {
    if (!viewerIsOwner) {
      return res.status(403).json({ error: "Only the owner can change usernames." });
    }
    if (!isValidUsername(nextUsername)) {
      return res.status(400).json({ error: "Username must be 3-24 chars (a-z, 0-9, ., _, -)." });
    }
    if (users.some((u) => u !== target && u.username === nextUsername)) {
      return res.status(409).json({ error: "Username already exists." });
    }
  }

  const nextIsOwner = typeof req.body?.isOwner === "boolean" ? req.body.isOwner : Boolean(target.isOwner);
  if (nextIsOwner !== Boolean(target.isOwner) && !viewerIsOwner) {
    return res.status(403).json({ error: "Only the owner can change owner status." });
  }

  const nextEnabled = typeof req.body?.enabled === "boolean" ? req.body.enabled : Boolean(target.enabled);
  if (nextEnabled !== Boolean(target.enabled) && target.isOwner && !viewerIsOwner) {
    return res.status(403).json({ error: "Only the owner can enable or disable the owner account." });
  }

  if (target.isOwner && (!nextIsOwner || !nextEnabled) && !hasOtherEnabledOwner(target)) {
    return res.status(400).json({ error: "At least one enabled owner must remain." });
  }

  if (isSelf && req.body?.mustChangePassword === true) {
    return res.status(400).json({ error: "Use the Change Password form to update your own password." });
  }

  let passwordChanged = false;
  if (typeof req.body?.password === "string" && req.body.password.length > 0) {
    if (req.body.password.length < 6) {
      return res.status(400).json({ error: "New password must be at least 6 characters." });
    }
    target.passwordHash = hashPassword(req.body.password);
    passwordChanged = true;
  }

  target.isOwner = nextIsOwner;
  target.enabled = nextEnabled;

  if (typeof req.body?.mustChangePassword === "boolean") {
    target.mustChangePassword = req.body.mustChangePassword;
  } else if (passwordChanged && isSelf) {
    target.mustChangePassword = false;
  }

  if (!target.isOwner) {
    if (req.body?.permissions) {
      target.permissions = sanitizePermissions(req.body.permissions, false);
    }
    if (req.body?.serverPermissions && typeof req.body.serverPermissions === "object") {
      target.serverPermissions = sanitizeServerPermissions(req.body.serverPermissions);
    }
  }

  const oldUsername = target.username;
  if (nextUsername !== target.username) {
    target.username = nextUsername;
    updateSessionUsernames(oldUsername, nextUsername);
  }

  if (!target.enabled) {
    revokeUserSessions(target.username);
  } else if (passwordChanged || target.mustChangePassword === true) {
    const keepToken = isSelf ? parseCookies(req).u1819_sid : null;
    revokeUserSessions(target.username, keepToken);
  }

  writeJsonSafe(USERS_PATH, users);

  const changedPermissionKeys = [];
  if (!target.isOwner) {
    for (const key of Object.keys(target.permissions || {})) {
      if (Boolean(previousPermissions[key]) !== Boolean(target.permissions[key])) {
        changedPermissionKeys.push(key);
      }
    }
  }
  const serverPermChanged =
    !target.isOwner &&
    req.body?.serverPermissions &&
    typeof req.body.serverPermissions === "object" &&
    JSON.stringify(previousServerPermissions) !== JSON.stringify(target.serverPermissions);

  addAuditLog(
    "USERS",
    req.user.username,
    `Updated user "${target.username}"`,
    [
      oldUsername !== target.username ? `username ${oldUsername} -> ${target.username}` : "",
      passwordChanged ? "password changed" : "",
      previousEnabled !== target.enabled ? `enabled ${previousEnabled} -> ${target.enabled}` : "",
      previousIsOwner !== target.isOwner ? `role ${previousIsOwner ? "owner" : "admin"} -> ${target.isOwner ? "owner" : "admin"}` : "",
      typeof req.body?.mustChangePassword === "boolean" ? `mustChangePassword=${target.mustChangePassword}` : "",
      changedPermissionKeys.length ? `permissions changed: ${changedPermissionKeys.join(", ")}` : "",
      serverPermChanged ? "server permissions changed" : ""
    ].filter(Boolean).join(", ") || "No changes"
  );
  res.json({ ok: true, username: target.username });
});

app.delete("/api/admin/users/:username", requireAuth, requirePerm("manageUsers"), (req, res) => {
  const targetName = normalizeUsername(req.params.username);
  const idx = users.findIndex((u) => u.username === targetName);
  if (idx === -1) return res.status(404).json({ error: "User not found." });
  if (users[idx].isOwner) {
    return res.status(403).json({ error: "Cannot delete the owner account. Demote it first." });
  }

  const deletedName = users[idx].username;
  users.splice(idx, 1);
  revokeUserSessions(deletedName);
  writeJsonSafe(USERS_PATH, users);
  addAuditLog("USERS", req.user.username, `Deleted user "${deletedName}"`);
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