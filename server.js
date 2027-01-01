const express = require('express');
const crypto = require('crypto');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();

app.set('trust proxy', 1);

app.use(cors({
    origin: true,
    credentials: true
}));
app.use(express.json());

const IS_PROD = process.env.NODE_ENV === 'production';
const LOG = IS_PROD ? () => {} : (...a) => console.log(...a);
const WARN = IS_PROD ? () => {} : (...a) => console.warn(...a);
const ERR = (...a) => console.error(...a);

const bannedIps = new Set();

app.use((req, res, next) => {
    const ip = req.ip;
    if (ip && bannedIps.has(ip)) {
        return res.status(403).json({ error: 'Access denied' });
    }
    req._clientIp = ip;
    next();
});

app.use(cookieParser());

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: IS_PROD ? { rejectUnauthorized: false } : false,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
});

pool.on('error', (err) => {
    ERR('❌ Unexpected PostgreSQL pool error:', err.message);
});

(async () => {
    try {
        const client = await pool.connect();
        await client.query('SELECT NOW()');
        client.release();
        console.log('✅ Database connected successfully!');
    } catch (err) {
        console.error('❌ Database connection failed:', err.message);
        console.error('Make sure DATABASE_URL is set correctly.');
    }
})();

async function dbQuery(text, params = []) {
    try {
        const result = await pool.query(text, params);
        return result;
    } catch (error) {
        ERR('❌ DB Query Error:', error.message, '| Query:', text, '| Params:', params);
        throw error;
    }
}

function toNum(v, fallback = 0) {
    if (v === null || v === undefined) return fallback;
    const n = parseFloat(v);
    return isNaN(n) ? fallback : n;
}

function toInt(v, fallback = 0) {
    if (v === null || v === undefined) return fallback;
    const n = parseInt(v, 10);
    return isNaN(n) ? fallback : n;
}

const JWT_SECRET = process.env.JWT_SECRET || 'pirates-secret-key-change-in-production';
const BOT_TOKEN = process.env.BOT_TOKEN;

function verifyTelegramInitData(initData) {
    try {
        if (!BOT_TOKEN || !initData || typeof initData !== 'string') return false;
        const params = new URLSearchParams(initData);
        const hash = params.get('hash');
        if (!hash) return false;
        const authDate = Number(params.get('auth_date') || 0);
        if (!authDate || (Math.floor(Date.now() / 1000) - authDate) > 3600) return false;
        params.delete('hash');
        const dataCheck = Array.from(params.entries())
            .map(([k, v]) => `${k}=${v}`)
            .sort()
            .join('\n');
        const secretKey = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
        const calculated = crypto.createHmac('sha256', secretKey).update(dataCheck).digest('hex');
        return crypto.timingSafeEqual(Buffer.from(calculated, 'hex'), Buffer.from(hash, 'hex'));
    } catch (e) {
        return false;
    }
}

function deriveDeviceId(telegramUserId, initData, clientDeviceId) {
    try {
        const base = clientDeviceId ? String(clientDeviceId).slice(0, 100) : '';
        const raw = `${telegramUserId}|${base}|${BOT_TOKEN || ''}`;
        return crypto.createHash('sha256').update(raw).digest('hex');
    } catch (e) {
        return null;
    }
}

const KOPR_ICON = "https://i.postimg.cc/jjbjLqdc/KOPRA-logo-under-50KB.png";

const WITHDRAW_WHITELIST = (process.env.WITHDRAW_WHITELIST || '').split(',').map(s => s.trim()).filter(Boolean);

const APP_CONFIG = {
    BOT_USERNAME: 'KOP333BOT',
    BOT_LINK: 'https://t.me/KOP333BOT/app?startapp=',
    TON_WALLET_ADDRESS: 'UQA25p8On3ggbE2MqupDpRfTNoQM080g85gBy9wPAVNB3cxW',
    PAYMENT_WALLET: 'UQA25p8On3ggbE2MqupDpRfTNoQM080g85gBy9wPAVNB3cxW',
    OFFICIAL_CHANNEL_URL: 'https://t.me/Kopr_news',
    PAYOUTS_CHANNEL_URL: 'https://t.me/Kopr_payo',
    GRAM_ICON: 'https://i.postimg.cc/gktVp1HT/Glossy-Blue-Star-Gem-Badge-0d9c38f5.webp',
    TASK_IMAGE: 'https://i.postimg.cc/jjbjLqdc/KOPRA-logo-under-50KB.png',
    KOPR_ICON: KOPR_ICON,
    VERIFY_BONUS: 0,
    VERIFY_REWARD_GRAM: 0.01,
    VERIFY_REWARD_KOP: 1000,
    REFERRAL_REWARD_GRAM: 0.01,
    REFERRAL_REWARD_KOPR: 500,
    REFERRAL_TASKS_PERCENTAGE: 10,
    MIN_CLAIM_GRAM: 0.001,
    SOCIAL_TASK_REWARD: 0.001,
    TASK_REWARD_KOPR: 50,
    PRICE_PER_100: 0.40,
    VERIFY_TASK_PRICE: 35,
    MINING_DAILY_RATE: 0.02,
    MINING_BASE_DAILY: 0,
    MIN_CLAIM_MINING_KOPR: 1,
    WELCOME_BONUS_KOPR: 1000,
    DAILY_CHECKIN_KOP: 100,
    DAILY_CHECKIN_GRAM: 0.001,
    ADS2_KOP: 300,
    ADS2_GRAM: 0.002,
    INVITE_DAILY_KOP: 500,
    INVITE_DAILY_GRAM: 0.002,
    NEWS_KOP: 100,
    NEWS_GRAM: 0.001,
    KOPR_USD_PRICE: 0.0001,
    GRAM_USD_PRICE: 0.95,
    TASK_VERIFICATION_DELAY: 10,
    MINIMUM_WITHDRAW: 0.15,
    MAXIMUM_WITHDRAW: 100,
    WITHDRAWAL_FEES: 0.03,
    WITHDRAW_BALANCE_TOLERANCE: 0.01,
    GRAM_WITHDRAW_ENABLED: true,
    KOP_WITHDRAW_ENABLED: false,
    WITHDRAWAL_CONDITIONS: {
        verify_account: true,
        min_tasks: 20,
        min_kop: 50000
    },
    MINI_APP_URL: 'https://t.me/KOP333BOT/app',
    NEW_TASK_CHAT: '@Kopr_chat',
    REWARD_AD_DAILY_LIMIT: 20,
    MIN_TASKS_FOR_VERIFY: 3,
    OFFICIAL_LINKS: [
        { id: 'official_channel', icon: 'fa-bullhorn', url: 'https://t.me/Kopr_news', titles: { en: 'Official Channel', ar: 'القناة الرسمية', ru: 'Официальный канал', fa: 'کانال رسمی' } },
        { id: 'payouts_channel', icon: 'fa-sack-dollar', url: 'https://t.me/Kopr_payo', titles: { en: 'Payouts Channel', ar: 'قناة المدفوعات', ru: 'Канал выплат', fa: 'کانال پرداخت‌ها' } },
        { id: 'group_chat', icon: 'fa-comments', url: 'https://t.me/Kopr_chat', titles: { en: 'Group Chat', ar: 'دردشة المجموعة', ru: 'Групповой чат', fa: 'گفتگوی گروه' } }
    ],
    QUESTS: {
        verify: { id: 'verify_account', kopr: 500, gram: 0.01 },
        tasks: [
            { id: 'tasks_10', need: 10, kopr: 100, gram: 0.001 },
            { id: 'tasks_25', need: 25, kopr: 250, gram: 0.003 },
            { id: 'tasks_50', need: 50, kopr: 500, gram: 0.005 },
            { id: 'tasks_100', need: 100, kopr: 1000, gram: 0.01 },
            { id: 'tasks_500', need: 500, kopr: 5000, gram: 0.02 },
            { id: 'tasks_1000', need: 1000, kopr: 10000, gram: 0.03 }
        ],
        earn: [
            { id: 'earn_1k', need: 1000, kopr: 100, gram: 0.001 },
            { id: 'earn_5k', need: 5000, kopr: 250, gram: 0.002 },
            { id: 'earn_10k', need: 10000, kopr: 500, gram: 0.003 },
            { id: 'earn_25k', need: 25000, kopr: 2000, gram: 0.004 },
            { id: 'earn_50k', need: 50000, kopr: 5000, gram: 0.005 },
            { id: 'earn_100k', need: 100000, kopr: 7000, gram: 0.01 },
            { id: 'earn_500k', need: 500000, kopr: 10000, gram: 0.03 },
            { id: 'earn_1m', need: 1000000, kopr: 25000, gram: 0.05 }
        ],
        invite: [
            { id: 'invite_5', need: 5, kopr: 2000, gram: 0.01 },
            { id: 'invite_10', need: 10, kopr: 3000, gram: 0.02 },
            { id: 'invite_25', need: 25, kopr: 5000, gram: 0.03 },
            { id: 'invite_50', need: 50, kopr: 7000, gram: 0.04 },
            { id: 'invite_100', need: 100, kopr: 10000, gram: 0.05 },
            { id: 'invite_250', need: 250, kopr: 15000, gram: 0.06 },
            { id: 'invite_500', need: 500, kopr: 20000, gram: 0.08 },
            { id: 'invite_1000', need: 1000, kopr: 25000, gram: 0.1 }
        ]
    },
    SPECIAL_TASKS: [
        { id: 'task_join_news4', title: 'KOP News', description: '', url: 'https://t.me/kopr_news', icon: 'fa-users', reward: 0 },
        { id: 'task_join_payouts4', title: 'KOP Payouts', description: '', url: 'https://t.me/kopr_payo', icon: 'fa-money-bill-wave', reward: 0 },
        { id: 'task_join_chat4', title: 'KOP Chat', description: '', url: 'https://t.me/kopr_chat', icon: 'fa-wallet', reward: 0 }
    ]
};

let gramPriceCache = { price: 0.95, fetchedAt: 0 };

async function getGramUsdPrice() {
    const now = Date.now();
    if (gramPriceCache.price && (now - gramPriceCache.fetchedAt) < 10 * 60 * 1000) {
        return gramPriceCache.price;
    }
    try {
        const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd');
        const data = await response.json();
        const price = data?.['the-open-network']?.usd;
        if (price && price > 0) {
            gramPriceCache = { price, fetchedAt: now };
            return price;
        }
    } catch (e) {}
    return gramPriceCache.price || APP_CONFIG.GRAM_USD_PRICE || 0.95;
}

function getCurrentTime() {
    return Date.now();
}

function getMiningPending(user) {
    if (!user) return 0;
    const balance = toNum(user.kopra_balance) + toNum(user.mining_balance);
    if (balance <= 0) return 0;
    const rate = APP_CONFIG.MINING_DAILY_RATE || 0.02;
    const daily = balance * rate;
    const last = toNum(user.mining_last_claim, toNum(user.created_at, Date.now()));
    const now = Date.now();
    if (last > now) return 0;
    const elapsedDays = (now - last) / 86400000;
    return Math.max(0, daily * elapsedDays);
}

function normalizeClaims(value) {
    if (Array.isArray(value)) return value.filter(v => typeof v === 'string');
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed.filter(v => typeof v === 'string') : [];
        } catch (e) {
            return [];
        }
    }
    return [];
}

function findQuest(questId) {
    const quests = APP_CONFIG.QUESTS || {};
    if (quests.verify && quests.verify.id === questId) return { ...quests.verify, type: 'verify', need: 1 };
    for (const type of ['tasks', 'earn', 'invite']) {
        const list = quests[type] || [];
        const found = list.find(q => q.id === questId);
        if (found) return { ...found, type };
    }
    return null;
}

function questProgress(user, type) {
    if (type === 'verify') return user.verified ? 1 : 0;
    if (type === 'tasks') return toInt(user.total_tasks_completed);
    if (type === 'earn') return toNum(user.kopra_balance);
    if (type === 'invite') return toInt(user.verified_referrals);
    return 0;
}

function shortWallet(w) {
    const s = String(w || '');
    if (s.length <= 12) return s;
    return s.slice(0, 6) + '...' + s.slice(-4);
}

const PAYOUTS_CHANNEL_ID = (() => {
    try {
        const u = APP_CONFIG.PAYOUTS_CHANNEL_URL || '';
        const m = u.match(/t\.me\/([^\/\?]+)/);
        return m ? '@' + m[1] : null;
    } catch (e) { return null; }
})();

async function sendTelegramMessage(chatId, text, replyMarkup) {
    try {
        if (!BOT_TOKEN || !chatId) return false;
        const body = { chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true };
        if (replyMarkup) body.reply_markup = replyMarkup;
        const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const d = await r.json();
        return !!d.ok;
    } catch (e) {
        ERR('sendTelegramMessage error:', e.message);
        return false;
    }
}

async function sendPayoutsChannelMessage(text) {
    if (!PAYOUTS_CHANNEL_ID) return false;
    return sendTelegramMessage(PAYOUTS_CHANNEL_ID, text);
}

async function sendNewTaskChatMessage(taskName, total) {
    try {
        if (!BOT_TOKEN || !APP_CONFIG.NEW_TASK_CHAT) return false;
        const text = [
            '<tg-emoji emoji-id="5865994057167146921">⭐</tg-emoji> <b>NEW TASK AVAILABLE!</b>',
            '',
            `<tg-emoji emoji-id="5197269100878907942">📋</tg-emoji> <b>Task: ${taskName}</b>`,
            `<tg-emoji emoji-id="5420315771991497307">🔥</tg-emoji> <b>Target: ${total} Activation</b>`,
            '<tg-emoji emoji-id="5445284980978621387">🚀</tg-emoji> <b>Complete & Earn Rewards</b>'
        ].join('\n');
        const replyMarkup = {
            inline_keyboard: [[{ text: 'Complete Now 🚀', url: APP_CONFIG.MINI_APP_URL }]]
        };
        return sendTelegramMessage(APP_CONFIG.NEW_TASK_CHAT, text, replyMarkup);
    } catch (e) {
        ERR('sendNewTaskChatMessage error:', e.message);
        return false;
    }
}

function miniAppButton(text) {
    return { inline_keyboard: [[{ text, url: APP_CONFIG.MINI_APP_URL }]] };
}

const TASKS_CACHE_TTL = 30 * 60 * 1000;
const tasksCache = {
    community: { data: null, ts: 0 },
    partner: { data: null, ts: 0 },
    verify: { data: null, ts: 0 }
};

function invalidateTasksCache(category) {
    if (category && tasksCache[category]) {
        tasksCache[category] = { data: null, ts: 0 };
    } else {
        Object.keys(tasksCache).forEach(k => { tasksCache[k] = { data: null, ts: 0 }; });
    }
}

async function getAllActiveTasks(category) {
    const c = tasksCache[category];
    const now = Date.now();
    if (c && c.data && (now - c.ts) < TASKS_CACHE_TTL) {
        return c.data;
    }
    const result = await dbQuery(
        `SELECT id,name,url,category,total,total_completed,reward,reward_kopra,status,owner,created_at
         FROM tasks WHERE category = $1 AND status = 'active' ORDER BY created_at ASC`,
        [category]
    );
    tasksCache[category] = { data: result.rows || [], ts: now };
    return tasksCache[category].data;
}

const withdrawLocks = new Map();

const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    message: { error: 'Too many requests' },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/health' || req.path === '/' || req.path.endsWith('.html') || req.path.endsWith('.js') || req.path.endsWith('.css') || req.path.endsWith('.png') || req.path.endsWith('.jpg') || req.path.endsWith('.jpeg') || req.path.endsWith('.webp') || req.path.endsWith('.ico') || req.path.endsWith('.svg')
});

const strictLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    message: { error: 'Too many requests' },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req._userId ? String(req._userId) : req.ip
});

const veryStrictLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 3,
    message: { error: 'Too many requests' },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req._userId ? String(req._userId) : req.ip
});

const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    message: { error: 'Too many requests' },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.ip
});

app.use(generalLimiter);

function generateJWT(userId, deviceId) {
    return jwt.sign({ userId, deviceId }, JWT_SECRET, { expiresIn: '7d' });
}

async function authenticate(req, res, next) {
    try {
        let token = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.token;
        if (!token) {
            return res.status(401).json({ error: 'No token provided' });
        }
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await getUserCached(decoded.userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (user.state === 'ban') return res.status(403).json({ error: 'Account banned', banned: true });
        req._userId = decoded.userId;
        req._deviceId = decoded.deviceId;
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'Token expired' });
        }
        return res.status(401).json({ error: 'Invalid token' });
    }
}

const userCooldowns = new Map();

function checkCooldown(userId, path) {
    const now = Date.now();
    const key = `${userId}: ${path}`;
    const last = userCooldowns.get(key);
    if (last && (now - last) < 2000) {
        return false;
    }
    userCooldowns.set(key, now);
    return true;
}

setInterval(() => {
    const now = Date.now();
    for (const [key, ts] of userCooldowns.entries()) {
        if (now - ts > 5 * 60 * 1000) userCooldowns.delete(key);
    }
}, 5 * 60 * 1000);

const promoCooldowns = new Map();
const taskCooldowns = new Map();

function checkPromoCooldown(userId) {
    const now = Date.now();
    const last = promoCooldowns.get(userId);
    if (last && (now - last) < 5000) {
        return { allowed: false, remaining: Math.ceil((5000 - (now - last)) / 1000) };
    }
    return { allowed: true };
}

function setPromoCooldown(userId) {
    promoCooldowns.set(userId, Date.now());
}

setInterval(() => {
    const now = Date.now();
    for (const [userId, ts] of promoCooldowns.entries()) {
        if (now - ts > 5 * 60 * 1000) promoCooldowns.delete(userId);
    }
}, 5 * 60 * 1000);

setInterval(() => {
    const now = Date.now();
    for (const [userId, ts] of withdrawLocks.entries()) {
        if (now - ts > 60 * 1000) withdrawLocks.delete(userId);
    }
}, 60 * 1000);

const userCache = new Map();
const USER_CACHE_TTL = 120 * 1000;

function invalidateUserCache(userId) {
    if (userId !== undefined && userId !== null) userCache.delete(String(userId));
}

setInterval(() => {
    const now = Date.now();
    for (const [k, v] of userCache.entries()) {
        if (now - v.ts > 5 * 60 * 1000) userCache.delete(k);
    }
}, 60 * 1000);

async function getUser(userId) {
    try {
        const result = await dbQuery('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
        return result.rows[0] || null;
    } catch (e) {
        ERR('getUser error:', e.message);
        return null;
    }
}

async function getUserCached(userId) {
    const key = String(userId);
    const c = userCache.get(key);
    if (c && (Date.now() - c.ts) < USER_CACHE_TTL) return c.user;
    const user = await getUser(userId);
    if (user) userCache.set(key, { user, ts: Date.now() });
    return user;
}

async function updateUser(userId, updates) {
    const keys = Object.keys(updates);
    if (keys.length === 0) return await getUser(userId);
    const setClause = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');
    const jsonColumns = ['completed_special_tasks', 'claimed_quests', 'completed_tasks'];
    const values = keys.map(k => {
        const v = updates[k];
        if (jsonColumns.includes(k) && v !== null && typeof v === 'object') {
            return JSON.stringify(v);
        }
        return v;
    });
    values.push(userId);
    try {
        const result = await dbQuery(
            `UPDATE users SET ${setClause} WHERE id = $${values.length} RETURNING *`,
            values
        );
        invalidateUserCache(userId);
        return result.rows[0] || null;
    } catch (error) {
        ERR('updateUser error:', error.message);
        throw error;
    }
}

async function incrementGram(userId, amount) {
    try {
        const safeAmount = toNum(amount);
        const result = await dbQuery(
            'UPDATE users SET gram_balance = COALESCE(gram_balance, 0) + $1 WHERE id = $2 RETURNING *',
            [safeAmount, userId]
        );
        invalidateUserCache(userId);
        return result.rows[0] || null;
    } catch (error) {
        ERR('incrementGram error:', error.message);
        throw error;
    }
}

async function incrementKopra(userId, amount) {
    try {
        const safeAmount = toNum(amount);
        const result = await dbQuery(
            'UPDATE users SET kopra_balance = COALESCE(kopra_balance, 0) + $1 WHERE id = $2 RETURNING *',
            [safeAmount, userId]
        );
        invalidateUserCache(userId);
        return result.rows[0] || null;
    } catch (error) {
        ERR('incrementKopra error:', error.message);
        throw error;
    }
}

async function incrementMining(userId, amount) {
    try {
        const safeAmount = toNum(amount);
        const result = await dbQuery(
            'UPDATE users SET mining_balance = COALESCE(mining_balance, 0) + $1 WHERE id = $2 RETURNING *',
            [safeAmount, userId]
        );
        invalidateUserCache(userId);
        return result.rows[0] || null;
    } catch (error) {
        ERR('incrementMining error:', error.message);
        throw error;
    }
}

async function incrementPromoUses(code) {
    try {
        await dbQuery('UPDATE promo_codes SET total_uses = COALESCE(total_uses, 0) + 1 WHERE code = $1', [code]);
    } catch (e) {
        WARN('incrementPromoUses error:', e.message);
    }
}

async function getActivePromoCodes(userId) {
    const result = await dbQuery('SELECT * FROM promo_codes WHERE status = $1 ORDER BY created_at DESC', ['active']);
    return result.rows || [];
}

async function getPromoCode(code) {
    const result = await dbQuery('SELECT * FROM promo_codes WHERE code = $1 LIMIT 1', [code]);
    return result.rows[0] || null;
}

async function checkUserInChannel(userId, chatId) {
    try {
        if (!BOT_TOKEN) return { status: 'bot_missing', reason: 'no_bot_token' };
        if (!chatId) return { status: 'error', reason: 'no_chat_id' };
        const cleanChatId = chatId.startsWith('@') ? chatId : `@${chatId}`;
        const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getChatMember?chat_id=${encodeURIComponent(cleanChatId)}&user_id=${userId}`);
        const data = await response.json();
        if (!data.ok) {
            const desc = String(data.description || '').toLowerCase();
            if (
                desc.includes('bot is not a member') ||
                desc.includes('chat not found') ||
                desc.includes('chat is not accessible') ||
                desc.includes('bot was blocked') ||
                desc.includes('upgraded to a supergroup')
            ) {
                return { status: 'bot_missing', reason: data.description };
            }
            return { status: 'error', reason: data.description };
        }
        const member = data.result || {};
        const status = member.status;
        if (['creator', 'administrator', 'member'].includes(status)) {
            return { status: 'member' };
        }
        if (status === 'restricted' && member.is_member === true) {
            return { status: 'member' };
        }
        return { status: 'not_member' };
    } catch (e) {
        return { status: 'error', reason: e.message };
    }
}

async function checkBotIsAdminInChannel(chatId) {
    try {
        if (!BOT_TOKEN) return false;
        const cleanChatId = chatId.startsWith('@') ? chatId : `@${chatId}`;
        const meRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`);
        const meData = await meRes.json();
        const botId = meData?.result?.id;
        if (!botId) return false;
        const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getChatMember?chat_id=${encodeURIComponent(cleanChatId)}&user_id=${botId}`);
        const data = await response.json();
        if (!data.ok) return false;
        const status = data.result?.status;
        return ['creator', 'administrator'].includes(status);
    } catch (e) {
        return false;
    }
}

function extractChannelUsername(url) {
    if (!url || typeof url !== 'string') return null;
    const match = url.match(/t\.me\/([^\/\?]+)/);
    if (!match) return null;
    const name = match[1];
    if (!name || name.startsWith('+') || name === 'c' || name === 'joinchat') return null;
    return name;
}

const completedTasksCache = new Map();
const COMPLETED_TASKS_TTL = 60 * 1000;

function invalidateCompletedTasksCache(userId) {
    if (userId !== undefined && userId !== null) completedTasksCache.delete(String(userId));
}

setInterval(() => {
    const now = Date.now();
    for (const [k, v] of completedTasksCache.entries()) {
        if (now - v.ts > 5 * 60 * 1000) completedTasksCache.delete(k);
    }
}, 60 * 1000);

async function getCompletedTasks(userId, skipCache) {
    const key = String(userId);
    if (!skipCache) {
        const c = completedTasksCache.get(key);
        if (c && (Date.now() - c.ts) < COMPLETED_TASKS_TTL) return c.data;
    }
    const result = await dbQuery('SELECT task_id FROM user_completed_tasks WHERE user_id = $1', [userId]);
    const set = new Set((result.rows || []).map(c => c.task_id));
    completedTasksCache.set(key, { data: set, ts: Date.now() });
    return set;
}

async function getTasks(category, userId) {
    let tasks = await getAllActiveTasks(category);
    if (category !== 'verify') {
        tasks = tasks.filter(t => toInt(t.total_completed) < toInt(t.total));
    }
    if (userId) {
        const completedIds = await getCompletedTasks(userId);
        tasks = tasks.filter(t => !completedIds.has(t.id));
    }
    return tasks;
}

async function createWithdrawal(data) {
    const keys = Object.keys(data);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
    const values = keys.map(k => data[k]);
    const result = await dbQuery(
        `INSERT INTO withdrawals (${keys.join(', ')}) VALUES (${placeholders}) RETURNING *`,
        values
    );
    return result.rows[0];
}

async function isMemoUsed(memo) {
    const result = await dbQuery('SELECT memo FROM used_memos WHERE memo = $1 LIMIT 1', [memo]);
    return result.rows.length > 0;
}

async function recordMemo(memo, userId) {
    await dbQuery('INSERT INTO used_memos (memo, user_id, created_at) VALUES ($1, $2, $3)', [memo, userId, getCurrentTime()]);
}

app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.get('/api/config', (req, res) => {
    res.json({ ...APP_CONFIG, serverTime: Date.now() });
});

app.get('/api/prices', async (req, res) => {
    const gramUsd = await getGramUsdPrice();
    res.json({ gramUsd: gramUsd, kopraUsd: APP_CONFIG.KOPR_USD_PRICE || 0.001, kopraIcon: APP_CONFIG.KOPR_ICON });
});

app.get('/', (req, res) => {
    res.sendFile(__dirname + '/index.html');
});

app.use(express.static(__dirname));

class OxaPay {
    constructor({ apiKey, sandbox }) {
        this.apiKey = apiKey;
        this.baseUrl = sandbox ? 'https://api-sandbox.oxapay.com/merchants' : 'https://api.oxapay.com/merchants';
    }
    async request(endpoint, payload) {
        const url = `${this.baseUrl}${endpoint}`;
        const headers = {
            'payout_api_key': this.apiKey,
            'Content-Type': 'application/json'
        };
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(payload)
        });
        const responseText = await response.text();
        let result;
        try {
            result = JSON.parse(responseText);
        } catch (e) {
            throw new Error('Invalid response from OxaPay');
        }
        if (!response.ok || result.status !== 200) {
            throw new Error(result.message || result.error || `HTTP ${response.status}`);
        }
        return result;
    }
    async createPayout(data) {
        try {
            const payload = {
                address: data.toAddress,
                amount: data.amount,
                currency: data.currency || 'GRAM',
                network: data.network || 'TON',
                description: data.description || 'Withdrawal'
            };
            const result = await this.request('/payout', payload);
            const trackId = result?.data?.track_id || result?.track_id;
            const status = result?.data?.status || result?.status || 'processing';
            const txHash = result?.data?.tx_hash || result?.tx_hash || null;
            return {
                ...result,
                trackId: trackId || 'N/A',
                status: status,
                txHash: txHash,
                success: true
            };
        } catch (error) {
            throw error;
        }
    }
    async getPayoutStatus(trackId) {
        const url = `${this.baseUrl}/payout/${trackId}`;
        const headers = {
            'payout_api_key': this.apiKey,
            'Content-Type': 'application/json'
        };
        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: headers
            });
            const responseText = await response.text();
            let result;
            try {
                result = JSON.parse(responseText);
            } catch (e) {
                throw new Error('Invalid response from OxaPay');
            }
            if (!response.ok || result.status !== 200) {
                throw new Error(result.message || result.error || `HTTP ${response.status}`);
            }
            return result;
        } catch (error) {
            throw error;
        }
    }
}

async function notifyWithdrawalConfirmed(withdrawal) {
    try {
        if (!withdrawal || !withdrawal.user_id) return;
        const amountTotal = toNum(withdrawal.amount);
        const fee = toNum(withdrawal.fees);
        const net = toNum(withdrawal.gram_amount, Math.max(0, amountTotal - fee));
        const lines = [
            '✅ <b>Your Withdrawal Approved!</b>',
            '',
            `Amount: <b>${amountTotal}</b> GRAM`,
            `Fee: <b>${fee}</b> GRAM`,
            `Received Amount: <b>${net}</b> GRAM`,
            '',
            '🚀 <b>Keep working to earn more!</b>'
        ];
        const buttons = [];
        if (withdrawal.tx_hash) {
            buttons.push([{ text: '🔎 View on explorer', url: `https://tonscan.org/tx/${withdrawal.tx_hash}` }]);
        }
        const replyMarkup = buttons.length ? { inline_keyboard: buttons } : undefined;
        await sendTelegramMessage(withdrawal.user_id, lines.join('\n'), replyMarkup);
        await sendPayoutsChannelMessage([
            '🆕 <b>New Withdrawal Request!</b>',
            '',
            `User: <code>${withdrawal.user_id}</code>`,
            `Amount: <b>${net}</b> GRAM`,
            'Status: <b>Confirmed</b>',
            '',
            '🚀 <b>Keep working to earn more</b>'
        ].join('\n'));
    } catch (e) {
        ERR('notifyWithdrawalConfirmed error:', e.message);
    }
}

app.post('/api/auth', authLimiter, async (req, res) => {
    try {
        const { user: _tgUser, deviceId: _clientDeviceId, referredBy: _referredBy, initData } = req.body;
        let telegramUser = _tgUser || null;
        if (initData) {
            if (!verifyTelegramInitData(initData)) {
                ERR('/api/auth', _tgUser?.id, req.ip, new Error('Invalid initData'));
                return res.status(401).json({ error: 'Invalid Telegram data' });
            }
            try {
                const params = new URLSearchParams(initData);
                telegramUser = JSON.parse(params.get('user'));
            } catch (e) {
                return res.status(400).json({ error: 'Invalid user data' });
            }
        }
        if (process.env.AUTH_TEST_MODE !== 'true' && !initData) {
            ERR('/api/auth', _tgUser?.id, req.ip, new Error('Missing initData'));
            return res.status(401).json({ error: 'Telegram authentication required' });
        }
        if (!telegramUser || !telegramUser.id) {
            return res.status(400).json({ error: 'Invalid user data' });
        }

        const deviceId = deriveDeviceId(telegramUser.id, initData, _clientDeviceId);

        let referredBy = _referredBy || null;
        if (referredBy && Number(referredBy) === Number(telegramUser.id)) {
            return res.status(400).json({ error: 'Invalid referral' });
        }

        let existingUser = await getUser(telegramUser.id);
        let isNewUser = false;

        if (!existingUser) {
            if (deviceId) {
                const deviceResult = await dbQuery('SELECT id FROM users WHERE device_id = $1 LIMIT 1', [deviceId]);
                if (deviceResult.rows && deviceResult.rows.length > 0) {
                    ERR('/api/auth multi-account ban:', telegramUser.id, 'device owner:', deviceResult.rows[0].id);
                    if (req._clientIp) bannedIps.add(req._clientIp);
                    return res.status(403).json({ error: 'Account banned', banned: true });
                }
            }

            if (referredBy) {
                const referrer = await getUser(referredBy);
                if (referrer) {
                    if (deviceId && referrer.device_id && deviceId === referrer.device_id) {
                        WARN('[auth] self-referral blocked by device:', {
                            referrer: referrer.id,
                            referred: telegramUser.id
                        });
                        referredBy = null;
                    }
                }
            }

            const newUser = {
                id: telegramUser.id,
                username: telegramUser.username || null,
                first_name: telegramUser.first_name || null,
                photo_url: telegramUser.photo_url || null,
                device_id: deviceId || null,
                referred_by: referredBy || null,
                gram_balance: 0,
                kopra_balance: 0,
                mining_balance: 0,
                referral_gram_earnings: 0,
                referral_kopra_earnings: 0,
                mining_last_claim: getCurrentTime(),
                verified: false,
                verification_completed: false,
                total_referrals: 0,
                verified_referrals: 0,
                total_tasks_completed: 0,
                task_count: 0,
                welcome_bonus: false,
                claimed_quests: [],
                reward_ad_count: 0,
                reward_ad_day: null,
                invite_today_count: 0,
                invite_today_day: null,
                state: 'active',
                created_at: getCurrentTime()
            };

            const keys = Object.keys(newUser);
            const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
            const values = keys.map(k => {
                if (k === 'claimed_quests' && Array.isArray(newUser[k])) {
                    return JSON.stringify(newUser[k]);
                }
                return newUser[k];
            });

            const insertResult = await dbQuery(
                `INSERT INTO users (${keys.join(', ')}) VALUES (${placeholders}) RETURNING *`,
                values
            );
            existingUser = insertResult.rows[0];
            isNewUser = true;

            if (referredBy) {
                const referrer = await getUser(referredBy);
                if (referrer) {
                    await updateUser(referredBy, { total_referrals: toInt(referrer.total_referrals) + 1 });
                    const referredName = telegramUser.first_name || telegramUser.username || 'Friend';
                    const percent = APP_CONFIG.REFERRAL_TASKS_PERCENTAGE || 10;
                    const refGram = APP_CONFIG.REFERRAL_REWARD_GRAM || 0.02;
                    const refKopr = APP_CONFIG.REFERRAL_REWARD_KOPR || 250;
                    await sendTelegramMessage(referrer.id, [
                        '👥 <b>New Referral!</b>',
                        '',
                        `🚀 Your friend (<b>${referredName}</b>) joined using your link, You'll receive <b>${refGram}</b> GRAM + <b>${refKopr}</b> KOP and <b>${percent}%</b> commission once they verify their account.`,
                        '',
                        '💪 <b>Keep inviting to earn more!</b>'
                    ].join('\n'));
                }
            }
        }

        let user = existingUser;
        const photoUrl = telegramUser.photo_url || null;
        if (photoUrl || deviceId || telegramUser.username || telegramUser.first_name) {
            const updates = {};
            if (telegramUser.username && telegramUser.username !== user.username) {
                updates.username = telegramUser.username;
            }
            if (telegramUser.first_name && telegramUser.first_name !== user.first_name) {
                updates.first_name = telegramUser.first_name;
            }
            if (photoUrl && photoUrl !== user.photo_url) {
                updates.photo_url = photoUrl;
            }
            if (deviceId && deviceId !== user.device_id) {
                updates.device_id = deviceId;
            }
            if (Object.keys(updates).length > 0) {
                user = await updateUser(telegramUser.id, updates);
            }
        }

        invalidateUserCache(user.id);

        if (user.state === 'ban') {
            ERR('/api/auth', telegramUser.id, req.ip, new Error('Account banned'));
            if (req._clientIp) bannedIps.add(req._clientIp);
            return res.status(403).json({ error: 'Account banned', banned: true });
        }

        const token = generateJWT(user.id, user.id);
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000
        });
        res.json({
            success: true,
            user,
            token,
            authenticated: true
        });

        if (isNewUser) {
            sendTelegramMessage(user.id, [
                '🎉 <b>Welcome to KOP MINER!</b>',
                '',
                '⛏️ <b>Start mining now and earn daily rewards.</b>',
                '⚡ Complete tasks to earn KOP & GRAM.',
                '👥 Invite friends and earn commissions.'
            ].join('\n'), miniAppButton('Start Now')).catch(() => {});
        }
    } catch (error) {
        ERR('/api/auth', req.body?.userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/refresh', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUserCached(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        if (user.state === 'ban') {
            return res.status(403).json({ error: 'Account banned' });
        }
        const token = generateJWT(userId, userId);
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000
        });
        res.json({ success: true, user, token, authenticated: true });
    } catch (error) {
        ERR('/api/refresh', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/get-user', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const [user, wResult, completedTasks] = await Promise.all([
            getUserCached(userId),
            dbQuery('SELECT id,amount,fees,gram_amount,wallet,status,timestamp,tx_id,tx_hash FROM withdrawals WHERE user_id = $1 ORDER BY timestamp DESC LIMIT 5', [userId]),
            getCompletedTasks(userId)
        ]);
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json({
            success: true,
            user,
            withdrawals: wResult.rows || [],
            completedTasks: Array.from(completedTasks),
            miningPending: getMiningPending(user)
        });
    } catch (error) {
        ERR('/api/get-user', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/check-membership', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const { channel } = req.body;
        const result = await checkUserInChannel(userId, channel);
        const isMember = result.status === 'member' || result.status === 'bot_missing';
        res.json({ isMember, status: result.status });
    } catch (error) {
        ERR('/api/check-membership', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/check-bot-admin', authenticate, async (req, res) => {
    try {
        const { channel } = req.body;
        const isAdmin = await checkBotIsAdminInChannel(channel);
        res.json({ isAdmin });
    } catch (error) {
        ERR('/api/check-bot-admin', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/mining-info', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUserCached(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const pending = getMiningPending(user);
        const miningBalance = toNum(user.mining_balance);
        const baseBalance = toNum(user.kopra_balance) + miningBalance;
        const dailyRate = APP_CONFIG.MINING_DAILY_RATE || 0.02;
        res.json({
            success: true,
            miningBalance: miningBalance,
            kopraBalance: toNum(user.kopra_balance),
            pending: pending,
            dailyReward: baseBalance * dailyRate,
            dailyRate: dailyRate,
            canClaim: pending >= (APP_CONFIG.MIN_CLAIM_MINING_KOPR || 1),
            minClaim: APP_CONFIG.MIN_CLAIM_MINING_KOPR || 1,
            lastClaim: user.mining_last_claim || null,
            serverTime: Date.now()
        });
    } catch (error) {
        ERR('/api/mining-info', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/claim-mining', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const pending = getMiningPending(user);
        const minClaim = APP_CONFIG.MIN_CLAIM_MINING_KOPR || 1;
        const claimAmount = Math.round(pending * 10000) / 10000;
        if (claimAmount < minClaim) {
            return res.status(400).json({
                error: `Minimum claim: ${minClaim} KOP`,
                pending: pending,
                mining_balance: toNum(user.mining_balance),
                welcome_bonus: user.welcome_bonus
            });
        }
        const lockResult = await dbQuery(
            'UPDATE users SET mining_last_claim = $1 WHERE id = $2 AND mining_last_claim = $3 RETURNING *',
            [getCurrentTime(), userId, user.mining_last_claim]
        );
        if (!lockResult.rows[0]) {
            return res.status(429).json({ error: 'Mining claim already in progress. Please try again.' });
        }
        invalidateUserCache(userId);
        try {
            await incrementMining(userId, claimAmount);
            await incrementKopra(userId, claimAmount);
        } catch (payErr) {
            await dbQuery('UPDATE users SET mining_last_claim = $1 WHERE id = $2', [user.mining_last_claim, userId]);
            invalidateUserCache(userId);
            throw payErr;
        }
        const freshUser = await getUser(userId);
        res.json({
            success: true,
            user: freshUser,
            claimed: claimAmount
        });
    } catch (error) {
        ERR('/api/claim-mining', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/complete-task', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const lastTask = taskCooldowns.get(userId);
        if (lastTask && (Date.now() - lastTask) < 5000) {
            return res.status(429).json({ error: 'Please wait 5 seconds between tasks' });
        }
        taskCooldowns.set(userId, Date.now());
        const rawTaskId = req.body?.taskId;
        const taskId = String(rawTaskId || '').trim();
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });

        const specialTask = APP_CONFIG.SPECIAL_TASKS.find(t => t.id === taskId);
        if (specialTask) {
            const completed = Array.isArray(user.completed_special_tasks) ? user.completed_special_tasks : [];
            if (completed.includes(specialTask.id)) {
                return res.status(400).json({ error: 'Task already completed' });
            }
            const channelName = extractChannelUsername(specialTask.url);
            if (channelName) {
                const result = await checkUserInChannel(userId, channelName);
                if (result.status === 'bot_missing') {
                    WARN('[complete-task] bot not in channel, skipping membership check:', channelName, result.reason);
                } else if (result.status === 'not_member') {
                    return res.status(400).json({ error: 'You have not joined the channel yet' });
                } else if (result.status === 'error') {
                    WARN('[complete-task] membership check error, allowing:', channelName, result.reason);
                }
            }
            const updatedCompleted = [...completed, specialTask.id];
            await updateUser(userId, {
                completed_special_tasks: updatedCompleted,
                task_count: toInt(user.task_count) + 1
            });
            const freshUser = await getUser(userId);
            return res.json({
                success: true,
                user: freshUser,
                reward: 0,
                kopraReward: 0
            });
        }

        const taskResult = await dbQuery('SELECT * FROM tasks WHERE id = $1 LIMIT 1', [taskId]);
        const task = taskResult.rows[0];
        if (!task) return res.status(404).json({ error: 'Task not found' });

        if (task.category !== 'community' && task.category !== 'partner') {
            return res.status(400).json({ error: 'Invalid task category' });
        }

        if (task.status !== 'active') {
            return res.status(400).json({ error: 'Task is not active' });
        }

        const completedTasks = await getCompletedTasks(userId, true);
        if (completedTasks.has(taskId)) {
            return res.status(400).json({ error: 'Task already completed' });
        }

        if (toInt(task.total_completed) >= toInt(task.total)) {
            return res.status(400).json({ error: 'Task is full' });
        }

        const channelName = extractChannelUsername(task.url);
        if (channelName) {
            const result = await checkUserInChannel(userId, channelName);
            if (result.status === 'bot_missing') {
                WARN('[complete-task] bot not in channel, skipping membership check:', channelName, result.reason);
            } else if (result.status === 'not_member') {
                return res.status(400).json({ error: 'You have not joined the channel yet' });
            } else if (result.status === 'error') {
                WARN('[complete-task] membership check error, allowing:', channelName, result.reason);
            }
        }

        const rewardGram = toNum(task.reward, APP_CONFIG.SOCIAL_TASK_REWARD || 0.001);
        const rewardKopra = toNum(task.reward_kopra, APP_CONFIG.TASK_REWARD_KOPR || 100);

        try {
            await dbQuery('INSERT INTO user_completed_tasks (user_id, task_id, completed_at) VALUES ($1, $2, $3)', [userId, taskId, getCurrentTime()]);
        } catch (insertErr) {
            const msg = String(insertErr.message || '').toLowerCase();
            if (insertErr.code === '23505' || msg.includes('duplicate') || msg.includes('unique')) {
                invalidateCompletedTasksCache(userId);
                return res.status(400).json({ error: 'Task already completed' });
            }
            throw insertErr;
        }
        invalidateCompletedTasksCache(userId);

        const updateTaskResult = await dbQuery(
            'UPDATE tasks SET total_completed = COALESCE(total_completed, 0) + 1 WHERE id = $1 RETURNING total_completed, total, status, name, owner, category',
            [taskId]
        );
        invalidateTasksCache(task.category);

        const updatedTask = updateTaskResult.rows[0];
        if (updatedTask && toInt(updatedTask.total_completed) >= toInt(updatedTask.total) && updatedTask.status !== 'completed') {
            await dbQuery('UPDATE tasks SET status = $1 WHERE id = $2', ['completed', taskId]);
            invalidateTasksCache(task.category);
            if (updatedTask.owner) {
                sendTelegramMessage(updatedTask.owner, [
                    '✅ <b>Task Completed!</b>',
                    '',
                    `📋 Your task <b>${updatedTask.name}</b> has been completed!`
                ].join('\n'), miniAppButton('Check')).catch(() => {});
            }
        }

        if (rewardGram > 0) {
            await incrementGram(userId, rewardGram);
        }
        if (rewardKopra > 0) {
            await incrementKopra(userId, rewardKopra);
        }

        await updateUser(userId, {
            total_tasks_completed: toInt(user.total_tasks_completed) + 1,
            task_count: toInt(user.task_count) + 1
        });

        if (rewardGram > 0 && user.referred_by) {
            const referrer = await getUser(user.referred_by);
            if (referrer) {
                const percent = APP_CONFIG.REFERRAL_TASKS_PERCENTAGE || 10;
                const commission = toNum(rewardGram) * (percent / 100);
                if (commission > 0) {
                    await incrementGram(referrer.id, commission);
                    const curEarn = toNum(referrer.referral_gram_earnings);
                    await updateUser(referrer.id, {
                        referral_gram_earnings: toNum(curEarn + commission, 0)
                    });
                }
            }
        }

        const freshUser = await getUser(userId);
        res.json({
            success: true,
            user: freshUser,
            reward: rewardGram,
            kopraReward: rewardKopra
        });
    } catch (error) {
        ERR('/api/complete-task', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/verify-account', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (user.verified) {
            return res.status(400).json({ error: 'Account already verified' });
        }

        const minTasks = APP_CONFIG.MIN_TASKS_FOR_VERIFY || 5;
        if (toInt(user.total_tasks_completed) < minTasks) {
            return res.status(400).json({
                error: `Complete at least ${minTasks} tasks first (${toInt(user.total_tasks_completed)}/${minTasks})`
            });
        }

        for (const task of APP_CONFIG.SPECIAL_TASKS) {
            const channelName = extractChannelUsername(task.url);
            if (!channelName) continue;
            const result = await checkUserInChannel(userId, channelName);
            if (result.status === 'bot_missing') {
                WARN('[verify-account] bot not in channel, skipping:', channelName, result.reason);
                continue;
            }
            if (result.status === 'not_member') {
                return res.status(400).json({ error: 'Please join all required channels first' });
            }
            if (result.status === 'error') {
                WARN('[verify-account] membership check error, allowing:', channelName, result.reason);
            }
        }

        const verifyTasks = await getTasks('verify', null);
        for (const task of verifyTasks) {
            const channelName = extractChannelUsername(task.url);
            if (!channelName) continue;
            const result = await checkUserInChannel(userId, channelName);
            if (result.status === 'bot_missing') {
                WARN('[verify-account] bot not in channel, skipping:', channelName, result.reason);
                continue;
            }
            if (result.status === 'not_member') {
                return res.status(400).json({ error: 'Please join all required channels first' });
            }
            if (result.status === 'error') {
                WARN('[verify-account] membership check error, allowing:', channelName, result.reason);
            }
        }

        const shouldRewardReferrer = !!(user.referred_by && !user.referral_reward_given && !user.verification_completed);

        await updateUser(userId, {
            verified: true,
            verification_completed: true,
            referral_reward_given: true
        });
        const rewardGram = toNum(APP_CONFIG.VERIFY_REWARD_GRAM || 0.01);
        const rewardKop = toNum(APP_CONFIG.VERIFY_REWARD_KOP || 1000);
        if (rewardGram > 0) await incrementGram(userId, rewardGram);
        if (rewardKop > 0) await incrementKopra(userId, rewardKop);

        if (shouldRewardReferrer) {
            const referrer = await getUser(user.referred_by);
            if (referrer) {
                const sameDevice = !!(user.device_id && referrer.device_id && user.device_id === referrer.device_id);
                if (sameDevice) {
                    WARN('[verify-account] self-referral blocked by device:', {
                        referrer: referrer.id,
                        referred: user.id,
                        device_id: user.device_id
                    });
                } else {
                    const refGram = toNum(APP_CONFIG.REFERRAL_REWARD_GRAM || 0.02);
                    const refKopr = toNum(APP_CONFIG.REFERRAL_REWARD_KOPR || 250);
                    const percent = APP_CONFIG.REFERRAL_TASKS_PERCENTAGE || 10;
                    const today = getUtcDay();
                    const sameDay = referrer.invite_today_day === today;
                    const newInviteCount = sameDay ? toInt(referrer.invite_today_count) + 1 : 1;
                    const curVerified = toInt(referrer.verified_referrals);
                    const curGram = toNum(referrer.referral_gram_earnings);
                    const curKopr = toNum(referrer.referral_kopra_earnings);
                    await updateUser(referrer.id, {
                        verified_referrals: curVerified + 1,
                        referral_gram_earnings: toNum(curGram + refGram),
                        referral_kopra_earnings: toNum(curKopr + refKopr),
                        invite_today_count: newInviteCount,
                        invite_today_day: today
                    });
                    await incrementGram(referrer.id, refGram);
                    await incrementKopra(referrer.id, refKopr);
                    const verifiedName = user.first_name || user.username || 'Friend';
                    sendTelegramMessage(referrer.id, [
                        '✅ <b>Referral Verified!</b>',
                        '',
                        `✅ Your friend (<b>${verifiedName}</b>) is now verified!`,
                        `💰 You have received <b>${refGram}</b> GRAM + <b>${refKopr}</b> KOP!`,
                        `🔥 You'll earn <b>${percent}%</b> commissions.`
                    ].join('\n'), miniAppButton('Check Now')).catch(() => {});
                }
            }
        }

        sendTelegramMessage(userId, [
            '✅ <b>Account Verified!</b>',
            '',
            '🔥 <b>You can now withdraw your earnings.</b>',
            '⚡ Complete tasks and Invite friends to boost your earnings!'
        ].join('\n')).catch(() => {});

        const freshUser = await getUser(userId);
        res.json({
            success: true,
            user: freshUser,
            message: 'Account verified'
        });
    } catch (error) {
        ERR('/api/verify-account', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/claim-promo-code', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const { code } = req.body;
        const promoCheck = checkPromoCooldown(userId);
        if (!promoCheck.allowed) {
            return res.status(429).json({ error: `Please wait ${promoCheck.remaining} seconds before using another promo code` });
        }
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const promo = await getPromoCode(code);
        if (!promo || promo.status !== 'active') {
            return res.status(400).json({ error: 'Invalid promo code' });
        }
        if (toInt(promo.total_uses) >= toInt(promo.max_uses)) {
            return res.status(400).json({ error: 'Promo code expired' });
        }
        if (promo.owner === userId) {
            return res.status(400).json({ error: 'Cannot use your own code' });
        }
        const usedResult = await dbQuery('SELECT * FROM used_promo_codes WHERE user_id = $1 AND code = $2 LIMIT 1', [userId, code]);
        if (usedResult.rows.length > 0) {
            return res.status(400).json({ error: 'Promo code already used' });
        }
        setPromoCooldown(userId);
        await dbQuery('INSERT INTO used_promo_codes (user_id, code, used_at) VALUES ($1, $2, $3)', [userId, code, getCurrentTime()]);
        await incrementPromoUses(code);
        const rewardText = promo.reward || 'Reward';
        const gramMatch = rewardText.match(/([0-9.]+)\s*GRAM/i);
        if (gramMatch) {
            await incrementGram(userId, parseFloat(gramMatch[1]));
        }
        const kopraMatch = rewardText.match(/([0-9.]+)\s*KOPR/i);
        if (kopraMatch) {
            await incrementKopra(userId, parseFloat(kopraMatch[1]));
        }
        const freshUser = await getUser(userId);
        res.json({
            success: true,
            user: freshUser,
            reward: rewardText
        });
    } catch (error) {
        ERR('/api/claim-promo-code', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/tasks/:category', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const category = req.params.category;
        const tasks = await getTasks(category, userId);
        res.json({ success: true, tasks });
    } catch (error) {
        ERR('/api/tasks', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/my-tasks', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const result = await dbQuery('SELECT * FROM tasks WHERE owner = $1 AND category = $2 ORDER BY created_at DESC', [userId, 'community']);
        res.json({ success: true, tasks: result.rows || [] });
    } catch (error) {
        ERR('/api/my-tasks', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/check-payment', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const { memo, amount, taskData } = req.body;
        if (!memo || !amount || !taskData) {
            return res.status(400).json({ error: 'Missing payment data' });
        }
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });

        const isVerify = taskData.category === 'verify' || taskData.type === 'verify' || taskData.verifyTask === true;
        let requiredAmount = 0;
        let total = 0;
        let reward = APP_CONFIG.SOCIAL_TASK_REWARD || 0.001;
        let rewardKopra = APP_CONFIG.TASK_REWARD_KOPR || 100;
        let category = 'community';

        if (isVerify) {
            requiredAmount = APP_CONFIG.VERIFY_TASK_PRICE || 10;
            total = 1000000000;
            reward = 0;
            rewardKopra = 0;
            category = 'verify';
            if (!taskData.name || taskData.name.length < 1 || taskData.name.length > 25) {
                return res.status(400).json({ error: 'Name must be 1-25 characters' });
            }
            if (!taskData.link || !taskData.link.startsWith('https://')) {
                return res.status(400).json({ error: 'Invalid link' });
            }
        } else {
            const parsedTotal = parseInt(taskData.total);
            if (isNaN(parsedTotal) || parsedTotal < 100 || parsedTotal > 5000) {
                return res.status(400).json({ error: 'Total must be between 100 and 5000' });
            }
            total = parsedTotal;
            requiredAmount = (parsedTotal / 100) * (APP_CONFIG.PRICE_PER_100 || 0.20);
            if (!taskData.name || taskData.name.length < 1 || taskData.name.length > 25) {
                return res.status(400).json({ error: 'Name must be 1-25 characters' });
            }
            if (!taskData.link || !taskData.link.startsWith('https://')) {
                return res.status(400).json({ error: 'Invalid link' });
            }
        }

        if (Math.abs(parseFloat(amount) - requiredAmount) > 0.0001) {
            return res.status(400).json({ error: 'Amount mismatch' });
        }

        let txHash = null;
        try {
            const wallet = APP_CONFIG.PAYMENT_WALLET || APP_CONFIG.TON_WALLET_ADDRESS;
            if (!wallet) {
                return res.status(500).json({ error: 'Payment verification not configured' });
            }

            const response = await fetch(`https://toncenter.com/api/v2/getTransactions?address=${wallet}&limit=5`);
            const data = await response.json();
            if (!data.ok) return res.status(500).json({ error: 'API error' });

            const now = Date.now() / 1000;
            const thirtyMinAgo = now - 1800;

            const foundTx = (data.result || []).find(tx => {
                const txTime = tx.utime;
                if (txTime < thirtyMinAgo) return false;
                const txAmount = parseFloat(tx.in_msg?.value) / 1e9 || 0;
                const txMemo = tx.in_msg?.message || '';

                if (Math.abs(txAmount - requiredAmount) > requiredAmount * 0.02) return false;
                if (txMemo && !txMemo.includes(String(userId)) && txMemo !== memo) return false;
                return true;
            });

            if (!foundTx) {
                return res.status(400).json({ error: 'Payment not found (wait 1-2 min and retry)' });
            }

            txHash = foundTx.transaction_id?.hash || foundTx.in_msg?.hash || `tx_${foundTx.utime}_${userId}`;
        } catch (e) {
            return res.status(500).json({ error: 'Failed to verify payment' });
        }

        const usedTxResult = await dbQuery('SELECT memo FROM used_memos WHERE memo = $1 LIMIT 1', [txHash]);
        if (usedTxResult.rows.length > 0) return res.status(400).json({ error: 'This payment already approved!' });

        const taskInsertResult = await dbQuery(
            `INSERT INTO tasks (id, name, url, category, owner, total, total_completed, reward, reward_kopra, verification, status, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
            [memo, taskData.name, taskData.link, category, userId, total, 0, reward, rewardKopra, taskData.verification || false, 'active', getCurrentTime()]
        );
        const newTask = taskInsertResult.rows[0];

        await recordMemo(txHash, userId);

        invalidateTasksCache(category);
        sendNewTaskChatMessage(taskData.name, total).catch(() => {});

        res.json({
            success: true,
            task: newTask
        });
    } catch (error) {
        ERR('/api/check-payment', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/withdraw-gram', authenticate, veryStrictLimiter, async (req, res) => {
    if (!APP_CONFIG.GRAM_WITHDRAW_ENABLED) {
        return res.status(400).json({ error: 'GRAM withdrawals are currently disabled' });
    }
    const userId = req._userId;
    if (withdrawLocks.has(userId)) {
        return res.status(429).json({ error: 'Withdrawal already in progress. Please wait.' });
    }
    withdrawLocks.set(userId, Date.now());
    try {
        const { gramAmount, walletAddress } = req.body;
        const user = await getUser(userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        const now = Date.now();
        const cooldownMs = 1 * 24 * 60 * 60 * 1000;
        if (user.last_withdraw_time && (now - toNum(user.last_withdraw_time)) < cooldownMs) {
            return res.status(400).json({ error: 'You can withdraw one time each 24 hour.' });
        }
        if (!walletAddress || !walletAddress.startsWith('UQ') || walletAddress.length < 20) {
            return res.status(400).json({ error: 'Invalid wallet address. Must start with UQ and be at least 20 characters.' });
        }
        let gram = parseFloat(gramAmount);
        if (isNaN(gram) || gram <= 0) {
            return res.status(400).json({ error: 'Invalid amount' });
        }
        const userBalance = toNum(user.gram_balance);
        const tolerance = toNum(APP_CONFIG.WITHDRAW_BALANCE_TOLERANCE, 0.01);
        if (gram > userBalance) {
            const diff = gram - userBalance;
            const allowedDiff = userBalance * tolerance;
            if (diff <= allowedDiff || diff <= 0.0001) {
                gram = userBalance;
            } else {
                return res.status(400).json({ error: 'Insufficient GRAM balance' });
            }
        }
        const fees = toNum(APP_CONFIG.WITHDRAWAL_FEES);
        const netGram = gram - fees;
        if (netGram <= 0) {
            return res.status(400).json({ error: `Amount must be greater than fees (${fees} GRAM)` });
        }
        if (gram < APP_CONFIG.MINIMUM_WITHDRAW) {
            return res.status(400).json({ error: `Minimum withdrawal: ${APP_CONFIG.MINIMUM_WITHDRAW} GRAM` });
        }
        if (gram > APP_CONFIG.MAXIMUM_WITHDRAW) {
            return res.status(400).json({ error: `Maximum withdrawal: ${APP_CONFIG.MAXIMUM_WITHDRAW} GRAM` });
        }
        if (!user.verified) {
            return res.status(400).json({ error: 'Account not verified' });
        }

        const lockUpdate = await dbQuery(
            'UPDATE users SET gram_balance = $1, last_withdraw_time = $2 WHERE id = $3 AND gram_balance = $4 RETURNING *',
            [userBalance - gram, now, userId, user.gram_balance]
        );

        let lockResult = lockUpdate.rows[0];
        if (!lockResult) {
            return res.status(429).json({ error: 'Please try again later.' });
        }
        invalidateUserCache(userId);

        const isWhitelisted = WITHDRAW_WHITELIST.includes(String(userId));
        let status = 'pending';
        let trackId = 'MANUAL';
        let txHash = null;

        if (isWhitelisted) {
            const oxapay = new OxaPay({
                apiKey: process.env.OXAPAY_API_KEY,
                sandbox: process.env.NODE_ENV !== 'production'
            });
            try {
                const payout = await oxapay.createPayout({
                    toAddress: walletAddress,
                    amount: netGram,
                    currency: 'GRAM',
                    network: 'TON',
                    description: `Withdraw ${netGram} GRAM for user ${userId}`
                });
                if (!payout || !payout.success) {
                    await dbQuery('UPDATE users SET gram_balance = $1, last_withdraw_time = $2 WHERE id = $3', [user.gram_balance, user.last_withdraw_time || 0, userId]);
                    invalidateUserCache(userId);
                    return res.status(500).json({ error: payout?.message || payout?.error || 'Payout failed' });
                }
                trackId = payout?.data?.track_id || payout?.trackId || 'N/A';
                status = 'processing';
                txHash = payout?.data?.tx_hash || payout?.txHash || null;
            } catch (e) {
                await dbQuery('UPDATE users SET gram_balance = $1, last_withdraw_time = $2 WHERE id = $3', [user.gram_balance, user.last_withdraw_time || 0, userId]);
                invalidateUserCache(userId);
                throw e;
            }
        }

        const withdrawal = await createWithdrawal({
            user_id: userId,
            amount: netGram,
            fees: fees,
            gram_amount: netGram,
            wallet: walletAddress,
            status: status,
            timestamp: now,
            tx_id: trackId,
            tx_hash: txHash
        });

        sendTelegramMessage(userId, [
            '⏳ <b>Withdrawal Request Received</b>',
            '',
            `- Amount: <b>${netGram}</b> GRAM`,
            `- Wallet: <code>${shortWallet(walletAddress)}</code>`,
            `- Status: <b>Pending</b>`,
            '',
            '⚡ <b>We\'ll notify you once it\'s processed!</b>'
        ].join('\n')).catch(() => {});

        if (status === 'processing' || status === 'completed') {
            notifyWithdrawalConfirmed(withdrawal).catch(() => {});
        }

        res.json({
            success: true,
            user: lockResult || await getUser(userId),
            withdrawal: withdrawal,
            gramAmount: netGram,
            trackId: trackId,
            status: status,
            txHash: txHash
        });
    } catch (error) {
        ERR('/api/withdraw-gram', userId, req.ip, error);
        res.status(500).json({ error: 'Payouts not available now.' });
    } finally {
        setTimeout(() => withdrawLocks.delete(userId), 3000);
    }
});

app.post('/api/withdraw-kop', authenticate, veryStrictLimiter, async (req, res) => {
    if (!APP_CONFIG.KOP_WITHDRAW_ENABLED) {
        return res.status(400).json({ error: 'KOP withdrawals are currently disabled' });
    }
    const userId = req._userId;
    if (withdrawLocks.has(userId)) {
        return res.status(429).json({ error: 'Withdrawal already in progress. Please wait.' });
    }
    withdrawLocks.set(userId, Date.now());
    try {
        const { kopAmount, walletAddress } = req.body;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (!user.verified) return res.status(400).json({ error: 'Account not verified' });
        const now = Date.now();
        const cooldownMs = 1 * 24 * 60 * 60 * 1000;
        if (user.last_withdraw_time && (now - toNum(user.last_withdraw_time)) < cooldownMs) {
            return res.status(400).json({ error: 'You can withdraw one time each 24 hour.' });
        }
        if (!walletAddress || !walletAddress.startsWith('UQ') || walletAddress.length < 20) {
            return res.status(400).json({ error: 'Invalid wallet address. Must start with UQ and be at least 20 characters.' });
        }
        let kop = parseFloat(kopAmount);
        if (isNaN(kop) || kop <= 0) return res.status(400).json({ error: 'Invalid amount' });
        const userBalance = toNum(user.kopra_balance);
        if (kop > userBalance) return res.status(400).json({ error: 'Insufficient KOP balance' });
        const minKop = (APP_CONFIG.WITHDRAWAL_CONDITIONS && APP_CONFIG.WITHDRAWAL_CONDITIONS.min_kop) || 50000;
        if (kop < 1) return res.status(400).json({ error: 'Minimum withdrawal amount is 1 KOP' });

        const lockUpdate = await dbQuery(
            'UPDATE users SET kopra_balance = $1, last_withdraw_time = $2 WHERE id = $3 AND kopra_balance = $4 RETURNING *',
            [userBalance - kop, now, userId, user.kopra_balance]
        );
        let lockResult = lockUpdate.rows[0];
        if (!lockResult) {
            return res.status(429).json({ error: 'Please try again later.' });
        }
        invalidateUserCache(userId);

        const withdrawal = await createWithdrawal({
            user_id: userId,
            amount: kop,
            fees: 0,
            gram_amount: kop,
            wallet: walletAddress,
            status: 'pending',
            timestamp: now,
            tx_id: 'MANUAL',
            tx_hash: null,
            currency: 'KOP'
        });

        sendTelegramMessage(userId, [
            '📤 <b>KOP Withdrawal Request Received</b>',
            '',
            `Amount: <b>${kop}</b> KOP`,
            `Wallet: <code>${shortWallet(walletAddress)}</code>`,
            `Status: <b>Pending</b>`,
            '',
            '⚡ <b>We\'ll notify you once it\'s processed!</b>'
        ].join('\n')).catch(() => {});

        res.json({
            success: true,
            user: lockResult,
            withdrawal: withdrawal,
            status: 'pending'
        });
    } catch (error) {
        ERR('/api/withdraw-kop', userId, req.ip, error);
        res.status(500).json({ error: 'Payouts not available now.' });
    } finally {
        setTimeout(() => withdrawLocks.delete(userId), 3000);
    }
});

app.post('/api/claim-welcome', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (user.welcome_bonus !== false) {
            return res.status(400).json({ error: 'Welcome bonus already claimed' });
        }
        const amount = toNum(APP_CONFIG.WELCOME_BONUS_KOPR || 1000);
        const lockUpdate = await dbQuery(
            'UPDATE users SET welcome_bonus = true WHERE id = $1 AND welcome_bonus = false RETURNING *',
            [userId]
        );
        const locked = lockUpdate.rows[0];
        if (!locked) {
            return res.status(400).json({ error: 'Welcome bonus already claimed' });
        }
        invalidateUserCache(userId);
        try {
            await incrementKopra(userId, amount);
            await incrementMining(userId, amount);
        } catch (payError) {
            await dbQuery('UPDATE users SET welcome_bonus = false WHERE id = $1', [userId]);
            invalidateUserCache(userId);
            throw payError;
        }
        const freshUser = await getUser(userId);
        res.json({ success: true, user: freshUser, claimed: amount });
    } catch (error) {
        ERR('/api/claim-welcome', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/claim-quest', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const questId = String(req.body?.questId || '');
        const quest = findQuest(questId);
        if (!quest) return res.status(404).json({ error: 'Quest not found' });
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const claims = normalizeClaims(user.claimed_quests);
        if (claims.includes(questId)) {
            return res.status(400).json({ error: 'Quest already claimed' });
        }
        if (quest.type !== 'verify') {
            const chain = APP_CONFIG.QUESTS[quest.type] || [];
            const index = chain.findIndex(item => item.id === questId);
            for (let i = 0; i < index; i++) {
                if (!claims.includes(chain[i].id)) {
                    return res.status(400).json({ error: 'Previous quest is not claimed' });
                }
            }
        }
        const progress = questProgress(user, quest.type);
        if (progress < Number(quest.need || 0)) {
            return res.status(400).json({ error: 'Quest is not complete' });
        }
        const nextClaims = [...claims, questId];
        const oldClaimsStr = user.claimed_quests ? (typeof user.claimed_quests === 'string' ? user.claimed_quests : JSON.stringify(user.claimed_quests)) : '[]';
        const lockUpdate = await dbQuery(
            'UPDATE users SET claimed_quests = $1 WHERE id = $2 AND claimed_quests = $3 RETURNING *',
            [JSON.stringify(nextClaims), userId, oldClaimsStr]
        );
        const locked = lockUpdate.rows[0];
        if (!locked) {
            return res.status(400).json({ error: 'Failed to claim quest' });
        }
        invalidateUserCache(userId);
        try {
            if (quest.kopr > 0) await incrementKopra(userId, Number(quest.kopr));
            if (quest.gram > 0) await incrementGram(userId, Number(quest.gram));
        } catch (payError) {
            const rollbackClaims = user.claimed_quests ? (typeof user.claimed_quests === 'string' ? user.claimed_quests : JSON.stringify(user.claimed_quests)) : '[]';
            await dbQuery('UPDATE users SET claimed_quests = $1 WHERE id = $2', [rollbackClaims, userId]);
            invalidateUserCache(userId);
            throw payError;
        }
        const freshUser = await getUser(userId);
        res.json({ success: true, user: freshUser, questId });
    } catch (error) {
        ERR('/api/claim-quest', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/prepare-share', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const botUsername = (process.env.BOT_USERNAME || 'KOP333BOT').replace('@', '');
        const appShortName = process.env.APP_SHORT_NAME || 'app';
        const promoImage = "https://i.postimg.cc/05S85BLr/IMG-20261202-133716-234.jpg";
        const miniAppUrl = `https://t.me/${botUsername}/${appShortName}?startapp=${userId}`;

        const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/savePreparedInlineMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: userId,
                allow_user_chats: true,
                allow_group_chats: true,
                allow_channel_chats: true,
                result: {
                    type: "photo",
                    id: `share_${userId}_${Date.now()}`,
                    photo_url: promoImage,
                    thumbnail_url: promoImage,
                    photo_width: 1200,
                    photo_height: 675,
                    title: "KOP",
                    description: "Mine. Collect. Level Up. Withdraw!",
                    caption: "🚀 <b>Join and get 1000 $KOP!</b>\n\n⛏️ Mine, Collect and Withdraw\n\n💰 Complete tasks and earn more\n\n🥷 Join me and start mining!",
                    parse_mode: "HTML",
                    reply_markup: {
                        inline_keyboard: [[{ text: "⚡ Start Now", url: miniAppUrl }]]
                    }
                }
            })
        });

        const data = await response.json();
        if (!data.ok) throw new Error(data.description || 'Failed to prepare');
        res.json({ success: true, msg_id: data.result.id });
    } catch (e) {
        ERR('prepare-share error:', e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/claim-reward-ad', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const last = toNum(user.last_reward_ad);
        const now = Date.now();
        if (now - last < 5 * 60 * 1000) {
            const remaining = Math.ceil((5 * 60 * 1000 - (now - last)) / 1000);
            return res.status(400).json({ error: `Wait ${remaining}s` });
        }

        const today = new Date().toISOString().slice(0, 10);
        let currentCount = toInt(user.reward_ad_count);
        if (user.reward_ad_day !== today) {
            currentCount = 0;
        }
        const dailyLimit = Number(APP_CONFIG.REWARD_AD_DAILY_LIMIT || 20);
        if (currentCount >= dailyLimit) {
            return res.status(400).json({ error: `Daily limit reached (${dailyLimit})` });
        }

        await incrementKopra(userId, 10);
        await incrementGram(userId, 0.0005);
        await updateUser(userId, {
            last_reward_ad: now,
            reward_ad_count: currentCount + 1,
            reward_ad_day: today
        });
        const fresh = await getUser(userId);
        res.json({ success: true, user: fresh });
    } catch (e) {
        ERR('claim-reward-ad', e);
        res.status(500).json({ error: e.message });
    }
});

function getUtcDay() {
    return new Date().toISOString().slice(0, 10);
}

app.post('/api/daily-checkin', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const today = getUtcDay();
        if (user.daily_checkin_day === today) return res.status(400).json({ error: 'Already claimed today' });
        const lockUpdate = await dbQuery(
            'UPDATE users SET daily_checkin_day = $1 WHERE id = $2 AND (daily_checkin_day IS DISTINCT FROM $1) RETURNING *',
            [today, userId]
        );
        if (!lockUpdate.rows[0]) return res.status(400).json({ error: 'Already claimed today' });
        invalidateUserCache(userId);
        try {
            await incrementKopra(userId, APP_CONFIG.DAILY_CHECKIN_KOP || 100);
            await incrementGram(userId, APP_CONFIG.DAILY_CHECKIN_GRAM || 0.002);
        } catch (e) {
            await dbQuery('UPDATE users SET daily_checkin_day = $1 WHERE id = $2', [user.daily_checkin_day, userId]);
            invalidateUserCache(userId);
            throw e;
        }
        const fresh = await getUser(userId);
        res.json({ success: true, user: fresh });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/watch-ads2', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const today = getUtcDay();
        let count = user.ads2_day === today ? toInt(user.ads2_count) : 0;
        if (count >= 3) return res.status(400).json({ error: 'Daily limit reached' });
        count += 1;
        await updateUser(userId, { ads2_count: count, ads2_day: today });
        const fresh = await getUser(userId);
        res.json({ success: true, user: fresh, count });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/claim-invite-daily', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const today = getUtcDay();
        const count = user.invite_today_day === today ? toInt(user.invite_today_count) : 0;
        if (count < 3) return res.status(400).json({ error: 'Need 3 invites today' });
        if (user.invite_claimed_day === today) return res.status(400).json({ error: 'Already claimed' });
        await updateUser(userId, { invite_claimed_day: today });
        await incrementKopra(userId, APP_CONFIG.INVITE_DAILY_KOP || 500);
        await incrementGram(userId, APP_CONFIG.INVITE_DAILY_GRAM || 0.002);
        const fresh = await getUser(userId);
        res.json({ success: true, user: fresh });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/claim-news', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const today = getUtcDay();
        if (user.news_claimed_day === today) return res.status(400).json({ error: 'Already claimed today' });
        const check = await checkUserInChannel(userId, 'Kopr_news');
        if (check.status !== 'member') return res.status(400).json({ error: 'Must join the channel first' });
        await updateUser(userId, { news_claimed_day: today });
        await incrementKopra(userId, APP_CONFIG.NEWS_KOP || 100);
        await incrementGram(userId, APP_CONFIG.NEWS_GRAM || 0.001);
        const fresh = await getUser(userId);
        res.json({ success: true, user: fresh });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/claim-ads2', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const today = getUtcDay();
        const count = user.ads2_day === today ? toInt(user.ads2_count) : 0;
        if (count < 3) return res.status(400).json({ error: 'Need 3 ads' });
        if (user.ads2_claimed_day === today) return res.status(400).json({ error: 'Already claimed' });
        await updateUser(userId, { ads2_claimed_day: today });
        await incrementKopra(userId, APP_CONFIG.ADS2_KOP || 250);
        await incrementGram(userId, APP_CONFIG.ADS2_GRAM || 0.002);
        const fresh = await getUser(userId);
        res.json({ success: true, user: fresh });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/verify-boc-payment', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const { boc, amount, memo, type, taskData } = req.body;
        if (!boc || !amount) {
            return res.status(400).json({ error: 'Missing payment data' });
        }
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });

        const bocHash = crypto.createHash('sha256').update(boc).digest('hex').slice(0, 32);
        const usedResult = await dbQuery('SELECT memo FROM used_memos WHERE memo = $1 LIMIT 1', [bocHash]);
        if (usedResult.rows.length > 0) {
            return res.status(400).json({ error: 'Payment already used' });
        }

        if (type === 'presale') {
            const kopAmount = Math.floor(amount / 0.0001);
            await dbQuery(
                `INSERT INTO presale_purchases (user_id, amount_gram, amount_kop, boc_hash, created_at) VALUES ($1, $2, $3, $4, $5)`,
                [userId, amount, kopAmount, bocHash, Date.now()]
            );
            await recordMemo(bocHash, userId);
            await incrementKopra(userId, kopAmount);

            sendTelegramMessage('1891231976', `💰 <b>New Purchase</b>\n\n👤 User: ${userId}\n💵 Amount: ${amount} GRAM\n🪙 Tokens: ${kopAmount} KOP`).catch(() => {});
            
            const fresh = await getUser(userId);
            return res.json({ success: true, user: fresh, kop: kopAmount });
        }

        if (type === 'community_task' || type === 'verify_task') {
            if (!taskData || !taskData.name || !taskData.link) {
                return res.status(400).json({ error: 'Missing task data' });
            }
            const isVerify = type === 'verify_task';
            const category = isVerify ? 'verify' : 'community';
            const total = isVerify ? 1000000000 : parseInt(taskData.total) || 100;
            const reward = isVerify ? 0 : (APP_CONFIG.SOCIAL_TASK_REWARD || 0.001);
            const rewardKopra = isVerify ? 0 : (APP_CONFIG.TASK_REWARD_KOPR || 100);
            const taskId = memo || ('task_' + Date.now() + '_' + userId);

            const taskInsertResult = await dbQuery(
                `INSERT INTO tasks (id, name, url, category, owner, total, total_completed, reward, reward_kopra, verification, status, created_at)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
                [taskId, taskData.name, taskData.link, category, userId, total, 0, reward, rewardKopra, taskData.verification || false, 'active', getCurrentTime()]
            );
            const newTask = taskInsertResult.rows[0];

            await recordMemo(bocHash, userId);
            invalidateTasksCache(category);
            sendNewTaskChatMessage(taskData.name, total).catch(() => {});

            return res.json({ success: true, task: newTask });
        }

        const fresh = await getUser(userId);
        res.json({ success: true, user: fresh });
    } catch (e) {
        ERR('/api/verify-boc-payment', req._userId, req.ip, e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/claim-name-kop', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const today = getUtcDay();
        if (user.name_kop_claimed_day === today) {
            return res.status(400).json({ error: 'Already claimed today' });
        }
        const first = String(req.body?.first_name || '').trim().toUpperCase();
        const last = String(req.body?.last_name || '').trim().toUpperCase();
        const full = (first + ' ' + last).replace(/\s+/g, ' ');
        const hasKop = full.includes('$KOP');
        if (!hasKop) {
            return res.status(400).json({ error: 'Please add $KOP to your first or last name' });
        }
        const lockUpdate = await dbQuery(
            'UPDATE users SET name_kop_claimed_day = $1 WHERE id = $2 AND (name_kop_claimed_day IS DISTINCT FROM $1) RETURNING *',
            [today, userId]
        );
        if (!lockUpdate.rows[0]) {
            return res.status(400).json({ error: 'Already claimed today' });
        }
        invalidateUserCache(userId);
        try {
            await incrementKopra(userId, 500);
            await incrementGram(userId, 0.002);
        } catch (e) {
            await dbQuery('UPDATE users SET name_kop_claimed_day = $1 WHERE id = $2', [user.name_kop_claimed_day, userId]);
            invalidateUserCache(userId);
            throw e;
        }
        const fresh = await getUser(userId);
        res.json({ success: true, user: fresh });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

let lastBroadcastDay = null;

async function sendDailyResetBroadcast() {
    LOG('📢 Sending daily reset broadcast...');
    const text = [
        '<tg-emoji emoji-id="5865994057167146921">🗓</tg-emoji> <b>Daily tasks have been reset</b>',
        '',
        '<tg-emoji emoji-id="5922446600499632269">⛏️</tg-emoji> <b>Complete it to earn rewards!</b>'
    ].join('\n');
    let offset = 0;
    const pageSize = 1000;
    let sent = 0, failed = 0;
    while (true) {
        const result = await dbQuery(
            "SELECT id FROM users WHERE state = 'active' ORDER BY id LIMIT $1 OFFSET $2",
            [pageSize, offset]
        );
        const users = result.rows || [];
        if (users.length === 0) break;
        for (const u of users) {
            const ok = await sendTelegramMessage(u.id, text, miniAppButton('Complete Now')).catch(() => false);
            if (ok) sent++; else failed++;
            await new Promise(r => setTimeout(r, 40));
        }
        if (users.length < pageSize) break;
        offset += pageSize;
    }
    LOG(`✅ Daily broadcast done: sent=${sent}, failed=${failed}`);
}

async function checkAndSendDailyBroadcast() {
    const now = new Date();
    const utcDay = now.toISOString().slice(0, 10);
    const utcHour = now.getUTCHours();
    const utcMinute = now.getUTCMinutes();
    if (utcHour !== 0 || utcMinute > 30) return;
    if (lastBroadcastDay === utcDay) return;
    try {
        const res = await dbQuery(
            "SELECT value FROM app_state WHERE key = 'last_daily_broadcast' LIMIT 1"
        );
        if (res.rows[0]?.value === utcDay) {
            lastBroadcastDay = utcDay;
            return;
        }
        await dbQuery(
            "INSERT INTO app_state (key, value) VALUES ('last_daily_broadcast', $1) ON CONFLICT (key) DO UPDATE SET value = $1",
            [utcDay]
        );
        lastBroadcastDay = utcDay;
        await sendDailyResetBroadcast();
    } catch (e) {
        ERR('daily broadcast check error:', e.message);
    }
}

app.get('/tonconnect-manifest.json', (req, res) => {
    res.json({
        url: 'https://p-drop-production.up.railway.app',
        name: 'KOP MINER',
        iconUrl: 'https://i.postimg.cc/jjbjLqdc/KOPRA-logo-under-50KB.png'
    });
});

app.post('/api/presale-history', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const result = await dbQuery(
            'SELECT amount_gram, amount_kop, created_at FROM presale_purchases WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20',
            [userId]
        );
        res.json({ success: true, history: result.rows || [] });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/save-wallet', authenticate, async (req, res) => {
    const { wallet } = req.body;
    const user = await updateUser(req._userId, { wallet_address: wallet || null });
    res.json({ success: true, user });
});

setInterval(checkAndSendDailyBroadcast, 60 * 1000);
checkAndSendDailyBroadcast();

const PORT = process.env.PORT || 8080;
const server = app.listen(PORT, '0.0.0.0', () => {
    LOG(`PIRATES DROP server running on port ${PORT}`);
});
server.on('error', (error) => {
    ERR('Server error:', error);
});
process.on('SIGTERM', () => {
    server.close(() => {
        process.exit(0);
    });
});
