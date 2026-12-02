const express = require('express');
const crypto = require('crypto');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();
const app = express();
app.use(cors({
    origin: true,
    credentials: true
}));
app.use(express.json());

const ipAccounts = new Map();
const ipRequests = new Map();
const bannedIps = new Set();

function trackIp(ip, userId) {
    if (!ip || bannedIps.has(ip)) return;
    if (!ipAccounts.has(ip)) ipAccounts.set(ip, new Set());
    ipAccounts.get(ip).add(userId);
    if (ipAccounts.get(ip).size > 5) {
        bannedIps.add(ip);
        console.error('IP banned for multi-account:', ip);
    }
}

function trackRequest(ip) {
    if (!ip || bannedIps.has(ip)) return false;
    const now = Date.now();
    if (!ipRequests.has(ip)) ipRequests.set(ip, []);
    const arr = ipRequests.get(ip).filter(t => now - t < 60000);
    arr.push(now);
    ipRequests.set(ip, arr);
    if (arr.length > 120) {
        bannedIps.add(ip);
        console.error('IP banned for request flood:', ip);
        return false;
    }
    return true;
}

app.use((req, res, next) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    if (bannedIps.has(ip)) return res.status(403).json({ error: 'Access denied' });
    if (!trackRequest(ip)) return res.status(429).json({ error: 'Too many requests' });
    req._clientIp = ip;
    next();
});

app.use(cookieParser());
app.set('trust proxy', 1);
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
const JWT_SECRET = process.env.JWT_SECRET || 'pirates-secret-key-change-in-production';
const BOT_TOKEN = process.env.BOT_TOKEN;
function verifyTelegramInitData(initData) {
    try {
        if (!BOT_TOKEN || !initData || typeof initData !== 'string') return false;
        const params = new URLSearchParams(initData);
        const hash = params.get('hash');
        if (!hash) return false;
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
    REFERRAL_REWARD_GRAM: 0.02,
    REFERRAL_REWARD_KOPR: 250,
    REFERRAL_TASKS_PERCENTAGE: 10,
    MIN_CLAIM_GRAM: 0.001,
    SOCIAL_TASK_REWARD: 0.001,
    TASK_REWARD_KOPR: 100,
    PRICE_PER_100: 0.20,
    VERIFY_TASK_PRICE: 10,
    MINING_DAILY_RATE: 0.05,
    MINING_BASE_DAILY: 0,
    MIN_CLAIM_MINING_KOPR: 1,
    WELCOME_BONUS_KOPR: 1000,
    KOPR_USD_PRICE: 0.001,
    GRAM_USD_PRICE: 0.95,
    TASK_VERIFICATION_DELAY: 10,
    MINIMUM_WITHDRAW: 0.10,
    MAXIMUM_WITHDRAW: 100,
    WITHDRAWAL_FEES: 0.01,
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
        { id: 'task_join_news', title: 'KOP News', description: '', url: 'https://t.me/kopr_news', icon: 'fa-users', reward: 0 },
        { id: 'task_join_payouts', title: 'KOP Payouts', description: '', url: 'https://t.me/kopr_payo', icon: 'fa-money-bill-wave', reward: 0 },
        { id: 'task_join_chat', title: 'KOP Chat', description: '', url: 'https://t.me/kopr_chat', icon: 'fa-wallet', reward: 0 },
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
    if (!user || user.welcome_bonus === false) return 0;
    const balance = user.kopra_balance || 0;
    const rate = APP_CONFIG.MINING_DAILY_RATE || 0.05;
    const daily = balance * rate;
    const last = user.mining_last_claim || user.created_at || Date.now();
    const elapsedDays = Math.max(0, (Date.now() - last) / 86400000);
    return daily * elapsedDays;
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
    if (type === 'tasks') return Number(user.total_tasks_completed || 0);
    if (type === 'earn') return Number(user.kopra_balance || 0);
    if (type === 'invite') return Number(user.total_referrals || 0);
    return 0;
}
const withdrawLocks = new Map();
const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 200,
    message: { error: 'Too many requests' },
    standardHeaders: true,
    legacyHeaders: false
});
const strictLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: { error: 'Too many requests' },
    standardHeaders: true,
    legacyHeaders: false
});
const veryStrictLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5,
    message: { error: 'Too many requests' },
    standardHeaders: true,
    legacyHeaders: false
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
        const user = await getUser(decoded.userId);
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
const promoCooldowns = new Map();
function checkPromoCooldown(userId) {
    const now = Date.now();
    const last = promoCooldowns.get(userId);
    if (last && (now - last) < 30000) {
        return { allowed: false, remaining: Math.ceil((30000 - (now - last)) / 1000) };
    }
    return { allowed: true };
}
function setPromoCooldown(userId) {
    promoCooldowns.set(userId, Date.now());
}
async function getUser(userId) {
    const { data, error } = await supabase.from('users').select('*').eq('id', userId).single();
    if (error) return null;
    return data;
}
async function updateUser(userId, updates) {
    const { data, error } = await supabase.from('users').update(updates).eq('id', userId).select().single();
    if (error) throw error;
    return data;
}
async function incrementGram(userId, amount) {
    try {
        const { data, error } = await supabase.rpc('increment_gram', { user_id: userId, amount: amount });
        if (error) throw error;
        return data;
    } catch (e) {
        const user = await getUser(userId);
        if (!user) return null;
        await updateUser(userId, { gram_balance: (user.gram_balance || 0) + amount });
        return true;
    }
}
async function incrementKopra(userId, amount) {
    try {
        const { data, error } = await supabase.rpc('increment_kopra', { user_id: userId, amount: amount });
        if (error) throw error;
        return data;
    } catch (e) {
        const user = await getUser(userId);
        if (!user) return null;
        await updateUser(userId, { kopra_balance: (user.kopra_balance || 0) + amount });
        return true;
    }
}
async function incrementPromoUses(code) {
    const { data: promo } = await supabase.from('promo_codes').select('*').eq('code', code).single();
    if (promo) {
        await supabase.from('promo_codes').update({ total_uses: (promo.total_uses || 0) + 1 }).eq('code', code);
    }
}
async function getActivePromoCodes(userId) {
    const { data } = await supabase.from('promo_codes').select('*').eq('status', 'active').order('created_at', { ascending: false });
    return data || [];
}
async function getPromoCode(code) {
    const { data } = await supabase.from('promo_codes').select('*').eq('code', code).single();
    return data;
}
async function checkUserInChannel(userId, chatId) {
    try {
        if (!BOT_TOKEN) return false;
        const cleanChatId = chatId.startsWith('@') ? chatId : `@${chatId}`;
        const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getChatMember?chat_id=${encodeURIComponent(cleanChatId)}&user_id=${userId}`);
        const data = await response.json();
        if (!data.ok) return false;
        const status = data.result?.status;
        return ['creator', 'administrator', 'member', 'restricted'].includes(status);
    } catch (e) {
        return false;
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
async function getTasks(category, userId) {
    const { data, error } = await supabase.from('tasks').select('*').eq('category', category).eq('status', 'active').order('created_at', { ascending: true });
    if (error) throw error;
    let tasks = data || [];
    if (category !== 'verify') {
        tasks = tasks.filter(t => (t.total_completed || 0) < (t.total || 0));
    }
    if (userId) {
        const { data: completed } = await supabase.from('user_completed_tasks').select('task_id').eq('user_id', userId);
        const completedIds = new Set((completed || []).map(c => c.task_id));
        tasks = tasks.filter(t => !completedIds.has(t.id));
    }
    return tasks;
}
async function getCompletedTasks(userId) {
    const { data } = await supabase.from('user_completed_tasks').select('task_id').eq('user_id', userId);
    return new Set((data || []).map(c => c.task_id));
}
async function createWithdrawal(data) {
    const { data: result, error } = await supabase.from('withdrawals').insert([data]).select().single();
    if (error) throw error;
    return result;
}
async function isMemoUsed(memo) {
    const { data } = await supabase.from('used_memos').select('memo').eq('memo', memo).maybeSingle();
    return !!data;
}
async function recordMemo(memo, userId) {
    await supabase.from('used_memos').insert([{ memo, user_id: userId, created_at: getCurrentTime() }]);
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
        const url = `${this.baseUrl} ${endpoint}`;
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
async function checkPendingWithdrawals() {
    try {
        const { data: withdrawals, error } = await supabase
            .from('withdrawals')
            .select('*')
            .in('status', ['pending', 'processing'])
            .limit(50);
        if (error) return;
        if (!withdrawals || withdrawals.length === 0) return;
        const oxapay = new OxaPay({
            apiKey: process.env.OXAPAY_API_KEY,
            sandbox: process.env.NODE_ENV !== 'production'
        });
        for (const w of withdrawals) {
            try {
                if (!w.tx_id) continue;
                const result = await oxapay.getPayoutStatus(w.tx_id);
                const status = result?.data?.status || result?.status;
                if (status && status !== w.status) {
                    await supabase.from('withdrawals').update({ status: status }).eq('id', w.id);
                }
            } catch (e) {}
        }
    } catch (e) {}
}
setInterval(checkPendingWithdrawals, 5 * 60 * 1000);
app.post('/api/auth', async (req, res) => {
    try {
        const { user: _tgUser, deviceId, referredBy, initData } = req.body;
        let telegramUser = _tgUser || null;
        if (initData) {
            if (!verifyTelegramInitData(initData)) {
                console.error('/api/auth', _tgUser?.id, req.ip, new Error('Invalid initData'));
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
            console.error('/api/auth', _tgUser?.id, req.ip, new Error('Missing initData'));
            return res.status(401).json({ error: 'Telegram authentication required' });
        }
        if (!telegramUser || !telegramUser.id) {
            return res.status(400).json({ error: 'Invalid user data' });
        }
        let existingUser = await getUser(telegramUser.id);
        if (!existingUser) {
            if (deviceId) {
                const { data: deviceUsers } = await supabase
                    .from('users')
                    .select('id')
                    .eq('device_id', deviceId)
                    .limit(1);
                if (deviceUsers && deviceUsers.length > 0) {
                    return res.status(403).json({ error: 'Device already registered', banned: true });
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
                state: 'active',
                created_at: getCurrentTime()
            };
            const { data, error } = await supabase.from('users').insert([newUser]).select().single();
            if (error) throw error;
            existingUser = data;
            if (referredBy) {
                const referrer = await getUser(referredBy);
                if (referrer) {
                    await updateUser(referredBy, { total_referrals: (referrer.total_referrals || 0) + 1 });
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
        trackIp(req._clientIp || req.ip, telegramUser.id);
        if (user.state === 'ban') {
            console.error('/api/auth', telegramUser.id, req.ip, new Error('Account banned'));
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
    } catch (error) {
        console.error('/api/auth', req.body?.userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/refresh', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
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
        console.error('/api/refresh', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/get-user', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const { data: withdrawals } = await supabase.from('withdrawals').select('*').eq('user_id', userId).order('timestamp', { ascending: false }).limit(10);
        const completedTasks = await getCompletedTasks(userId);
        res.json({
            success: true,
            user,
            withdrawals: withdrawals || [],
            completedTasks: Array.from(completedTasks),
            miningPending: getMiningPending(user)
        });
    } catch (error) {
        console.error('/api/get-user', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/check-membership', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const { channel } = req.body;
        const isMember = await checkUserInChannel(userId, channel);
        res.json({ isMember });
    } catch (error) {
        console.error('/api/check-membership', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/check-bot-admin', authenticate, async (req, res) => {
    try {
        const { channel } = req.body;
        const isAdmin = await checkBotIsAdminInChannel(channel);
        res.json({ isAdmin });
    } catch (error) {
        console.error('/api/check-bot-admin', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/mining-info', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const pending = getMiningPending(user);
        const kopraBalance = user.kopra_balance || 0;
        res.json({
            success: true,
            kopraBalance: kopraBalance,
            pending: pending,
            dailyReward: kopraBalance * (APP_CONFIG.MINING_DAILY_RATE || 0.05),
            dailyRate: APP_CONFIG.MINING_DAILY_RATE || 0.05,
            canClaim: pending >= (APP_CONFIG.MIN_CLAIM_MINING_KOPR || 1),
            minClaim: APP_CONFIG.MIN_CLAIM_MINING_KOPR || 1,
            lastClaim: user.mining_last_claim || null,
            serverTime: Date.now()
        });
    } catch (error) {
        console.error('/api/mining-info', req._userId, req.ip, error);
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
        const claimAmount = Math.floor(pending * 10000) / 10000;
        if (claimAmount < minClaim) {
            return res.status(400).json({ error: `Minimum claim: ${minClaim} KOPR` });
        }
        const { data: locked } = await supabase
            .from('users')
            .update({ mining_last_claim: getCurrentTime() })
            .eq('id', userId)
            .eq('mining_last_claim', user.mining_last_claim)
            .select()
            .single();
        if (!locked) {
            await updateUser(userId, { mining_last_claim: getCurrentTime() });
        }
        await incrementKopra(userId, claimAmount);
        const freshUser = await getUser(userId);
        res.json({
            success: true,
            user: freshUser,
            claimed: claimAmount
        });
    } catch (error) {
        console.error('/api/claim-mining', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/complete-task', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const rawTaskId = req.body?.taskId;
        const taskId = String(rawTaskId || '').trim();
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const specialTask = APP_CONFIG.SPECIAL_TASKS.find(t => t.id === taskId);
        if (specialTask) {
            const completed = user.completed_special_tasks || [];
            if (completed.includes(specialTask.id)) {
                return res.status(400).json({ error: 'Task already completed' });
            }
            if (specialTask.url && specialTask.url.includes('t.me/')) {
                const chatId = specialTask.url.split('t.me/')[1].split('/')[0].split('?')[0];
                const botIsAdmin = await checkBotIsAdminInChannel(chatId);
                if (botIsAdmin) {
                    const isMember = await checkUserInChannel(userId, chatId);
                    if (!isMember) {
                        return res.status(400).json({ error: 'Not a member of the channel' });
                    }
                }
            }
            const updatedCompleted = [...completed, specialTask.id];
            await updateUser(userId, {
                completed_special_tasks: updatedCompleted,
                total_tasks_completed: (user.total_tasks_completed || 0) + 1,
                task_count: (user.task_count || 0) + 1
            });
            const freshUser = await getUser(userId);
            return res.json({
                success: true,
                user: freshUser,
                reward: 0,
                kopraReward: 0
            });
        }
        const { data: task } = await supabase.from('tasks').select('*').eq('id', taskId).single();
        if (!task) return res.status(404).json({ error: 'Task not found' });
        const completedTasks = await getCompletedTasks(userId);
        if (completedTasks.has(taskId)) {
            return res.status(400).json({ error: 'Task already completed' });
        }
        if (task.category !== 'verify' && (task.total_completed || 0) >= (task.total || 0)) {
            return res.status(400).json({ error: 'Task is full' });
        }
        if (task.url && task.url.includes('t.me/')) {
            const match = task.url.match(/t\.me\/([^\/\?]+)/);
            if (match) {
                const chatId = match[1];
                const botIsAdmin = await checkBotIsAdminInChannel(chatId);
                if (botIsAdmin) {
                    const isMember = await checkUserInChannel(userId, chatId);
                    if (!isMember) {
                        return res.status(400).json({ error: 'You have not joined the channel yet' });
                    }
                }
            }
        }
        let rewardGram = 0;
        let rewardKopra = 0;
        if (task.category !== 'verify') {
            rewardGram = task.reward || APP_CONFIG.SOCIAL_TASK_REWARD || 0.001;
            rewardKopra = task.reward_kopra || APP_CONFIG.TASK_REWARD_KOPR || 100;
        }
        await supabase.from('user_completed_tasks').insert([{
            user_id: userId,
            task_id: taskId,
            completed_at: getCurrentTime()
        }]);
        if (task.category !== 'verify') {
            await supabase.from('tasks').update({ total_completed: (task.total_completed || 0) + 1 }).eq('id', taskId);
        }
        if (rewardGram > 0) {
            await incrementGram(userId, rewardGram);
        }
        if (rewardKopra > 0) {
            await incrementKopra(userId, rewardKopra);
        }
        await updateUser(userId, {
            total_tasks_completed: (user.total_tasks_completed || 0) + 1,
            task_count: (user.task_count || 0) + 1
        });
        if (rewardGram > 0 && user.referred_by) {
            const referrer = await getUser(user.referred_by);
            if (referrer) {
                const commission = rewardGram * ((APP_CONFIG.REFERRAL_TASKS_PERCENTAGE || 15) / 100);
                if (commission > 0) {
                    await incrementGram(referrer.id, commission);
                    await updateUser(referrer.id, { referral_gram_earnings: (referrer.referral_gram_earnings || 0) + commission });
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
        console.error('/api/complete-task', req._userId, req.ip, error);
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
        for (const task of APP_CONFIG.SPECIAL_TASKS) {
            if (task.url && task.url.includes('t.me/')) {
                const chatId = task.url.split('t.me/')[1].split('/')[0].split('?')[0];
                const botIsAdmin = await checkBotIsAdminInChannel(chatId);
                if (botIsAdmin) {
                    const isMember = await checkUserInChannel(userId, chatId);
                    if (!isMember) {
                        return res.status(400).json({ error: 'Please join all required channels first' });
                    }
                }
            }
        }
        const verifyTasks = await getTasks('verify', null);
        for (const task of verifyTasks) {
            if (task.url && task.url.includes('t.me/')) {
                const match = task.url.match(/t\.me\/([^\/\?]+)/);
                if (match) {
                    const chatId = match[1];
                    const botIsAdmin = await checkBotIsAdminInChannel(chatId);
                    if (botIsAdmin) {
                        const isMember = await checkUserInChannel(userId, chatId);
                        if (!isMember) {
                            return res.status(400).json({ error: 'Please join all required channels first' });
                        }
                    }
                }
            }
        }
        const shouldRewardReferrer = !!(user.referred_by && !user.referral_reward_given);
        await updateUser(userId, {
            verified: true,
            verification_completed: true,
            referral_reward_given: true
        });
        if (shouldRewardReferrer) {
            const referrer = await getUser(user.referred_by);
            if (referrer) {
                await incrementGram(referrer.id, APP_CONFIG.REFERRAL_REWARD_GRAM || 0.01);
                await incrementKopra(referrer.id, APP_CONFIG.REFERRAL_REWARD_KOPR || 500);
                await updateUser(referrer.id, {
                    verified_referrals: (referrer.verified_referrals || 0) + 1,
                    referral_gram_earnings: (referrer.referral_gram_earnings || 0) + (APP_CONFIG.REFERRAL_REWARD_GRAM || 0.01),
                    referral_kopra_earnings: (referrer.referral_kopra_earnings || 0) + (APP_CONFIG.REFERRAL_REWARD_KOPR || 500)
                });
            }
        }
        const freshUser = await getUser(userId);
        res.json({
            success: true,
            user: freshUser,
            message: 'Account verified'
        });
    } catch (error) {
        console.error('/api/verify-account', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/claim-referral-earnings', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const gramEarnings = user.referral_gram_earnings || 0;
        const kopraEarnings = user.referral_kopra_earnings || 0;
        if (gramEarnings < (APP_CONFIG.MIN_CLAIM_GRAM || 0.001) && kopraEarnings < 1) {
            return res.status(400).json({ error: 'Minimum claim not reached' });
        }
        const { data: locked } = await supabase
            .from('users')
            .update({ referral_gram_earnings: 0, referral_kopra_earnings: 0 })
            .eq('id', userId)
            .eq('referral_gram_earnings', gramEarnings)
            .eq('referral_kopra_earnings', kopraEarnings)
            .select()
            .single();
        if (!locked) {
            return res.status(429).json({ error: 'Please try again later' });
        }
        if (gramEarnings > 0) {
            await incrementGram(userId, gramEarnings);
        }
        if (kopraEarnings > 0) {
            await incrementKopra(userId, kopraEarnings);
        }
        const freshUser = await getUser(userId);
        res.json({
            success: true,
            user: freshUser,
            claimed: gramEarnings,
            claimedKopra: kopraEarnings
        });
    } catch (error) {
        console.error('/api/claim-referral-earnings', req._userId, req.ip, error);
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
        if ((promo.total_uses || 0) >= promo.max_uses) {
            return res.status(400).json({ error: 'Promo code expired' });
        }
        if (promo.owner === userId) {
            return res.status(400).json({ error: 'Cannot use your own code' });
        }
        const { data: usedData } = await supabase
            .from('used_promo_codes')
            .select('*')
            .eq('user_id', userId)
            .eq('code', code)
            .maybeSingle();
        if (usedData) {
            return res.status(400).json({ error: 'Promo code already used' });
        }
        setPromoCooldown(userId);
        await supabase.from('used_promo_codes').insert([{
            user_id: userId,
            code: code,
            used_at: getCurrentTime()
        }]);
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
        console.error('/api/claim-promo-code', req._userId, req.ip, error);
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
        console.error('/api/tasks', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/my-tasks', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const { data: tasks } = await supabase
            .from('tasks')
            .select('*')
            .eq('owner', userId)
            .eq('category', 'community')
            .order('created_at', { ascending: false });
        res.json({ success: true, tasks: tasks || [] });
    } catch (error) {
        console.error('/api/my-tasks', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/delete-task', authenticate, strictLimiter, async (req, res) => {
    try {
        const userId = req._userId;
        const { taskId } = req.body;
        const { data: task } = await supabase.from('tasks').select('*').eq('id', taskId).single();
        if (!task) return res.status(404).json({ error: 'Task not found' });
        if (task.owner !== userId) {
            return res.status(403).json({ error: 'Not your task' });
        }
        await supabase.from('tasks').delete().eq('id', taskId);
        res.json({ success: true });
    } catch (error) {
        console.error('/api/delete-task', req._userId, req.ip, error);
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
        if (await isMemoUsed(memo)) {
            return res.status(400).json({ error: 'Memo already used' });
        }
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
            if (!taskData.name || taskData.name.length < 5 || taskData.name.length > 20) {
                return res.status(400).json({ error: 'Name must be 5-20 characters' });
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
            if (!taskData.name || taskData.name.length < 5 || taskData.name.length > 20) {
                return res.status(400).json({ error: 'Name must be 5-20 characters' });
            }
            if (!taskData.link || !taskData.link.startsWith('https://')) {
                return res.status(400).json({ error: 'Invalid link' });
            }
        }
        if (Math.abs(parseFloat(amount) - requiredAmount) > 0.0001) {
            return res.status(400).json({ error: 'Amount mismatch' });
        }
        let isMember = false;
        try {
            if (!BOT_TOKEN) {
                return res.status(500).json({ error: 'Payment verification not configured' });
            }
            const wallet = APP_CONFIG.PAYMENT_WALLET || APP_CONFIG.TON_WALLET_ADDRESS;
            const response = await fetch(`https://api.tonconsole.com/api/transactions?address=${wallet}&limit=50`);
            const data = await response.json();
            const transactions = data?.transactions || data?.data || [];
            for (const tx of transactions) {
                const txMemo = tx.memo || tx.comment || tx.message || '';
                const txAmount = parseFloat(tx.amount || tx.value || 0) / 1e9;
                if (txMemo === memo && Math.abs(txAmount - requiredAmount) < 0.001) {
                    isMember = true;
                    break;
                }
            }
        } catch (e) {
            return res.status(500).json({ error: 'Failed to verify payment' });
        }
        if (!isMember) {
            const testMode = process.env.PAYMENT_TEST_MODE === 'true';
            if (!testMode) {
                return res.status(400).json({ error: 'Payment not found. Please send the payment first.' });
            }
        }
        await recordMemo(memo, userId);
        const { data: newTask, error: taskError } = await supabase.from('tasks').insert([{
            id: memo,
            name: taskData.name,
            url: taskData.link,
            category: category,
            owner: userId,
            total: total,
            total_completed: 0,
            reward: reward,
            reward_kopra: rewardKopra,
            verification: taskData.verification || false,
            status: 'active',
            created_at: getCurrentTime()
        }]).select().single();
        if (taskError) throw taskError;
        res.json({
            success: true,
            task: newTask
        });
    } catch (error) {
        console.error('/api/check-payment', req._userId, req.ip, error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/withdraw-gram', authenticate, veryStrictLimiter, async (req, res) => {
    const userId = req._userId;
    if (withdrawLocks.has(userId)) {
        console.error('/api/withdraw-gram', userId, req.ip, new Error('Withdrawal already in progress'));
        return res.status(429).json({ error: 'Withdrawal already in progress. Please wait.' });
    }
    withdrawLocks.set(userId, Date.now());
    try {
        const { gramAmount, walletAddress } = req.body;
        const user = await getUser(userId);
        if (!user) {
            console.error('/api/withdraw-gram', userId, req.ip, new Error('User not found'));
            return res.status(404).json({ error: 'User not found' });
        }
        const now = Date.now();
        const cooldownMs = 6 * 3600000;
        if (user.last_withdraw_time && (now - user.last_withdraw_time) < cooldownMs) {
            const remaining = Math.ceil((cooldownMs - (now - user.last_withdraw_time)) / 3600000);
            console.error('/api/withdraw-gram', userId, req.ip, new Error(`Cooldown: ${remaining}h`));
            return res.status(400).json({ error: `Wait ${remaining}h before next withdrawal` });
        }
        if (!walletAddress || !walletAddress.startsWith('UQ') || walletAddress.length < 20) {
            console.error('/api/withdraw-gram', userId, req.ip, new Error('Invalid wallet address'));
            return res.status(400).json({ error: 'Invalid wallet address. Must start with UQ and be at least 20 characters.' });
        }
        const gram = parseFloat(gramAmount);
        if (isNaN(gram) || gram <= 0) {
            console.error('/api/withdraw-gram', userId, req.ip, new Error('Invalid amount'));
            return res.status(400).json({ error: 'Invalid amount' });
        }
        const fees = APP_CONFIG.WITHDRAWAL_FEES;
        const netGram = gram - fees;
        if (netGram <= 0) {
            console.error('/api/withdraw-gram', userId, req.ip, new Error('Amount less than fees'));
            return res.status(400).json({ error: `Amount must be greater than fees (${fees} GRAM)` });
        }
        if (gram < APP_CONFIG.MINIMUM_WITHDRAW) {
            console.error('/api/withdraw-gram', userId, req.ip, new Error('Below minimum'));
            return res.status(400).json({ error: `Minimum withdrawal: ${APP_CONFIG.MINIMUM_WITHDRAW} GRAM` });
        }
        if (gram > APP_CONFIG.MAXIMUM_WITHDRAW) {
            console.error('/api/withdraw-gram', userId, req.ip, new Error('Above maximum'));
            return res.status(400).json({ error: `Maximum withdrawal: ${APP_CONFIG.MAXIMUM_WITHDRAW} GRAM` });
        }
        if ((user.gram_balance || 0) < gram) {
            console.error('/api/withdraw-gram', userId, req.ip, new Error('Insufficient balance'));
            return res.status(400).json({ error: 'Insufficient GRAM balance' });
        }
        if (!user.verified) {
            console.error('/api/withdraw-gram', userId, req.ip, new Error('Account not verified'));
            return res.status(400).json({ error: 'Account not verified' });
        }
        if ((user.verified_referrals || 0) < 0) {
            return res.status(400).json({
                error: `Error, please try again later`
            });
        }
        const { data: lockResult, error: lockError } = await supabase
            .from('users')
            .update({
                gram_balance: (user.gram_balance || 0) - gram,
                last_withdraw_time: now
            })
            .eq('id', userId)
            .eq('gram_balance', user.gram_balance)
            .select()
            .single();
        if (lockError || !lockResult) {
            console.error('/api/withdraw-gram', userId, req.ip, lockError || new Error('Lock conflict'));
            return res.status(429).json({ error: 'Please try again later.' });
        }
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
                    await supabase.from('users').update({
                        gram_balance: user.gram_balance,
                        last_withdraw_time: user.last_withdraw_time || 0
                    }).eq('id', userId);
                    console.error('/api/withdraw-gram', userId, req.ip, new Error(payout?.message || 'Payout failed'));
                    return res.status(500).json({ error: payout?.message || payout?.error || 'Payout failed' });
                }
                trackId = payout?.data?.track_id || payout?.trackId || 'N/A';
                status = 'processing';
                txHash = payout?.data?.tx_hash || payout?.txHash || null;
            } catch (e) {
                await supabase.from('users').update({
                    gram_balance: user.gram_balance,
                    last_withdraw_time: user.last_withdraw_time || 0
                }).eq('id', userId);
                throw e;
            }
        }
        const withdrawal = await createWithdrawal({
                user_id: userId,
                amount: gram,
                fees: fees,
                gram_amount: netGram,
                wallet: walletAddress,
                status: status,
                timestamp: now,
                tx_id: trackId,
                tx_hash: txHash
            });
            res.json({
                success: true,
                user: lockResult,
                withdrawal: withdrawal,
                gramAmount: netGram,
                trackId: trackId,
                status: status,
                txHash: txHash
            });
    } catch (error) {
        console.error('/api/withdraw-gram', userId, req.ip, error);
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
        const amount = Number(APP_CONFIG.WELCOME_BONUS_KOPR || 1000);
        const previousClaim = user.mining_last_claim || null;
        const { data: locked, error: lockError } = await supabase
            .from('users')
            .update({ welcome_bonus: true, mining_last_claim: getCurrentTime() })
            .eq('id', userId)
            .eq('welcome_bonus', false)
            .select()
            .single();
        if (lockError || !locked) {
            return res.status(400).json({ error: 'Welcome bonus already claimed' });
        }
        try {
            await incrementKopra(userId, amount);
        } catch (payError) {
            await supabase.from('users').update({ welcome_bonus: false, mining_last_claim: previousClaim }).eq('id', userId);
            throw payError;
        }
        const freshUser = await getUser(userId);
        res.json({ success: true, user: freshUser, claimed: amount });
    } catch (error) {
        console.error('/api/claim-welcome', req._userId, req.ip, error);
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
        const { data: locked, error: lockError } = await supabase
            .from('users')
            .update({ claimed_quests: nextClaims })
            .eq('id', userId)
            .select()
            .single();
        if (lockError || !locked) {
            console.error('claim-quest lock failed', lockError);
            return res.status(400).json({ error: 'Failed to claim quest' });
        }
        try {
            if (quest.kopr > 0) await incrementKopra(userId, Number(quest.kopr));
            if (quest.gram > 0) await incrementGram(userId, Number(quest.gram));
        } catch (payError) {
            await supabase.from('users').update({ claimed_quests: user.claimed_quests || [] }).eq('id', userId);
            throw payError;
        }
        const freshUser = await getUser(userId);
        res.json({ success: true, user: freshUser, questId });
    } catch (error) {
        console.error('/api/claim-quest', req._userId, req.ip, error);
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
        console.error('prepare-share error:', e);
        res.status(500).json({ error: e.message }); 
    }
});

app.post('/api/claim-reward-ad', authenticate, async (req, res) => {
    try {
        const userId = req._userId;
        const user = await getUser(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        const last = user.last_reward_ad || 0;
        const now = Date.now();
        if (now - last < 5 * 60 * 1000) {
            const remaining = Math.ceil((5 * 60 * 1000 - (now - last)) / 1000);
            return res.status(400).json({ error: `Wait ${remaining}s` });
        }
        await incrementKopra(userId, 100);
        await incrementGram(userId, 0.0001);
        await updateUser(userId, { last_reward_ad: now });
        const fresh = await getUser(userId);
        res.json({ success: true, user: fresh });
    } catch (e) {
        console.error('claim-reward-ad', e);
        res.status(500).json({ error: e.message });
    }
});

const PORT = process.env.PORT || 8080;
const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`PIRATES DROP server running on port ${PORT}`);
});
server.on('error', (error) => {
    console.error('Server error:', error);
});
process.on('SIGTERM', () => {
    server.close(() => {
        process.exit(0);
    });
});
