class App {
    constructor() {
        this.tg = null;
        this.tgUser = null;
        this.isInitialized = false;
        this.serverUrl = '';
        this.jwtToken = null;
        this.isAuthenticated = false;
        this.deviceId = null;
        this.gramBalance = 0;
        this.kopraBalance = 0;
        this.verified = false;
        this.referralGramEarnings = 0;
        this.referralKopraEarnings = 0;
        this.totalReferrals = 0;
        this.verifiedReferrals = 0;
        this.userCompletedTasks = new Set();
        this.withdrawals = [];
        this.taskCache = { community: { data: [], timestamp: 0 }, partner: { data: [], timestamp: 0 }, verify: { data: [], timestamp: 0 }, myTasks: { data: [], timestamp: 0 } };
        this.CACHE_DURATION = 300000;
        this.isTaskRunning = false;
        this.userState = null;
        this.lang = 'en';
        this.referredBy = null;
        this.referralRewardGiven = false;
        this.totalTasksCompleted = 0;
        this.serverTimeOffset = 0;
        this._dirtyGram = false;
        this._isSaving = false;
        this._userDataLoaded = false;
        this._homeLoaded = false;
        this._teamLoaded = false;
        this._withdrawLoaded = false;
        this._presaleLoaded = false;
        this._miningLoaded = false;
        this._withdrawLock = false;
        this.membershipCache = new Map();
        this.requestCooldown = new Map();
        this._lastFetchTime = new Map();
        this._taskCompletionCooldown = 0;
        this._promoCooldown = 0;
        this.config = {};
        this.communityTasks = [];
        this.partnerTasks = [];
        this.verifyDbTasks = [];
        this.myCommunityTasks = [];
        this.promoCodes = [];
        this.pendingTaskData = null;
        this.pendingVerifyTaskData = null;
        this.paymentMode = 'community';
        this.miningInfo = null;
        this.gramUsdPrice = 0.95;
        this.kopraUsdPrice = 0.001;
        this.welcomeBonusClaimed = true;
        this.claimedQuests = [];
        this.openedVerifyTasks = new Set();
        this._taskLoadingTimers = new Map();
        this.ads2_count = 0;
        this.ads2_day = null;
        this.ads2_claimed_day = null;
        this.daily_checkin_day = null;
        this.invite_today_count = 0;
        this.invite_today_day = null;
        this.invite_claimed_day = null;
        this.news_claimed_day = null;
        this.name_kop_claimed_day = null;
        this.tonConnectUI = null;
        this.walletAddress = null;
    }
    t(key, params = {}) {
        let text = translations[this.lang]?.[key] || translations['en'][key] || key;
        Object.keys(params).forEach(k => {
            text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), params[k]);
        });
        return text;
    }
    formatGram(num) {
        const n = parseFloat(num) || 0;
        if (n === 0) return '0';
        return n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '') || '0';
    }
    formatGramRaw(num) {
        const n = parseFloat(num) || 0;
        if (Number.isInteger(n)) return String(n);
        return String(n).replace(/\.?0+$/, '');
    }
    formatCompactKop(num) {
        const n = parseFloat(num) || 0;
        if (n >= 1000000) return (n / 1000000).toFixed(2).replace(/\.0+$/, '') + 'M';
        if (n >= 1000) return (n / 1000).toFixed(2).replace(/\.0+$/, '') + 'K';
        return this.formatKopra(n);
    }
    normalizeClaims(value) {
        if (Array.isArray(value)) return value.filter(v => typeof v === 'string');
        if (typeof value === 'string') {
            try {
                const p = JSON.parse(value);
                return Array.isArray(p) ? p.filter(v => typeof v === 'string') : [];
            } catch (e) { return []; }
        }
        return [];
    }
    formatMining(num) {
        const n = parseFloat(num) || 0;
        return n.toFixed(5);
    }
    formatKopra(num) {
        const n = parseFloat(num) || 0;
        if (Number.isInteger(n)) return String(n);
        return n.toFixed(2);
    }
    formatUsd(num) {
        const n = parseFloat(num) || 0;
        return n.toFixed(2);
    }
    formatDate(ts) {
        try {
            const d = new Date(Number(ts) || 0);
            if (isNaN(d.getTime())) return '';
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const yy = d.getFullYear();
            const hh = String(d.getHours()).padStart(2, '0');
            const mi = String(d.getMinutes()).padStart(2, '0');
            return `${dd}.${mm}.${yy} ${hh}:${mi}`;
        } catch (e) { return ''; }
    }
    kopraIcon() {
        return this.config.KOPR_ICON || 'https://i.postimg.cc/jSGywN96/In-Collage-20261125-193120332.png';
    }
    gramIcon() {
        return this.config.GRAM_ICON || 'https://i.postimg.cc/gktVp1HT/Glossy-Blue-Star-Gem-Badge-0d9c38f5.webp';
    }
    vibrate(type = 'light') {
        try { if (navigator.vibrate) navigator.vibrate(type === 'success' ? [40, 30, 40] : type === 'error' ? [80, 40, 80] : 30); } catch (e) {}
        try {
            if (this.tg?.HapticFeedback) {
                if (type === 'success') this.tg.HapticFeedback.notificationOccurred('success');
                else if (type === 'error') this.tg.HapticFeedback.notificationOccurred('error');
                else if (type === 'warning') this.tg.HapticFeedback.notificationOccurred('warning');
                else this.tg.HapticFeedback.impactOccurred('medium');
            }
        } catch (e) {}
    }
    showNotification(title, detail, type = 'success') {
        this.vibrate(type === 'success' ? 'success' : type === 'error' ? 'error' : 'light');
        const existing = document.querySelector('.notif');
        if (existing) existing.remove();
        const notif = document.createElement('div');
        notif.className = `notif ${type}`;
        const icon = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-xmark' : 'fa-triangle-exclamation';
        notif.innerHTML = `
            <div class="notif-icon"><i class="fas ${icon}"></i></div>
            <div class="notif-body">
                <div class="notif-title">${title || ''}</div>
                ${detail ? `<div class="notif-detail">${detail}</div>` : ''}
            </div>
        `;
        document.body.appendChild(notif);
        setTimeout(() => notif.remove(), 3800);
    }
    setBtnLoading(btn, loadingText) {
        if (!btn) return null;
        const prev = btn.innerHTML;
        btn.dataset.prevHtml = prev;
        btn.classList.add('is-loading');
        btn.disabled = true;
        btn.innerHTML = `<i class="fas fa-spinner fa-pulse"></i> ${loadingText ? `<span>${loadingText}</span>` : ''}`;
        return prev;
    }
    restoreBtn(btn) {
        if (!btn || !btn.isConnected) return;
        const prev = btn.dataset.prevHtml;
        if (prev !== undefined) {
            btn.innerHTML = prev;
            delete btn.dataset.prevHtml;
        }
        btn.classList.remove('is-loading');
        btn.disabled = false;
    }
    async fetchJson(url, options = {}, ms = 8000) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), ms);
        try {
            return await fetch(url, { ...options, signal: ctrl.signal });
        } finally {
            clearTimeout(timer);
        }
    }
    revealApp() {
        const loader = document.getElementById('app-loader');
        const appEl = document.getElementById('app');
        if (loader) loader.style.display = 'none';
        if (appEl) appEl.style.display = 'block';
    }
    async getConfig() {
        try {
            const response = await this.fetchJson(`${this.serverUrl}/api/config`);
            if (response.ok) {
                this.config = await response.json();
                if (this.config.KOPR_USD_PRICE) this.kopraUsdPrice = this.config.KOPR_USD_PRICE;
                if (this.config.GRAM_USD_PRICE) this.gramUsdPrice = this.config.GRAM_USD_PRICE;
            }
        } catch (e) {}
    }
    async loadPrices() {
        try {
            const response = await this.fetchJson(`${this.serverUrl}/api/prices`);
            if (response.ok) {
                const data = await response.json();
                if (data.gramUsd) this.gramUsdPrice = data.gramUsd;
                if (data.kopraUsd) this.kopraUsdPrice = data.kopraUsd;
                if (data.kopraIcon) this.config.KOPR_ICON = data.kopraIcon;
            }
        } catch (e) {}
    }
    async getServerTime() {
        try {
            const t0 = Date.now();
            const response = await this.fetchJson(`${this.serverUrl}/api/config`);
            const t1 = Date.now();
            if (response.ok) {
                const data = await response.json();
                if (data.serverTime) {
                    this.serverTimeOffset = data.serverTime - Math.round((t0 + t1) / 2);
                }
            }
        } catch (e) {}
    }
    async fetchFromServer(endpoint, data = {}, method = 'POST') {
        try {
            const headers = { 'Content-Type': 'application/json' };
            if (this.jwtToken) headers['Authorization'] = `Bearer ${this.jwtToken}`;
            const payload = { ...data };
            const response = await this.fetchJson(`${this.serverUrl}${endpoint}`, {
                method: method,
                headers: headers,
                body: JSON.stringify(payload)
            });
            const result = await response.json();
            if (result.error === 'Invalid token' || result.error === 'Token expired' || result.error === 'No token provided') {
                if (endpoint === '/api/refresh' || this._refreshing) {
                    throw new Error('Auth required');
                }
                this._refreshing = true;
                try {
                    const refreshed = await this.refreshToken();
                    if (refreshed) return this.fetchFromServer(endpoint, data);
                } finally {
                    this._refreshing = false;
                }
                throw new Error('Auth required');
            }
            if (result.error === 'user_not_registered') {
                this.showNotRegisteredPage();
                throw new Error('Not registered');
            }
            if (result.error === 'Account banned' || result.banned) {
                this.showBanModal();
                throw new Error('Banned');
            }
            if (result.error === 'Too many requests') {
                throw new Error('Cooldown');
            }
            return result;
        } catch (error) {
            if (error.message === 'Cooldown' || error.message === 'Banned' || error.message === 'Auth required' || error.message === 'Not registered') {
                throw error;
            }
            console.error('Server fetch error:', error);
            throw error;
        }
    }
    async getFromServer(endpoint) {
        try {
            const response = await this.fetchJson(`${this.serverUrl}${endpoint}`);
            return await response.json();
        } catch (error) {
            console.error('GET error:', error);
            throw error;
        }
    }
    async authenticate() {
        if (!this.tgUser) return false;
        try {
            const response = await this.fetchJson(`${this.serverUrl}/api/auth`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user: this.tgUser,
                    deviceId: this.deviceId,
                    referredBy: this.referredBy,
                    initData: (this.tg && this.tg.initData) || ''
                })
            });
            const result = await response.json();
            if (result.success && result.token) {
                localStorage.setItem('kop_tg_id', String(this.tgUser.id));
                this.jwtToken = result.token;
                this.isAuthenticated = true;
                this.loadUserData(result.user);
                return true;
            }
            return false;
        } catch (e) {
            return false;
        }
    }
    async refreshToken() {
        try {
            const result = await this.fetchFromServer('/api/refresh', {});
            if (result.token) {
                this.jwtToken = result.token;
                return true;
            }
            return false;
        } catch (e) {
            return false;
        }
    }
    async loadUserData(userData) {
        if (!userData) return;
        this.gramBalance = userData.gram_balance || 0;
        this.kopraBalance = userData.kopra_balance || 0;
        this.verified = userData.verified || false;
        this.referralGramEarnings = userData.referral_gram_earnings || 0;
        this.referralKopraEarnings = userData.referral_kopra_earnings || 0;
        this.totalReferrals = userData.total_referrals || 0;
        this.verifiedReferrals = userData.verified_referrals || 0;
        this.totalTasksCompleted = userData.total_tasks_completed || 0;
        this.daily_checkin_day = userData.daily_checkin_day || null;
        this.ads2_count = userData.ads2_count || 0;
        this.ads2_day = userData.ads2_day || null;
        this.ads2_claimed_day = userData.ads2_claimed_day || null;
        this.invite_today_count = userData.invite_today_count || 0;
        this.invite_today_day = userData.invite_today_day || null;
        this.invite_claimed_day = userData.invite_claimed_day || null;
        this.news_claimed_day = userData.news_claimed_day || null;
        this.name_kop_claimed_day = userData.name_kop_claimed_day || null;
        this.walletAddress = userData.wallet_address || null;
        this.welcomeBonusClaimed = userData.welcome_bonus !== false;
        this.claimedQuests = this.normalizeClaims(userData.claimed_quests);
        this.userCompletedTasks = new Set(userData.completed_tasks || []);
        this._specialCompleted = userData.completed_special_tasks || [];
        if (Array.isArray(userData.completedTasks)) { userData.completedTasks.forEach(id => this.userCompletedTasks.add(id)); }
        this._userDataLoaded = true;
        this.updateHeaderBalances();
        this.updateUserStatus();
        this.updateUserInfo();
    }
    updateHeaderBalances() {
        const gramEl = document.getElementById('header-gram');
        if (gramEl) {
            const span = gramEl.querySelector('span');
            if (span) span.textContent = this.formatGram(this.gramBalance);
            const gimg = gramEl.querySelector('img');
            if (gimg) gimg.src = this.gramIcon();
        }
        const kopraEl = document.getElementById('header-kopra');
        if (kopraEl) {
            const span = kopraEl.querySelector('span');
            if (span) span.textContent = this.formatCompactKop(this.kopraBalance);
            const img = kopraEl.querySelector('img');
            if (img) img.src = this.kopraIcon();
        }
    }
    updateUserStatus() {
        const statusEl = document.getElementById('user-status');
        if (!statusEl) return;
        if (this.verified) {
            statusEl.className = 'badge verified';
            statusEl.innerHTML = `<i class="fas fa-circle-check"></i> ${this.t('verified')}`;
        } else {
            statusEl.className = 'badge unverified';
            statusEl.innerHTML = `<i class="fas fa-circle-xmark"></i> ${this.t('unverified')}`;
        }
    }
    updateUserInfo() {
        const nameEl = document.getElementById('user-name');
        if (nameEl && this.tgUser) {
            nameEl.textContent = this.tgUser.first_name || this.tgUser.username || 'User';
        }
        const photoEl = document.getElementById('user-photo');
        if (photoEl) {
            photoEl.src = this.tgUser?.photo_url || 'https://i.postimg.cc/jSGywN96/In-Collage-20261125-193120332.png';
        }
    }
    async checkMembership(channel) {
        try {
            const result = await this.fetchFromServer('/api/check-membership', { channel });
            return result.isMember;
        } catch (e) {
            return false;
        }
    }
    extractChatId(url) {
        if (!url) return '';
        const match = url.match(/t\.me\/([^\/\?]+)/);
        return match ? match[1] : '';
    }
    copyToClipboard(text) {
        try {
            navigator.clipboard.writeText(text);
            return true;
        } catch (e) { return false; }
    }
    showBanModal() {
        const banPage = document.getElementById('ban-page');
        if (banPage) {
            banPage.style.display = 'flex';
        }
        const main = document.getElementById('main-content');
        if (main) main.innerHTML = '';
        const nav = document.getElementById('bottom-nav');
        if (nav) nav.style.display = 'none';
        const header = document.querySelector('.app-header');
        if (header) header.style.display = 'none';
        const app = document.getElementById('app');
        if (app) app.style.paddingBottom = '0';
    }
    showNotRegisteredPage() {
        const main = document.getElementById('main-content');
        if (main) {
            main.innerHTML = `<div style="text-align:center;padding:40px 20px;"><h3>${this.t('not_registered')}</h3><p style="color:#888;margin:16px 0;"> ${this.t('not_registered_message')}</p><a href="https://t.me/PiratesDropBot" class="royal-btn full-width-btn">${this.t('register_now')}</a></div>`;
        }
    }
    formatCompact(num) {
        const n = Number(num) || 0;
        if (n >= 1000000 && n % 1000000 === 0) return String(n / 1000000) + 'M';
        if (n >= 1000) {
            const k = n / 1000;
            if (Math.abs(k - Math.round(k)) < 0.001) return String(Math.round(k)) + 'K';
            return String(Math.round(k * 10) / 10) + 'K';
        }
        return Number.isInteger(n) ? String(n) : this.formatKopra(n);
    }
    escapeHtml(value) {
        return String(value || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }
    linkTitle(link) {
        return (link.titles && (link.titles[this.lang] || link.titles.en)) || this.t(link.id);
    }
    rewardChips(kopr, gram) {
        return `<div class="quest-rewards"><span class="reward-badge kopra-badge"><img class="coin-kopr" draggable="false" src="${this.kopraIcon()}" alt="KOP"> ${this.formatCompact(kopr)} KOP</span><span class="reward-badge"><img class="coin-gram" draggable="false" src=" ${this.gramIcon()}" alt="GRAM"> ${this.formatGram(gram)} GRAM</span></div>`;
    }
    currentChainQuest(list) {
        const claims = this.claimedQuests || [];
        for (const quest of list || []) {
            if (!claims.includes(quest.id)) return quest;
        }
        return (list && list.length) ? list[list.length - 1] : null;
    }
    questProgressValue(type) {
        if (type === 'tasks') return Number(this.totalTasksCompleted || 0);
        if (type === 'earn') return Number(this.kopraBalance || 0);
        if (type === 'invite') return Number(this.verifiedReferrals || 0);
        if (type === 'verify') return this.verified ? 1 : 0;
        return 0;
    }
    chainQuestCard(type, quest) {
        if (!quest) return '';
        const claims = this.claimedQuests || [];
        const claimed = claims.includes(quest.id);
        const current = this.questProgressValue(type);
        const need = Number(quest.need || 0);
        const ready = !claimed && current >= need;
        const pct = need > 0 ? Math.max(0, Math.min(100, (Math.min(current, need) / need) * 100)) : 0;
        const titleKey = type === 'tasks' ? 'quest_complete_tasks' : type === 'earn' ? 'quest_earn_kopr' : 'quest_invite_friends';
        const icon = type === 'tasks' ? 'fa-list-check' : type === 'earn' ? 'fa-coins' : 'fa-user-plus';
        const title = this.t(titleKey, { count: this.formatCompact(need), amount: this.formatCompact(need) });
        return `<div class="quest-card glass-card snow-card"><div class="quest-top"><div class="quest-title"><i class="fas ${icon}"></i> ${title}</div><button class="task-btn quest-claim" data-quest-id="${quest.id}" ${ready ? '' : 'disabled'}>${claimed ? this.t('claimed') : this.t('claim')}</button></div>${this.rewardChips(quest.kopr, quest.gram)}<div class="quest-progress"><div class="quest-progress-fill" style="width: ${pct}%"></div></div><div class="quest-progress-label">${this.formatCompact(Math.min(current, need))} / ${this.formatCompact(need)}</div></div>`;
    }
    questsHtml() {
        const quests = this.config.QUESTS || {};
        const verify = quests.verify;
        const claims = this.claimedQuests || [];
        let verifyCard = '';
        if (verify) {
            const claimed = claims.includes(verify.id);
            const ready = !claimed && this.verified;
            verifyCard = `<div class="quest-card glass-card snow-card"><div class="quest-top"><div class="quest-title"><i class="fas fa-shield-halved"></i> ${this.t('verify_account')}</div><button class="task-btn quest-claim" data-quest-id="${verify.id}" ${ready ? '' : 'disabled'}> ${claimed ? this.t('claimed') : this.t('claim')}</button></div>${this.rewardChips(verify.kopr, verify.gram)}</div>`;
        }
        return `<div style="height:14px;background:transparent;"></div>
            <div class="hunter-banner" style="margin:0 0 10px;"><i class="fas fa-trophy"></i> ${this.t('quests')}</div>
            ${verifyCard}
            ${this.chainQuestCard('tasks', this.currentChainQuest(quests.tasks))}
            ${this.chainQuestCard('earn', this.currentChainQuest(quests.earn))}
            ${this.chainQuestCard('invite', this.currentChainQuest(quests.invite))}`;
    }
    officialLinksHtml() {
        const links = this.config.OFFICIAL_LINKS || [];
        const cards = links.map(link => `<div class="verify-task-item"><div class="task-icon"><i class="fas ${this.escapeHtml(link.icon || 'fa-link')}"></i></div><div class="task-info"><h4>${this.escapeHtml(this.linkTitle(link))}</h4></div><button class="task-btn start-btn official-visit" data-url="${this.escapeHtml(link.url || '')}">${this.t('visit')}</button></div>`).join('');
        return `<div class="glass-card" style="padding:14px;"><div class="hunter-banner" style="margin:0 0 10px;"><i class="fas fa-link"></i> ${this.t('official_links')}</div><div class="official-links">${cards}</div></div>`;
    }
    miningCardHtml(pending, dailyReward, minClaim) {
        const logo = `<div class="mining-logo-plain"><img src="${this.kopraIcon()}" class="mining-logo coin-kopr" alt="KOP" draggable="false"></div>`;
        if (this.welcomeBonusClaimed === false) {
            const amount = this.config.WELCOME_BONUS_KOPR || 1000;
            return `<div class="mining-card welcome-card" style="text-align:center;padding:24px 16px;">
                <div style="width:80px;height:80px;margin:0 auto 12px;">
                    <img src="${this.kopraIcon()}" style="width:100%;height:100%;object-fit:contain;" alt="KOP">
                </div>
                <div style="font-size:18px;font-weight:800;">${this.formatCompact(amount)} KOP</div>
                <div style="font-size:12px;color:var(--muted);margin:4px 0 16px;">Free welcome bonus</div>
                <button class="mining-claim-btn" id="claim-welcome-btn">${this.t('claim')} Now</button>
            </div>`;
        }
        const speedPerHour = this.formatKopra(dailyReward / 24);
        const dailySpeed = this.formatKopra(dailyReward);
        const monthlySpeed = this.formatKopra(dailyReward * 30);
        const ready = pending >= 1 ? `<div class="mining-ready-label" id="mining-ready-label">${this.t('ready_to_claim')}</div>` : '';
        return `<div class="mining-card active">${logo}<div class="mining-big-number" id="mining-big-number"> ${this.formatMining(pending)}</div><div class="miner-status active"><span class="dot"></span>${this.t('miner_active').toUpperCase()}</div><div class="speed-card"><div class="speed-item"><div class="speed-label">HOURLY</div><div class="speed-value"> ${speedPerHour}${this.t('per_hour')}</div></div><div class="speed-item"><div class="speed-label">DAILY</div><div class="speed-value"> ${dailySpeed}</div></div><div class="speed-item"><div class="speed-label">MONTHLY</div><div class="speed-value">${monthlySpeed}</div></div></div><button class="mining-claim-btn" id="claim-mining-btn" ${pending >= minClaim ? '' : 'disabled'}>${this.t('claim_mining')}</button>${ready}</div>`;
    }
    minTasksCardHtml() {
        const minTasks = this.config.MIN_TASKS_FOR_VERIFY || 5;
        const completed = Number(this.totalTasksCompleted || 0);
        const ready = completed >= minTasks;
        const label = ready ? this.t('done') : this.t('go');
        return `<div class="verify-task-item" data-task-id="min_tasks_check" style="background:var(--inset);">
            <div class="task-icon"><i class="fas fa-shield-halved"></i></div>
            <div class="task-info">
                <h4>${this.t('complete_min_tasks', { count: minTasks })}</h4>
            </div>
            <button class="task-btn ${ready ? 'done' : 'start-btn'}" id="check-min-tasks-btn" ${ready ? 'disabled' : ''}>
                ${label}
            </button>
        </div>`;
    }
    async renderHome(skipFetch) {
        const homePage = document.getElementById('home-page');
        if (!homePage) return;
        const mining = this.miningInfo || {};
        const pending = mining.pending || 0;
        const rate = mining.dailyRate || this.config.MINING_DAILY_RATE || 0.05;
        const dailyReward = mining.dailyReward || (this.kopraBalance * rate);
        const minClaim = mining.minClaim || this.config.MIN_CLAIM_MINING_KOPR || 1;
        const specialTasks = this.config.SPECIAL_TASKS || [];
        const specialHtml = specialTasks.map(task => {
            const completedFromServer = this._specialCompleted || [];
            const done = completedFromServer.includes(task.id) || this.userCompletedTasks.has(task.id);
            const isVerified = this.verified;
            const btnLabel = isVerified ? this.t('visit') : (done ? this.t('done') : this.t('open'));
            const btnClass = isVerified ? 'start-btn' : (done ? 'done' : 'start-btn');
            return `<div class="verify-task-item" data-task-id="${task.id}" data-task-type="special"><div class="task-icon"><i class="fas fa-clipboard-list"></i></div><div class="task-info"><h4> ${this.escapeHtml(task.title)}</h4></div><button class="task-btn ${btnClass}" data-task-id="${task.id}" data-task-type="special" data-url="${this.escapeHtml(task.url)}"> ${btnLabel}</button></div>`;
        }).join('');
        homePage.innerHTML = `
            ${this.miningCardHtml(pending, dailyReward, minClaim)}

            <div class="verify-card glass-card">
            <div class="card-title-row"><span class="card-title"><i class="fas fa-shield-halved"></i> ${this.t('verify_account')}</span><button class="add-btn" id="add-verify-task-btn"><i class="fas fa-plus"></i></button></div>
            <div class="verify-tasks" id="verify-special-tasks">${specialHtml}</div>
            <div id="verify-db-tasks-container"></div>
            ${!this.verified ? `<div class="verify-tasks" id="verify-min-tasks-container">${this.minTasksCardHtml()}</div>` : ''}
            ${!this.verified ? `
        <button class="verify-btn" id="verify-account-btn">
        <i class="fas fa-shield-alt"></i> ${this.t('verify_bonus')}
        </button>` : ''}
    </div>

            ${this.officialLinksHtml()}
        `;
        this.attachHomeHandlers();
        this.loadVerifyDbTasksList();
        if (this.welcomeBonusClaimed !== false) this.startMiningTicker();
        const claimBtn = document.getElementById('claim-mining-btn');
        if (claimBtn) claimBtn.addEventListener('click', () => { this.vibrate('success'); this.claimMining(claimBtn); });
        const welcomeBtn = document.getElementById('claim-welcome-btn');
        if (welcomeBtn) welcomeBtn.addEventListener('click', () => { this.vibrate('success'); this.claimWelcome(); });
        this.loadMiningInfo().then(() => {
            if (skipFetch) return;
            if (document.getElementById('home-page') && document.getElementById('home-page').classList.contains('active')) {
                this.renderHome(true);
            }
        });
    }
    async renderTasks() {
        const tasksPage = document.getElementById('tasks-page');
        if (!tasksPage) return;
        if (this.jwtToken) {
            try {
                const fresh = await this.fetchFromServer('/api/get-user', {});
                if (fresh.user) this.loadUserData(fresh.user);
                if (fresh.completedTasks) fresh.completedTasks.forEach(id => this.userCompletedTasks.add(id));
            } catch (e) {}
        }
        const today = new Date().toISOString().slice(0, 10);
        const sameDay = this.ads2_day === today;
        const ads2Count = sameDay ? Math.min(3, this.ads2_count || 0) : 0;
        const ads2Claimed = this.ads2_claimed_day === today;
        const ads2Ready = ads2Count >= 3 && !ads2Claimed;
        const ads2BtnLabel = ads2Claimed ? this.t('claimed') : (ads2Ready ? this.t('claim') : this.t('watch'));
        const ads2BtnDisabled = ads2Claimed ? 'disabled' : '';
        const inviteCount = this.invite_today_day === today ? Math.min(3, this.invite_today_count || 0) : 0;
        const inviteClaimed = this.invite_claimed_day === today;
        const inviteReady = inviteCount >= 3 && !inviteClaimed;
        const inviteBtnLabel = inviteClaimed ? this.t('claimed') : (inviteReady ? this.t('claim') : this.t('go'));
        const inviteBtnDisabled = inviteClaimed ? 'disabled' : '';
        const dailyKop = this.config.DAILY_CHECKIN_KOP ?? 100;
        const dailyGram = this.config.DAILY_CHECKIN_GRAM ?? 0.001;
        const ads2Kop = this.config.ADS2_KOP ?? 250;
        const ads2Gram = this.config.ADS2_GRAM ?? 0.002;
        const inviteKop = this.config.INVITE_DAILY_KOP ?? 500;
        const inviteGram = this.config.INVITE_DAILY_GRAM ?? 0.002;
        const newsKop = this.config.NEWS_KOP ?? 100;
        const newsGram = this.config.NEWS_GRAM ?? 0.001;
        tasksPage.innerHTML = `
            <div class="hunter-banner"><i class="fas fa-calendar-check"></i> ${this.t('daily_tasks')}</div>
            <div class="task-card-community" style="margin-bottom:10px">
                <div class="task-icon"><i class="fas fa-calendar-day"></i></div>
                <div class="task-info"><h4>${this.t('daily_checkin')}</h4><div class="task-reward"><span class="reward-badge"><img src="${this.kopraIcon()}" class="reward-logo"> ${dailyKop}</span><span class="reward-badge"><img src="${this.gramIcon()}" class="reward-logo"> ${dailyGram}</span></div></div>
                <button class="task-btn" onclick="window.app.claimDailyCheckin(this)">${this.t('claim')}</button>
            </div>
            <div class="task-card-community" style="margin-bottom:10px">
                <div class="task-icon"><i class="fas fa-ad"></i></div>
                <div class="task-info"><h4>${this.t('watch_reward_ad')}</h4><div class="task-reward"><span class="reward-badge"><img src="${this.kopraIcon()}" class="reward-logo"> ${ads2Kop}</span><span class="reward-badge"><img src="${this.gramIcon()}" class="reward-logo"> ${ads2Gram}</span><span class="reward-badge" id="ads2-counter">${ads2Count}/3</span></div></div>
                <button class="task-btn" id="ads2-btn" ${ads2BtnDisabled}>${ads2BtnLabel}</button>
            </div>
            <div class="task-card-community" style="margin-bottom:10px">
                <div class="task-icon"><i class="fas fa-user-plus"></i></div>
                <div class="task-info"><h4>${this.t('invite_3_friends')}</h4><div class="task-reward"><span class="reward-badge"><img src="${this.kopraIcon()}" class="reward-logo"> ${inviteKop}</span><span class="reward-badge"><img src="${this.gramIcon()}" class="reward-logo"> ${inviteGram}</span><span class="reward-badge" id="invite-counter">${inviteCount}/3</span></div></div>
                <button class="task-btn" id="invite-daily-btn" ${inviteBtnDisabled}>${inviteBtnLabel}</button>
            </div>
            <div class="task-card-community" style="margin-bottom:10px">
                <div class="task-icon"><i class="fas fa-newspaper"></i></div>
                <div class="task-info"><h4>${this.t('check_news')}</h4><div class="task-reward"><span class="reward-badge"><img src="${this.kopraIcon()}" class="reward-logo"> ${newsKop}</span><span class="reward-badge"><img src="${this.gramIcon()}" class="reward-logo"> ${newsGram}</span></div></div>
                <button class="task-btn" id="news-btn" onclick="window.app.startNewsCheck(this)">${this.t('start')}</button>
            </div>
            ${(() => {
                const today = new Date().toISOString().slice(0, 10);
                const claimed = this.name_kop_claimed_day === today;
                const buttons = claimed
                    ? `<button class="task-btn" disabled>${this.t('claimed')}</button>`
                    : `<div style="display:flex;gap:6px;">
                        <button class="task-btn" id="name-kop-copy" style="min-width:52px;padding:0 10px;">${this.t('copy')}</button>
                        <button class="task-btn" id="name-kop-check">${this.t('check')}</button>
                    </div>`;
                return `<div class="task-card-community" style="margin-bottom:10px">
                    <div class="task-icon"><i class="fas fa-id-card"></i></div>
                    <div class="task-info">
                        <h4 style="font-size:13px;line-height:1.3;">${this.t('keep_kop_name')}</h4>
                        <div class="task-reward">
                            <span class="reward-badge"><img src="${this.kopraIcon()}" class="reward-logo"> 500</span>
                            <span class="reward-badge"><img src="${this.gramIcon()}" class="reward-logo"> 0.002</span>
                        </div>
                    </div>
                    ${buttons}
                </div>`;
            })()}
            <div style="height:20px"></div>
            <div class="promo-card glass-card">
                <div class="promo-header">
                    <div class="promo-title"><i class="fas fa-ticket"></i> ${this.t('promo_code')}</div>
                </div>
                <div class="promo-input-group">
                    <input type="text" id="promo-input" class="form-input royal-input" placeholder="${this.t('enter_code')}" style="flex:1;">
                    <button id="promo-submit" class="promo-submit-btn">${this.t('claim')}</button>
                </div>
            </div>
            <div class="hunter-tabs"><button class="hunter-tab active" data-tab="community">${this.t('community')}</button><button class="hunter-tab" data-tab="partner">${this.t('partner')}</button></div>
            <div class="hunter-actions" id="community-only-actions"><button class="hunter-add" id="add-community-task-btn-tasks">+ ${this.t('add_task')}</button><button class="hunter-my" id="my-tasks-btn-tasks"> ${this.t('my_tasks')}</button></div>
            <div id="community-tasks-container" class="tasks-list"><div class="task-loading"><i class="fas fa-spinner fa-pulse"></i><p>${this.t('loading')}</p></div></div>
            <div id="partner-tasks-container" class="tasks-list" style="display:none;"><div class="task-loading"><i class="fas fa-spinner fa-pulse"></i><p>${this.t('loading')}</p></div></div>
            ${this.questsHtml()}
        `;
        const ads2Btn = document.getElementById('ads2-btn');
        if (ads2Btn) {
            if (ads2Claimed) {
                ads2Btn.onclick = null;
            } else if (ads2Ready) {
                ads2Btn.onclick = () => this.claimAds2(ads2Btn);
            } else {
                ads2Btn.onclick = () => this.watchAds2(ads2Btn);
            }
        }
        const inviteBtn = document.getElementById('invite-daily-btn');
        if (inviteBtn) {
            if (inviteClaimed) {
                inviteBtn.onclick = null;
            } else if (inviteReady) {
                inviteBtn.onclick = () => this.claimInviteDaily(inviteBtn);
            } else {
                inviteBtn.onclick = () => this.showPage('team-page');
            }
        }
        const myBtn = document.getElementById('my-tasks-btn-tasks');
        if (myBtn) myBtn.addEventListener('click', () => { this.vibrate('light'); this.showMyTasksModal(); });
        const addBtn = document.getElementById('add-community-task-btn-tasks');
        if (addBtn) addBtn.addEventListener('click', () => { this.vibrate('light'); this.showAddCommunityTaskModal(); });
        const promoInput = document.getElementById('promo-input');
        const promoBtn = document.getElementById('promo-submit');
        if (promoInput && promoBtn) {
            promoInput.addEventListener('input', () => { promoBtn.classList.toggle('active', promoInput.value.trim().length > 0); });
            promoBtn.addEventListener('click', () => { this.vibrate('success'); this.claimPromoCode(promoBtn); });
        }
        document.querySelectorAll('.hunter-tab').forEach(tab => tab.addEventListener('click', () => {
            this.vibrate('light');
            document.querySelectorAll('.hunter-tab').forEach(x => x.classList.remove('active'));
            tab.classList.add('active');
            const which = tab.getAttribute('data-tab');
            const comm = document.getElementById('community-tasks-container');
            const part = document.getElementById('partner-tasks-container');
            const actions = document.getElementById('community-only-actions');
            if (comm) comm.style.display = which === 'community' ? 'flex' : 'none';
            if (part) part.style.display = which === 'partner' ? 'flex' : 'none';
            if (actions) actions.style.display = which === 'community' ? 'flex' : 'none';
        }));
        document.querySelectorAll('.quest-claim').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.disabled) return;
                this.claimQuest(btn.getAttribute('data-quest-id'), btn);
            });
        });
        this.loadCommunityTasksList();
        this.loadPartnerTasksList();
        this.updateDailyButtons();
        const nameCopy = document.getElementById('name-kop-copy');
        const nameCheck = document.getElementById('name-kop-check');
        if (nameCopy) {
            nameCopy.addEventListener('click', () => {
                this.copyToClipboard('$KOP');
                this.showNotification(this.t('notif_copied_title'), '$KOP', 'success');
            });
        }
        if (nameCheck) {
            nameCheck.addEventListener('click', () => this.claimNameKop(nameCheck));
        }
    }
    updateDailyButtons() {
        const today = new Date().toISOString().slice(0, 10);
        const user = this;
        if (user.daily_checkin_day === today) {
            const btn = document.querySelector('[onclick*="claimDailyCheckin"]');
            if (btn) { btn.disabled = true; btn.textContent = this.t('claimed'); }
        }
        if (user.invite_claimed_day === today) {
            const btn = document.getElementById('invite-daily-btn');
            if (btn) { btn.disabled = true; btn.textContent = this.t('claimed'); btn.onclick = null; }
        }
        if (user.news_claimed_day === today) {
            const btn = document.getElementById('news-btn');
            if (btn) { btn.disabled = true; btn.textContent = this.t('claimed'); }
        }
    }
    attachHomeHandlers() {
        const promoInput = document.getElementById('promo-input');
        const promoBtn = document.getElementById('promo-submit');
        if (promoInput && promoBtn) {
            promoBtn.disabled = true;
            promoInput.addEventListener('input', () => {
                const hasText = promoInput.value.trim().length > 0;
                promoBtn.classList.toggle('active', hasText);
                promoBtn.disabled = !hasText;
            });
            promoBtn.addEventListener('click', () => { this.vibrate('success'); this.claimPromoCode(promoBtn); });
        }
        const verifyBtn = document.getElementById('verify-account-btn');
        if (verifyBtn) {
            verifyBtn.addEventListener('click', () => { this.vibrate('success'); this.verifyAccount(verifyBtn); });
        }
        const addVerifyBtn2 = document.getElementById('add-verify-task-btn');
        if (addVerifyBtn2) { addVerifyBtn2.addEventListener('click', () => { this.vibrate('light'); this.showAddVerifyTaskModal(); }); }
        document.querySelectorAll('#verify-special-tasks .task-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const taskId = btn.getAttribute('data-task-id');
                const url = btn.getAttribute('data-url');
                if (this.verified) {
                    if (url) window.open(url, '_blank');
                    return;
                }
                if (btn.classList.contains('done')) return;
                if (btn.classList.contains('claim-btn')) {
                    this.completeSpecialTask(taskId, btn);
                } else {
                    this.startTaskFlow(btn, taskId, 'special', url);
                }
            });
        });
        const checkMinBtn = document.getElementById('check-min-tasks-btn');
        if (checkMinBtn) {
            checkMinBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (checkMinBtn.disabled) return;
                this.vibrate('light');
                const minTasks = this.config.MIN_TASKS_FOR_VERIFY || 5;
                const completed = Number(this.totalTasksCompleted || 0);
                if (completed >= minTasks) {
                    checkMinBtn.classList.remove('start-btn');
                    checkMinBtn.classList.add('done');
                    checkMinBtn.disabled = true;
                    checkMinBtn.textContent = this.t('done');
                    this.updateVerifyButtonState();
                } else {
                    this.showPage('tasks-page');
                }
            });
        }
        document.querySelectorAll('.official-visit').forEach(btn => {
            btn.addEventListener('click', () => {
                const url = btn.getAttribute('data-url');
                if (url) window.open(url, '_blank');
            });
        });
        this.updateVerifyButtonState();
    }
    startTaskFlow(btn, taskId, taskType, url) {
        if (!btn || btn.disabled) return;
        if (url) {
            try { window.open(url, '_blank'); } catch (e) {}
        }
        const originalText = this.t(taskType === 'verify' || taskType === 'special' ? 'open' : 'start');
        btn.disabled = true;
        btn.dataset.originalText = originalText;
        btn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i>';
        const key = taskType + ':' + taskId;
        if (this._taskLoadingTimers.has(key)) {
            clearTimeout(this._taskLoadingTimers.get(key));
        }
        const timer = setTimeout(() => {
            this._taskLoadingTimers.delete(key);
            if (!btn || !btn.isConnected) return;
            btn.disabled = false;
            btn.dataset.stage = 'check';
            btn.classList.remove('start-btn');
            btn.classList.add('claim-btn');
            btn.textContent = this.t('check');
        }, 5000);
        this._taskLoadingTimers.set(key, timer);
    }
    async claimWelcome() {
        const btn = document.getElementById('claim-welcome-btn');
        if (btn) btn.disabled = true;
        try {
            const result = await this.fetchFromServer('/api/claim-welcome', {});
            if (result.success && result.user) {
                this.loadUserData(result.user);
                this.showNotification(this.t('notif_claimed_title'), `${this.formatCompact(result.claimed || 0)} KOP`, 'success');
                this.renderHome();
            } else {
                if (btn) btn.disabled = false;
                this.showNotification(this.t('notif_error_title'), result.error || 'Error', 'error');
            }
        } catch (e) {
            if (btn) btn.disabled = false;
            this.showNotification(this.t('notif_error_title'), e.message || 'Error', 'error');
        }
    }
    async claimQuest(questId, btn) {
        if (btn) this.setBtnLoading(btn, this.t('claiming'));

        const adOk = await this.showAdsgramAd('int-64428');
        if (!adOk) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), this.t('ad_not_completed'), 'error');
            return;
        }
        
        try {
            const result = await this.fetchFromServer('/api/claim-quest', { questId });
            if (result.success && result.user) {
                this.loadUserData(result.user);
                this.showNotification(this.t('notif_claimed_title'), this.t('notif_claimed_quest'), 'success');
                this.renderTasks();
            } else {
                this.restoreBtn(btn);
                this.showNotification(this.t('notif_error_title'), result.error || 'Error', 'error');
            }
        } catch (e) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), e.message || 'Error', 'error');
        }
    }
    startMiningTicker() {
        const mining = this.miningInfo || {};
        this._miningState = {
            daily: mining.dailyReward || (this.kopraBalance * (this.config.MINING_DAILY_RATE || 0.05)),
            minClaim: mining.minClaim || this.config.MIN_CLAIM_MINING_KOPR || 1,
            lastClaim: mining.lastClaim || Date.now()
        };
        if (this._miningTicker) clearInterval(this._miningTicker);
        this._miningTicker = setInterval(() => {
            const st = this._miningState;
            if (!st) return;
            const now = Date.now() + this.serverTimeOffset;
            const elapsed = Math.max(0, (now - st.lastClaim) / 86400000);
            const pending = st.daily * elapsed;
            const big = document.getElementById('mining-big-number');
            if (big) big.textContent = this.formatMining(pending);
            const btn = document.getElementById('claim-mining-btn');
            if (btn && !btn.classList.contains('is-loading')) btn.disabled = pending < st.minClaim;
            let readyEl = document.getElementById('mining-ready-label');
            if (pending >= 1) {
                if (!readyEl && btn) {
                    readyEl = document.createElement('div');
                    readyEl.id = 'mining-ready-label';
                    readyEl.className = 'mining-ready-label';
                    btn.insertAdjacentElement('afterend', readyEl);
                }
                if (readyEl) readyEl.textContent = this.t('ready_to_claim');
            } else if (readyEl) {
                readyEl.remove();
            }
        }, 1000);
    }
    openLangModal() {
        const modal = document.getElementById('lang-modal');
        if (!modal) return;
        const title = document.getElementById('lang-modal-title');
        if (title) title.textContent = this.t('change_language');
        const wrap = document.getElementById('lang-options');
        if (!wrap) return;
        wrap.innerHTML = '';
        const langs = [
            { code: 'en', name: 'English', flag: 'gb' },
            { code: 'ar', name: 'العربية', flag: 'sa' },
            { code: 'ru', name: 'Русский', flag: 'ru' },
            { code: 'fa', name: 'فارسی', flag: 'ir' }
        ];
        langs.forEach(l => {
            const b = document.createElement('button');
            b.className = 'lang-row' + (this.lang === l.code ? ' active' : '');
            b.innerHTML = `<img src="https://flagcdn.com/w40/${l.flag}.png" alt=" ${l.name}"><span>${l.name}</span>` + (this.lang === l.code ? '<i class="fas fa-check"></i>' : '');
            b.addEventListener('click', () => { modal.style.display = 'none'; this.setLanguage(l.code); });
            wrap.appendChild(b);
        });
        modal.style.display = 'flex';
    }
    setLanguage(code) {
        this.lang = code;
        localStorage.setItem('pirates_lang', this.lang);
        const flag = document.getElementById('current-flag');
        const map = { en: 'gb', ar: 'sa', ru: 'ru', fa: 'ir' };
        if (flag) flag.src = `https://flagcdn.com/w40/${map[this.lang] || 'gb'}.png`;
        this.renderHome();
        this.renderTasks();
        this.renderTeam();
        this.renderWithdraw();
        this.updateNavLabels();
        this.updateUserStatus();
    }
    updateVerifyButtonState() {
        const verifyBtn = document.getElementById('verify-account-btn');
        if (!verifyBtn || this.verified) return;
        if (!verifyBtn.classList.contains('is-loading')) {
            verifyBtn.disabled = false;
        }
    }
    async loadVerifyDbTasksList() {
        const container = document.getElementById('verify-db-tasks-container');
        if (!container) return;
        try {
            const result = await this.fetchFromServer('/api/tasks/verify', {});
            const tasks = result.tasks || [];
            this.verifyDbTasks = tasks;
            if (tasks.length === 0) {
                container.innerHTML = '';
                this.updateVerifyButtonState();
                return;
            }
            const isVerified = this.verified;
            container.innerHTML = tasks.map(task => `
                <div class="verify-task-item" data-task-id="${task.id}" data-task-type="verify">
                    <div class="task-icon"><i class="fas fa-clipboard-list"></i></div>
                    <div class="task-info"><h4>${task.name}</h4></div>
                    <button class="task-btn start-btn" data-task-id="${task.id}" data-task-type="verify" data-url="${task.url}">${isVerified ? this.t('visit') : this.t('open')}</button>
                </div>
            `).join('');
            container.querySelectorAll('.task-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const taskId = btn.getAttribute('data-task-id');
                    const url = btn.getAttribute('data-url');
                    if (isVerified) {
                        if (url) window.open(url, '_blank');
                        return;
                    }
                    if (btn.dataset.stage === 'visit' || btn.textContent.trim() === this.t('visit')) {
                        if (url) window.open(url, '_blank');
                        return;
                    }
                    if (btn.classList.contains('claim-btn') || btn.dataset.stage === 'check') {
                        if (url) window.open(url, '_blank');
                        btn.classList.remove('claim-btn');
                        btn.classList.add('start-btn');
                        btn.dataset.stage = 'visit';
                        btn.textContent = this.t('visit');
                        btn.disabled = false;
                        return;
                    }
                    this.startTaskFlow(btn, taskId, 'verify', url);
                });
            });
            this.updateVerifyButtonState();
        } catch (e) {
            container.innerHTML = '';
        }
    }
    async completeSpecialTask(taskId, btn) {
        if (this.isTaskRunning) return;
        const now = Date.now();
        if (now - this._taskCompletionCooldown < 1000) {
            this.showNotification(this.t('notif_warning_title'), this.t('task_cooldown', { s: 1 }), 'warning');
            return;
        }
        this.isTaskRunning = true;
        this._taskCompletionCooldown = now;
        if (btn) this.setBtnLoading(btn, this.t('loading'));
        try {
            const result = await this.fetchFromServer('/api/complete-task', { taskId: taskId, taskType: 'special' });
            if (result.success) {
                this.loadUserData(result.user);
                if (!this._specialCompleted) this._specialCompleted = [];
                this._specialCompleted.push(taskId);
                this.userCompletedTasks.add(taskId);
                if (btn) {
                    btn.classList.remove('is-loading', 'claim-btn');
                    btn.classList.add('done');
                    btn.disabled = true;
                    btn.textContent = this.t('done');
                    delete btn.dataset.prevHtml;
                }
                this.showNotification(this.t('notif_completed_title'), this.t('notif_task_completed'), 'success');
                if (document.getElementById('home-page')?.classList.contains('active')) this.renderHome(true);
            } else {
                this.restoreBtn(btn);
                this.resetTaskButton(btn, 'open');
                this.showNotification(this.t('notif_error_title'), result.error || 'Failed', 'error');
            }
        } catch (e) {
            this.restoreBtn(btn);
            this.resetTaskButton(btn, 'open');
            this.showNotification(this.t('notif_error_title'), e.message || 'Failed', 'error');
        } finally {
            this.isTaskRunning = false;
        }
    }
    resetTaskButton(btn, labelKey) {
        if (!btn || !btn.isConnected) return;
        btn.classList.remove('claim-btn', 'is-loading');
        btn.classList.add('start-btn');
        delete btn.dataset.prevHtml;
        btn.textContent = this.t(labelKey);
        btn.disabled = false;
    }
    async completeTask(taskId, taskType, btn) {
        if (this.isTaskRunning) return;
        const now = Date.now();
        if (now - this._taskCompletionCooldown < 1000) {
            this.showNotification(this.t('notif_warning_title'), this.t('task_cooldown', { s: 1 }), 'warning');
            return;
        }
        this.isTaskRunning = true;
        this._taskCompletionCooldown = now;
        if (btn) this.setBtnLoading(btn, this.t('claiming'));
        try {
            const result = await this.fetchFromServer('/api/complete-task', { taskId: taskId, taskType: taskType });
            if (result.success) {
                this.loadUserData(result.user);
                this.userCompletedTasks.add(taskId);
                if (taskType === 'community') {
                    this.communityTasks = this.communityTasks.filter(t => t.id !== taskId);
                    this.loadCommunityTasksList(true);
                } else if (taskType === 'partner') {
                    this.partnerTasks = this.partnerTasks.filter(t => t.id !== taskId);
                    this.loadPartnerTasksList(true);
                } else if (taskType === 'verify') {
                    this.verifyDbTasks = this.verifyDbTasks.filter(t => t.id !== taskId);
                    this.loadVerifyDbTasksList();
                }
                let detail = this.t('notif_task_completed');
                if (result.reward > 0 || result.kopraReward > 0) {
                    const parts = [];
                    if (result.reward > 0) parts.push(`+${this.formatGram(result.reward)} GRAM`);
                    if (result.kopraReward > 0) parts.push(`+${this.formatKopra(result.kopraReward)} KOP`);
                    detail = parts.join('  ') + ' · ' + this.t('notif_rewards_added');
                }
                this.showNotification(this.t('notif_completed_title'), detail, 'success');
                if (document.getElementById('home-page')?.classList.contains('active')) this.renderHome(true);
            } else {
                this.restoreBtn(btn);
                this.resetTaskButton(btn, 'start');
                this.showNotification(this.t('notif_error_title'), result.error || 'Failed', 'error');
            }
        } catch (e) {
            this.restoreBtn(btn);
            this.resetTaskButton(btn, 'start');
            this.showNotification(this.t('notif_error_title'), e.message || 'Failed', 'error');
        } finally {
            this.isTaskRunning = false;
        }
    }
    async completeTaskOnServer(taskId, taskType) {
        return this.completeTask(taskId, taskType, null);
    }
    async verifyAccount(btn) {
        this.vibrate('success');
        if (this.verified) {
            this.showNotification(this.t('notif_warning_title'), this.t('already_verified'), 'warning');
            return;
        }
        if (btn) this.setBtnLoading(btn, this.t('verifying'));
        try {
            const result = await this.fetchFromServer('/api/verify-account', {});
            if (result.success) {
                this.loadUserData(result.user);
                this.verified = true;
                this.updateUserStatus();
                const g = this.config.VERIFY_REWARD_GRAM || 0.01;
                const k = this.config.VERIFY_REWARD_KOP || 1000;
                this.showNotification(this.t('notif_verified_title'), this.t('verify_reward_detail', { gram: g, kop: k }), 'success');
                this.vibrate('success');
                this.renderHome();
            } else {
                this.restoreBtn(btn);
                this.showNotification(this.t('notif_error_title'), result.error || this.t('join_all_channels'), 'error');
            }
        } catch (e) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), e.message || this.t('join_all_channels'), 'error');
        }
    }
    async claimPromoCode(btnEl) {
        this.vibrate('success');
        const input = document.getElementById('promo-input');
        if (!input || !input.value.trim()) return;
        const btn = btnEl || document.getElementById('promo-submit');
        if (btn) this.setBtnLoading(btn, this.t('claiming'));

        const adOk = await this.showAdsgramAd('int-64428');
        if (!adOk) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), this.t('ad_not_completed'), 'error');
            return;
        }
        
        try {
            const result = await this.fetchFromServer('/api/claim-promo-code', { code: input.value.trim() });
            if (result.success) {
                this.loadUserData(result.user);
                this.showNotification(this.t('notif_promo_claimed_title'), result.reward || this.t('notif_claimed_promo'), 'success');
                input.value = '';
                this.restoreBtn(btn);
                if (btn) btn.classList.remove('active');
            } else {
                this.restoreBtn(btn);
                this.showNotification(this.t('notif_error_title'), result.error || 'Failed', 'error');
                input.value = '';
            }
        } catch (e) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), e.message || 'Failed', 'error');
            if (input) input.value = '';
        }
    }
    async loadCommunityTasksList(force = false) {
        const container = document.getElementById('community-tasks-container');
        if (!container) return;
        try {
            const now = Date.now();
            if (!force && this.taskCache.community.data.length > 0 && (now - this.taskCache.community.timestamp) < this.CACHE_DURATION) {
                this.communityTasks = this.taskCache.community.data;
            } else {
                const result = await this.fetchFromServer('/api/tasks/community', {});
                this.communityTasks = result.tasks || [];
                this.taskCache.community = { data: this.communityTasks, timestamp: now };
            }
            if (this.communityTasks.length === 0) {
                container.innerHTML = `<div class="no-data"><i class="fas fa-tasks"></i><p>${this.t('no_tasks')}</p></div>`;
                return;
            }
            const kopraReward = this.config.TASK_REWARD_KOPR || 100;
            container.innerHTML = this.communityTasks.map(task => `
                <div class="task-card-community" data-task-id="${task.id}">
                    <div class="task-header">
                        <div class="task-icon"><i class="fas fa-clipboard-list"></i></div>
                        <div class="task-info">
                            <h4>${task.name}</h4>
                            <div class="task-reward">
                                <span class="reward-badge"><img src="${this.gramIcon()}"> ${this.formatGram(task.reward || 0.001)} GRAM</span>
                                <span class="reward-badge kopra-badge"><img src="${this.kopraIcon()}"> ${this.formatKopra(task.reward_kopra || kopraReward)} KOP</span>
                            </div>
                        </div>
                        <button class="task-btn start-btn" data-task-id="${task.id}" data-task-type="community" data-url="${task.url}">${this.t('start')}</button>
                    </div>
                </div>
            `).join('');
            container.querySelectorAll('.task-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const taskId = btn.getAttribute('data-task-id');
                    const url = btn.getAttribute('data-url');
                    if (btn.classList.contains('claim-btn')) {
                        this.completeTask(taskId, 'community', btn);
                    } else {
                        this.startTaskFlow(btn, taskId, 'community', url);
                    }
                });
            });
        } catch (e) {
            container.innerHTML = `<div class="no-data"><p>${this.t('no_tasks')}</p></div>`;
        }
    }
    async loadPartnerTasksList(force = false) {
        const container = document.getElementById('partner-tasks-container');
        if (!container) return;
        try {
            const now = Date.now();
            if (!force && this.taskCache.partner.data.length > 0 && (now - this.taskCache.partner.timestamp) < this.CACHE_DURATION) {
                this.partnerTasks = this.taskCache.partner.data;
            } else {
                const result = await this.fetchFromServer('/api/tasks/partner', {});
                this.partnerTasks = result.tasks || [];
                this.taskCache.partner = { data: this.partnerTasks, timestamp: now };
            }
            if (this.partnerTasks.length === 0) {
                container.innerHTML = `<div class="no-data"><i class="fas fa-handshake"></i><p>${this.t('no_tasks')}</p></div>`;
                return;
            }
            const kopraReward = this.config.TASK_REWARD_KOPR || 100;
            container.innerHTML = this.partnerTasks.map(task => `
                <div class="task-card-community" data-task-id="${task.id}">
                    <div class="task-header">
                        <div class="task-icon"><i class="fas fa-handshake"></i></div>
                        <div class="task-info">
                            <h4>${task.name}</h4>
                            <div class="task-reward">
                                <span class="reward-badge"><img src="${this.gramIcon()}"> ${this.formatGram(task.reward || 0.001)} GRAM</span>
                                <span class="reward-badge kopra-badge"><img src="${this.kopraIcon()}"> ${this.formatKopra(task.reward_kopra || kopraReward)} KOP</span>
                            </div>
                        </div>
                        <button class="task-btn start-btn" data-task-id="${task.id}" data-task-type="partner" data-url="${task.url}">${this.t('start')}</button>
                    </div>
                </div>
            `).join('');
            container.querySelectorAll('.task-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const taskId = btn.getAttribute('data-task-id');
                    const url = btn.getAttribute('data-url');
                    if (btn.classList.contains('claim-btn')) {
                        this.completeTask(taskId, 'partner', btn);
                    } else {
                        this.startTaskFlow(btn, taskId, 'partner', url);
                    }
                });
            });
        } catch (e) {
            container.innerHTML = `<div class="no-data"><p>${this.t('no_tasks')}</p></div>`;
        }
    }
    async loadTasksByCategory(category) {
        if (category === 'partner') return this.loadPartnerTasksList(true);
        if (category === 'verify') return this.loadVerifyDbTasksList();
        return this.loadCommunityTasksList(true);
    }
    showAddCommunityTaskModal() {
        const modal = document.getElementById('add-community-task-modal');
        if (!modal) return;
        modal.style.display = 'flex';
        const nameInput = document.getElementById('community-task-name');
        const linkInput = document.getElementById('community-task-link');
        if (nameInput) nameInput.value = '';
        if (linkInput) linkInput.value = '';
        const totalOptions = modal.querySelectorAll('.total-option');
        totalOptions.forEach(opt => opt.classList.remove('active'));
        const verifOptions = modal.querySelectorAll('.verif-option');
        verifOptions.forEach(opt => opt.classList.remove('active'));
        const customInput = document.getElementById('community-task-total-custom');
        if (customInput) customInput.style.display = 'none';
        const verifGroup = document.getElementById('community-verification-group');
        if (verifGroup) verifGroup.style.display = 'none';
        this._selectedTotal = null;
        this._selectedVerification = null;
        totalOptions.forEach(opt => {
            opt.onclick = () => {
                totalOptions.forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                const val = opt.getAttribute('data-value');
                if (val === 'custom') {
                    if (customInput) customInput.style.display = 'block';
                    this._selectedTotal = null;
                } else {
                    if (customInput) customInput.style.display = 'none';
                    this._selectedTotal = parseInt(val);
                }
                this.updateCommunityCost();
            };
        });
        if (customInput) {
            customInput.oninput = () => {
                this._selectedTotal = parseInt(customInput.value) || null;
                this.updateCommunityCost();
            };
        }
        if (linkInput) {
            linkInput.oninput = () => {
                const link = linkInput.value.trim();
                if (link.includes('t.me/')) {
                    if (verifGroup) verifGroup.style.display = 'block';
                } else {
                    if (verifGroup) verifGroup.style.display = 'none';
                }
            };
        }
        verifOptions.forEach(opt => {
            opt.onclick = () => {
                verifOptions.forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                this._selectedVerification = opt.getAttribute('data-value') === 'yes';
                const note = document.getElementById('community-verification-note');
                if (note) note.style.display = this._selectedVerification ? 'inline' : 'none';
            };
        });
        const payBtn = document.getElementById('pay-add-community-task-btn');
        if (payBtn) {
            if (!this.walletAddress) {
                payBtn.textContent = this.t('connect_wallet');
                payBtn.onclick = () => this.connectAndSaveWallet();
            } else {
                payBtn.textContent = this.t('pay_and_add');
                payBtn.onclick = () => this.handleAddCommunityTask();
            }
        }
        this.updateCommunityCost();
    }
    updateCommunityCost() {
        const display = document.getElementById('community-total-cost-display');
        if (!display) return;
        const total = this._selectedTotal || 0;
        const cost = (total / 100) * (this.config.PRICE_PER_100 || 0.20);
        display.textContent = `${cost.toFixed(4)} GRAM`;
    }
    async handleAddCommunityTask() {
        const name = document.getElementById('community-task-name')?.value.trim();
        if (name && (name.includes('https://') || name.includes('t.me') || name.includes('http://'))) {
            this.showNotification(this.t('notif_warning_title'), this.t('no_links_in_name'), 'warning');
            return;
        }
        const link = document.getElementById('community-task-link')?.value.trim();
        const total = this._selectedTotal || parseInt(document.getElementById('community-task-total-custom')?.value || 0);
        if (!name || name.length < 1 || name.length > 25) {
            this.showNotification(this.t('notif_error_title'), this.t('name_required'), 'error');
            return;
        }
        if (!link || !link.startsWith('https://')) {
            this.showNotification(this.t('notif_error_title'), this.t('link_required'), 'error');
            return;
        }
        if (!total || total < 100 || total > 5000) {
            this.showNotification(this.t('notif_error_title'), this.t('invalid_total'), 'error');
            return;
        }
        const cost = (total / 100) * (this.config.PRICE_PER_100 || 0.20);
        this.pendingTaskData = { name, link, total, verification: this._selectedVerification || false, category: 'community' };
        this.paymentMode = 'community';
        const memo = 'TASK' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();
        const btn = document.getElementById('pay-add-community-task-btn');
        const boc = await this.payWithTonConnect(cost, memo, btn);
        const modal = document.getElementById('add-community-task-modal');
        if (modal && boc) modal.style.display = 'none';
        if (boc) {
            await this.verifyBocAndCreateTask(boc, cost, memo);
        }
    }
    async verifyBocAndCreateTask(boc, amount, memo) {
        try {
            const result = await this.fetchFromServer('/api/verify-boc-payment', {
                boc,
                amount,
                memo,
                type: this.paymentMode === 'verify' ? 'verify_task' : 'community_task',
                taskData: this.pendingTaskData
            });
            if (result.success) {
                this.showNotification(this.t('notif_completed_title'), this.t('task_added'), 'success');
                this.pendingTaskData = null;
                this.renderTasks();
            } else {
                this.showNotification(this.t('notif_error_title'), result.error || 'Payment failed', 'error');
            }
        } catch (e) {
            this.showNotification(this.t('notif_error_title'), e.message || 'Payment failed', 'error');
        }
    }
    showAddVerifyTaskModal() {
        const modal = document.getElementById('add-verify-task-modal');
        if (!modal) return;
        modal.style.display = 'flex';
        const nameInput = document.getElementById('verify-task-name');
        const linkInput = document.getElementById('verify-task-link');
        if (nameInput) nameInput.value = '';
        if (linkInput) linkInput.value = '';
        const verifOptions = modal.querySelectorAll('.verify-verif-option');
        verifOptions.forEach(opt => opt.classList.remove('active'));
        const verifGroup = document.getElementById('verify-verification-group');
        if (verifGroup) verifGroup.style.display = 'none';
        this._selectedVerifyVerification = null;
        if (linkInput) {
            linkInput.oninput = () => {
                const link = linkInput.value.trim();
                if (link.includes('t.me/')) {
                    if (verifGroup) verifGroup.style.display = 'block';
                } else {
                    if (verifGroup) verifGroup.style.display = 'none';
                }
            };
        }
        verifOptions.forEach(opt => {
            opt.onclick = () => {
                verifOptions.forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                this._selectedVerifyVerification = opt.getAttribute('data-value') === 'yes';
                const note = document.getElementById('verify-verification-note');
                if (note) note.style.display = this._selectedVerifyVerification ? 'inline' : 'none';
            };
        });
        const costDisplay = document.getElementById('verify-total-cost-display');
        if (costDisplay) costDisplay.textContent = `${this.config.VERIFY_TASK_PRICE || 10} GRAM`;
        const payBtn = document.getElementById('pay-add-verify-task-btn');
        if (payBtn) {
            if (!this.walletAddress) {
                payBtn.textContent = this.t('connect_wallet');
                payBtn.onclick = () => this.connectAndSaveWallet();
            } else {
                payBtn.textContent = this.t('pay_and_add');
                payBtn.onclick = () => this.handleAddVerifyTask();
            }
        }
    }
    async handleAddVerifyTask() {
        const name = document.getElementById('verify-task-name')?.value.trim();
        if (name && (name.includes('https://') || name.includes('t.me') || name.includes('http://'))) {
            this.showNotification(this.t('notif_warning_title'), this.t('no_links_in_name'), 'warning');
            return;
        }
        const link = document.getElementById('verify-task-link')?.value.trim();
        if (!name || name.length < 1 || name.length > 25) {
            this.showNotification(this.t('notif_error_title'), this.t('name_required'), 'error');
            return;
        }
        if (!link || !link.startsWith('https://')) {
            this.showNotification(this.t('notif_error_title'), this.t('link_required'), 'error');
            return;
        }
        const cost = this.config.VERIFY_TASK_PRICE || 10;
        this.pendingTaskData = { name, link, verification: this._selectedVerifyVerification || false, category: 'verify', type: 'verify', verifyTask: true };
        this.paymentMode = 'verify';
        const memo = 'TASK' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();
        const btn = document.getElementById('pay-add-verify-task-btn');
        const boc = await this.payWithTonConnect(cost, memo, btn);
        const modal = document.getElementById('add-verify-task-modal');
        if (modal && boc) modal.style.display = 'none';
        if (boc) {
            await this.verifyBocAndCreateTask(boc, cost, memo);
        }
    }
    showPaymentModal(memo, amount) {
        const modal = document.getElementById('payment-modal');
        if (!modal) return;
        modal.style.display = 'flex';
        this._currentMemo = memo;
        this._currentAmount = amount;
        const walletDisplay = document.getElementById('payment-wallet-display');
        if (walletDisplay) {
            const span = walletDisplay.querySelector('span');
            if (span) span.textContent = this.config.PAYMENT_WALLET || this.config.TON_WALLET_ADDRESS || '';
        }
        const memoDisplay = document.getElementById('payment-memo-display');
        if (memoDisplay) {
            const span = memoDisplay.querySelector('span');
            if (span) span.textContent = memo;
        }
        const amountDisplay = document.getElementById('payment-amount-display');
        if (amountDisplay) {
            const span = amountDisplay.querySelector('span');
            if (span) span.textContent = `${amount.toFixed(4)} GRAM`;
        }
        const tonkeeperLink = document.getElementById('tonkeeper-link');
        if (tonkeeperLink) {
            const wallet = this.config.PAYMENT_WALLET || this.config.TON_WALLET_ADDRESS || '';
            tonkeeperLink.href = `https://app.tonkeeper.com/transfer/${wallet}?amount=${Math.floor(amount * 1e9)}&text=${memo}`;
        }
        const checkBtn = document.getElementById('check-payment-btn');
        if (checkBtn) {
            checkBtn.onclick = () => this.checkPayment(checkBtn);
        }
        const statusEl = document.getElementById('payment-status');
        if (statusEl) statusEl.textContent = '';
    }
    async checkPayment(btnEl) {
        const statusEl = document.getElementById('payment-status');
        if (statusEl) statusEl.textContent = this.t('payment_checking');
        const btn = btnEl || document.getElementById('check-payment-btn');
        if (btn) this.setBtnLoading(btn, this.t('payment_checking'));
        try {
            const taskData = this.paymentMode === 'verify' ? this.pendingVerifyTaskData : this.pendingTaskData;
            const result = await this.fetchFromServer('/api/check-payment', {
                memo: this._currentMemo,
                amount: this._currentAmount,
                taskData: taskData
            });
            this.restoreBtn(btn);
            if (result.success) {
                localStorage.removeItem('pending_memo');
                if (statusEl) statusEl.textContent = this.t('payment_verified');
                const modal = document.getElementById('payment-modal');
                if (modal) modal.style.display = 'none';
                if (this.paymentMode === 'verify') {
                    this.showNotification(this.t('notif_completed_title'), this.t('verify_task_added'), 'success');
                    this.pendingVerifyTaskData = null;
                    this.taskCache.verify = { data: [], timestamp: 0 };
                    this.loadVerifyDbTasksList();
                } else {
                    this.showNotification(this.t('notif_completed_title'), this.t('community_task_added'), 'success');
                    this.pendingTaskData = null;
                    this.taskCache.community = { data: [], timestamp: 0 };
                    this.loadCommunityTasksList(true);
                }
            } else {
                if (statusEl) statusEl.textContent = result.error || this.t('payment_failed');
                this.showNotification(this.t('notif_error_title'), result.error || this.t('payment_failed'), 'error');
            }
        } catch (e) {
            this.restoreBtn(btn);
            if (statusEl) statusEl.textContent = e.message || this.t('payment_failed');
            this.showNotification(this.t('notif_error_title'), e.message || this.t('payment_failed'), 'error');
        }
    }
    async showMyTasksModal() {
        const modal = document.getElementById('my-tasks-modal');
        if (!modal) return;
        modal.style.display = 'flex';
        const container = document.getElementById('my-tasks-container');
        if (!container) return;
        container.innerHTML = `<div class="task-loading"><i class="fas fa-spinner fa-pulse"></i><p>${this.t('loading')}</p></div>`;
        try {
            const result = await this.fetchFromServer('/api/my-tasks', {});
            const tasks = result.tasks || [];
            if (tasks.length === 0) {
                container.innerHTML = `<div class="no-data"><p>${this.t('no_tasks')}</p></div>`;
                return;
            }
            container.innerHTML = tasks.map(task => {
                const completed = task.total_completed || 0;
                const total = task.total || 0;
                const isDone = completed >= total || (task.status || '').toLowerCase() === 'completed';
                const statusText = isDone ? this.t('cond_completed') : 'ACTIVE';
                const statusClass = isDone ? 'completed' : 'active';
                return `
                <div class="my-task-item" style="display:flex;align-items:center;gap:10px;padding:10px 12px;">
                    <div style="width:32px;height:32px;border-radius:8px;background:var(--inset);display:flex;align-items:center;justify-content:center;color:var(--gold);flex-shrink:0;">
                        <i class="fas fa-clipboard-list"></i>
                    </div>
                    <div style="flex:1;min-width:0;">
                        <p class="my-task-name" style="font-size:12px;margin:0 0 4px;font-weight:700;">${this.escapeHtml(task.name || '')}</p>
                        <span style="display:inline-block;background:var(--inset);border-radius:10px;padding:3px 8px;font-size:11px;font-weight:700;color:var(--muted);">${completed}/${total}</span>
                    </div>
                    <span class="history-status ${statusClass}" style="font-size:10px;padding:4px 10px;border-radius:12px;">${statusText}</span>
                </div>`;
            }).join('');
        } catch (e) {
            container.innerHTML = `<div class="no-data"><p>${this.t('no_tasks')}</p></div>`;
        }
    }
    renderTeam() {
        const teamPage = document.getElementById('team-page');
        if (!teamPage) return;
        const gramPer = this.formatGramRaw(this.config.REFERRAL_REWARD_GRAM || 0.02);
        const kopraPer = this.formatKopra(this.config.REFERRAL_REWARD_KOPR || 500);
        const percent = this.config.REFERRAL_TASKS_PERCENTAGE || 15;
        const botUsername = this.config.BOT_USERNAME || 'KOP333BOT';
        const refLink = `https://t.me/${botUsername}/app?startapp=${this.tgUser ? this.tgUser.id : ''}`;
        const canClaimGram = this.referralGramEarnings >= 0.001;
        const canClaimKopra = this.referralKopraEarnings >= 1;
        teamPage.innerHTML = `
            <div class="team-card glass-card">
                <div class="hunter-banner"><i class="fas fa-users"></i> ${this.t('referral_commissions')}</div>
                <div class="referral-row"><img src="${this.gramIcon()}" alt="GRAM"><span> ${this.t('earn_gram_line', { amount: gramPer })}</span></div>
                <div class="referral-row"><img src="${this.kopraIcon()}" alt="KOP"><span> ${this.t('earn_kopra_line', { amount: kopraPer })}</span></div>
                <div class="referral-row"><span class="pct">%</span><span>${this.t('earn_percent_line', { percent })}</span></div>
                <div class="team-stats-grid">
                    <div class="team-stat-card"><div class="stat-number">${this.totalReferrals}</div><div class="stat-label"> ${this.t('total_referrals')}</div></div>
                    <div class="team-stat-card"><div class="stat-number">${this.verifiedReferrals}</div><div class="stat-label"> ${this.t('verified_referrals')}</div></div>
                </div>
                <div class="team-link-box">${refLink}</div>
                <button class="copy-btn" id="copy-ref-btn"><i class="fas fa-copy"></i> ${this.t('copy_link')}</button>
                <button class="copy-btn" id="share-friends-btn" style="margin-top:8px;background:linear-gradient(180deg,#d7ecff 0%,#8fd4ff 50%,#5fbfff 100%);color:#0a1622;"><i class="fas fa-share-nodes"></i> ${this.t('share_with_friends')}</button>
            </div>
            <div class="referral-earnings-card glass-card">
                <div class="hunter-banner"><i class="fas fa-coins"></i> ${this.t('referral_earnings')}</div>
                <div class="referral-earn-card"><img src="${this.gramIcon()}" alt="GRAM"><div class="referral-earn-info"><div class="referral-earn-name">GRAM</div><div class="referral-earn-amount"> ${this.formatGram(this.referralGramEarnings)} GRAM</div></div></div>
                <div class="referral-earn-card"><img src="${this.kopraIcon()}" alt="KOP"><div class="referral-earn-info"><div class="referral-earn-name">KOP</div><div class="referral-earn-amount"> ${this.formatKopra(this.referralKopraEarnings)} KOP</div></div></div>
            </div>
        `;
        const copyBtn = document.getElementById('copy-ref-btn');
        if (copyBtn) copyBtn.addEventListener('click', () => this.handleCopyLink(copyBtn, refLink));
        const shareBtn = document.getElementById('share-friends-btn');
        if (shareBtn) shareBtn.addEventListener('click', () => this.handleShare(shareBtn));
        document.querySelectorAll('.referral-earn-claim').forEach(b => b.addEventListener('click', () => {
            this.vibrate('success');
            this.claimReferralEarnings(b, b.getAttribute('data-claim-type'));
        }));
    }
    handleCopyLink(btn, refLink) {
        this.vibrate('success');
        const ok = this.copyToClipboard(refLink);
        if (!ok) {
            this.showNotification(this.t('notif_error_title'), this.t('notif_copied_detail'), 'error');
            return;
        }
        const prevHtml = btn.innerHTML;
        btn.classList.add('is-loading');
        btn.disabled = true;
        btn.innerHTML = `<i class="fas fa-check"></i> ${this.t('copied')}`;
        this.showNotification(this.t('notif_copied_title'), `${this.t('notif_link_label')}: ${refLink}`, 'success');
        setTimeout(() => {
            if (!btn.isConnected) return;
            btn.innerHTML = prevHtml;
            btn.classList.remove('is-loading');
            btn.disabled = false;
        }, 3000);
    }
    async handleShare(btn) {
        this.vibrate('success');
        if (btn) this.setBtnLoading(btn, this.t('sharing'));
        try {
            const result = await this.fetchFromServer('/api/prepare-share', {});
            if (result.success && result.msg_id && this.tg) {
                this.tg.shareMessage(result.msg_id);
                this.showNotification(this.t('notif_shared_title'), this.t('notif_shared_detail'), 'success');
            } else {
                this.showNotification(this.t('notif_error_title'), result.error || 'Failed to prepare share', 'error');
            }
        } catch (e) {
            this.showNotification(this.t('notif_error_title'), e.message || 'Failed', 'error');
        } finally {
            this.restoreBtn(btn);
        }
    }
    async claimReferralEarnings(btn, type) {
        if (btn) this.setBtnLoading(btn, this.t('claiming'));
        try {
            const result = await this.fetchFromServer('/api/claim-referral-earnings', { type: type || 'GRAM' });
            this.restoreBtn(btn);
            if (result.error) {
                this.showNotification(this.t('notif_error_title'), result.error, 'error');
                this.vibrate('error');
                return false;
            }
            if (result.user) {
                this.loadUserData(result.user);
                const parts = [];
                if (result.claimed > 0) parts.push(`${this.formatGram(result.claimed)} GRAM`);
                if (result.claimedKopra > 0) parts.push(`${this.formatKopra(result.claimedKopra)} KOP`);
                this.showNotification(this.t('notif_claimed_title'), parts.join(' + ') || this.t('notif_claimed_earnings'), 'success');
                this.vibrate('success');
                this.renderTeam();
                return true;
            }
            return false;
        } catch (e) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), 'Failed to claim earnings', 'error');
            this.vibrate('error');
            return false;
        }
    }
    async loadMiningInfo() {
        try {
            const result = await this.fetchFromServer('/api/mining-info', {});
            if (result.success) {
                this.miningInfo = result;
                this.kopraBalance = result.kopraBalance ?? this.kopraBalance;
                this.updateHeaderBalances();
                return result;
            }
        } catch (e) {}
        return null;
    }
    async claimMining(btnEl) {
        this.vibrate('success');
        const btn = btnEl || document.getElementById('claim-mining-btn');
        if (btn) this.setBtnLoading(btn, this.t('claiming_tokens'));

        const adOk = await this.showAdsgramAd('int-64428');
        if (!adOk) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), this.t('ad_not_completed'), 'error');
            return;
        }
        
        try {
            const result = await this.fetchFromServer('/api/claim-mining', {});
            if (result.error) {
                this.restoreBtn(btn);
                this.showNotification(this.t('notif_error_title'), result.error, 'error');
                this.vibrate('error');
                return false;
            }
            if (result.user) {
                this.loadUserData(result.user);
                this.showNotification(this.t('notif_claimed_title'), this.t('notif_claimed_mining', { amount: this.formatKopra(result.claimed) }), 'success');
                this.vibrate('success');
                await this.loadMiningInfo();
                this.renderHome();
                this.renderWithdraw();
                return true;
            }
            this.restoreBtn(btn);
            return false;
        } catch (e) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), e.message || 'Failed', 'error');
            return false;
        }
    }
    startSnowfall() {
        if (this._snowStarted) return;
        this._snowStarted = true;
        const canvas = document.getElementById('snow-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
        resize();
        window.addEventListener('resize', resize);
        const flakes = [];
        for (let i = 0; i < 45; i++) {
            flakes.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: 0.8 + Math.random() * 2.1, s: 0.4 + Math.random() * 1.1, o: 0.18 + Math.random() * 0.32, drift: Math.random() * Math.PI * 2 });
        }
        const draw = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            flakes.forEach(f => {
                f.y += f.s;
                f.drift += 0.01;
                f.x += Math.sin(f.drift) * 0.4;
                if (f.y > canvas.height + 6) { f.y = -6; f.x = Math.random() * canvas.width; }
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 255, 255, ${f.o})`;
                ctx.fill();
            });
            this._snowRAF = requestAnimationFrame(draw);
        };
        draw();
    }
    async loadGramChart() {
        try {
            const res = await fetch('https://api.coingecko.com/api/v3/coins/the-open-network/market_chart?vs_currency=usd&days=1');
            const data = await res.json();
            const prices = (data.prices || []).slice(-30);
            if (prices.length < 2) return;
            const canvas = document.getElementById('gramChart');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (this.gramChartInstance) this.gramChartInstance.destroy();
            const opens = [], closes = [], highs = [], lows = [], colors = [];
            for (let i = 1; i < prices.length; i++) {
                const open = prices[i-1][1];
                const close = prices[i][1];
                opens.push(open);
                closes.push(close);
                highs.push(Math.max(open, close));
                lows.push(Math.min(open, close));
                colors.push(close >= open ? '#3dbe8b' : '#e15b5b');
            }
            this.gramChartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: closes.map(() => ''),
                    datasets: [{ data: closes, backgroundColor: colors, borderColor: colors, borderWidth: 1, barPercentage: 0.6 }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false }, tooltip: { enabled: false } },
                    scales: {
                        x: { display: false },
                        y: { display: true, min: Math.min(...lows) * 0.995, max: Math.max(...highs) * 1.005, ticks: { color: '#93a0b5', font: { size: 10 }, maxTicksLimit: 3 }, grid: { color: 'rgba(255,255,255,0.05)' } }
                    }
                }
            });
            const current = prices[prices.length - 1][1];
            const high = Math.max(...prices.map(p => p[1]));
            const low = Math.min(...prices.map(p => p[1]));
            const disp = document.getElementById('gram-price-display');
            if (disp) disp.innerHTML = `$${current.toFixed(4)} <span style="font-size:12px;color:#93a0b5;">H:${high.toFixed(4)} L:${low.toFixed(4)}</span>`;
        } catch (e) {}
    }
    async renderWithdraw() {
        const page = document.getElementById('withdraw-page');
        if (!page) return;
        const gramUsd = this.gramBalance * this.gramUsdPrice;
        const kopraUsd = this.kopraBalance * this.kopraUsdPrice;
        const minW = this.config.MINIMUM_WITHDRAW || 0.1;
        const gramEnabled = this.config.GRAM_WITHDRAW_ENABLED !== false;
        const kopEnabled = !!this.config.KOP_WITHDRAW_ENABLED;
        const conditions = this.config.WITHDRAWAL_CONDITIONS || { verify_account: true, min_tasks: 20, min_kop: 50000 };
        const minTasks = Number(conditions.min_tasks || 20);
        const minKop = Number(conditions.min_kop || 50000);
        const tasksDone = Number(this.totalTasksCompleted || 0);
        const kopBal = Number(this.kopraBalance || 0);
        const verifyDone = !!this.verified;
        const tasksDoneOk = tasksDone >= minTasks;
        const kopDoneOk = kopBal >= minKop;
        const eligible = verifyDone && tasksDoneOk && kopDoneOk;

        const conditionsHtml = `
            <div class="withdraw-card glass-card" style="padding:14px;">
                <div class="hunter-banner" style="margin:0 0 12px;"><i class="fas fa-circle-check"></i> ${this.t('withdrawal_conditions')}</div>
                <div class="cond-row">
                    <div class="cond-icon"><i class="fas fa-shield-halved"></i></div>
                    <div class="cond-info">
                        <div class="cond-title">${this.t('cond_verify')}</div>
                    </div>
                    <span class="status-badge ${verifyDone ? 'completed' : 'pending'}">${verifyDone ? this.t('cond_completed') : this.t('pending')}</span>
                    <button class="task-btn ${verifyDone ? 'done' : ''}" data-go="home" ${verifyDone ? 'disabled' : ''}>${verifyDone ? this.t('done') : this.t('go')}</button>
                </div>
                <div class="cond-row">
                    <div class="cond-icon"><i class="fas fa-list-check"></i></div>
                    <div class="cond-info">
                        <div class="cond-title">${this.t('cond_tasks', { count: minTasks })}</div>
                    </div>
                    <span class="status-badge ${tasksDoneOk ? 'completed' : 'pending'}">${tasksDoneOk ? this.t('cond_completed') : (tasksDone + ' / ' + minTasks)}</span>
                    <button class="task-btn ${tasksDoneOk ? 'done' : ''}" data-go="tasks" ${tasksDoneOk ? 'disabled' : ''}>${tasksDoneOk ? this.t('done') : this.t('go')}</button>
                </div>
                <div class="cond-row">
                    <div class="cond-icon"><i class="fas fa-sack-dollar"></i></div>
                    <div class="cond-info">
                        <div class="cond-title">${this.t('cond_kop', { amount: this.formatCompact(minKop) })}</div>
                    </div>
                    <span class="status-badge ${kopDoneOk ? 'completed' : 'pending'}">${kopDoneOk ? this.t('cond_completed') : (this.formatCompact(kopBal) + ' / ' + this.formatCompact(minKop))}</span>
                    <button class="task-btn ${kopDoneOk ? 'done' : ''}" data-go="home" ${kopDoneOk ? 'disabled' : ''}>${kopDoneOk ? this.t('done') : this.t('go')}</button>
                </div>
                <button class="status-btn ${eligible ? 'yes' : 'not'}" disabled>
                    <i class="fas ${eligible ? 'fa-circle-check' : 'fa-lock'}"></i> ${eligible ? this.t('eligible') : this.t('not_eligible')}
                </button>
            </div>`;

        const shortAddr = this.walletAddress ? (this.walletAddress.slice(0, 6) + '...' + this.walletAddress.slice(-4)) : '';
        const walletCardHtml = `
            <div class="withdraw-card glass-card" style="padding:14px;">
                <div class="hunter-banner" style="margin:0 0 12px;"><i class="fas fa-wallet"></i> ${this.t('gram_wallet')}</div>
                <div style="display:flex;align-items:center;gap:12px;background:var(--inset);border-radius:14px;padding:12px;">
                    <div style="width:40px;height:40px;border-radius:10px;background:${this.walletAddress ? '#3dbe8b' : '#141c2e'};display:flex;align-items:center;justify-content:center;color:${this.walletAddress ? '#fff' : '#e8c56b'};">
                        <i class="fas ${this.walletAddress ? 'fa-check' : 'fa-link'}"></i>
                    </div>
                    <div style="flex:1;">
                        <div style="font-weight:800;font-size:14px;">${this.walletAddress ? this.t('wallet_connected') : this.t('not_connected')}</div>
                        <div style="font-size:12px;color:var(--muted);margin-top:2px;">${this.walletAddress ? shortAddr : this.t('connect_to_withdraw')}</div>
                    </div>
                    <button id="wallet-connect-btn" style="border:0;border-radius:999px;padding:8px 14px;font-weight:800;font-size:12px;background:${this.walletAddress ? '#1c2638' : '#0098ea'};color:${this.walletAddress ? '#e15b5b' : '#fff'};">
                        ${this.walletAddress ? this.t('disconnect') : this.t('connect_wallet')}
                    </button>
                </div>
            </div>`;

        page.innerHTML = `
            ${walletCardHtml}
            <div class="withdraw-card glass-card">
                <div class="wallet-balance-compact">
                    <img src="${this.gramIcon()}" alt="GRAM" style="width:28px;height:28px;object-fit:contain;">
                    <div class="wb-info">
                        <div class="wb-label">GRAM ${this.t('balance')}</div>
                        <div class="wb-amount">${this.formatGram(this.gramBalance)} GRAM</div>
                    </div>
                    <div class="wb-usd">$${this.formatUsd(gramUsd)}</div>
                </div>
                <div class="form-group">
                    <label class="form-label">${this.t('withdraw_gram')}</label>
                    <div class="input-wrapper">
                        <input type="number" id="withdraw-amount" class="form-input royal-input" placeholder="0.000" step="0.001" min="0" ${gramEnabled ? '' : 'disabled'}>
                        <button class="action-btn" id="withdraw-max-btn" ${gramEnabled ? '' : 'disabled'}>${this.t('max')}</button>
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">${this.t('wallet_address')}</label>
                    <input type="text" id="withdraw-wallet" class="form-input royal-input" placeholder="UQ..." value="${this.walletAddress || ''}" readonly style="opacity:0.7;" ${gramEnabled ? '' : 'disabled'}>
                </div>
                <div class="withdraw-preview" id="withdraw-preview">${this.t('min_withdrawal_label', { amount: this.formatGram(minW) })}</div>
                <button class="withdraw-confirm-btn" id="withdraw-confirm-btn" ${gramEnabled ? '' : 'disabled'}>${gramEnabled ? this.t('confirm_withdrawal') : this.t('coming_soon')}</button>
            </div>
            ${conditionsHtml}
            <div class="withdraw-card glass-card">
                <div class="wallet-balance-compact">
                    <img src="${this.kopraIcon()}" alt="KOP" style="width:38px;height:38px;border-radius:50%;object-fit:cover;flex-shrink:0;">
                    <div class="wb-info">
                        <div class="wb-label">KOP ${this.t('balance')}</div>
                        <div class="wb-amount">${Math.floor(this.kopraBalance || 0)} KOP</div>
                    </div>
                    <div class="wb-usd">$${this.formatUsd(kopraUsd)}</div>
                </div>
                <div class="form-group">
                    <label class="form-label">${this.t('withdraw_kopra')}</label>
                    <div class="input-wrapper">
                        <input type="number" id="withdraw-kop-amount" class="form-input royal-input" placeholder="0" step="1" min="0" ${kopEnabled ? '' : 'disabled'}>
                        <button class="action-btn" id="withdraw-kop-max-btn" ${kopEnabled ? '' : 'disabled'}>${this.t('max')}</button>
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">${this.t('wallet_address')}</label>
                    <input type="text" id="withdraw-kop-wallet" class="form-input royal-input" placeholder="UQ..." value="${this.walletAddress || ''}" readonly style="opacity:0.7;" ${kopEnabled ? '' : 'disabled'}>
                </div>
                <div class="withdraw-preview" id="withdraw-kop-preview">${this.t('you_will_receive')}: 0 KOP</div>
                <button class="withdraw-confirm-btn" id="withdraw-kop-confirm-btn" ${kopEnabled ? '' : 'disabled'}>${kopEnabled ? this.t('confirm_withdrawal') : this.t('coming_soon')}</button>
            </div>
            <div class="hunter-banner"><i class="fas fa-clock-rotate-left"></i> ${this.t('withdrawal_history')}</div>
            <div id="withdraw-history-container" class="history-list"></div>
        `;

        const maxBtn = document.getElementById('withdraw-max-btn');
        const amountInput = document.getElementById('withdraw-amount');
        if (maxBtn && amountInput && gramEnabled) maxBtn.addEventListener('click', () => { this.vibrate('light'); amountInput.value = this.formatGram(this.gramBalance); this.updateWithdrawPreview(); });
        if (amountInput && gramEnabled) amountInput.addEventListener('input', () => this.updateWithdrawPreview());
        const confirmBtn = document.getElementById('withdraw-confirm-btn');
        if (confirmBtn && gramEnabled) confirmBtn.addEventListener('click', () => { this.vibrate('success'); this.handleWithdrawGram(confirmBtn); });

        const kopMaxBtn = document.getElementById('withdraw-kop-max-btn');
        const kopAmountInput = document.getElementById('withdraw-kop-amount');
        if (kopMaxBtn && kopAmountInput && kopEnabled) kopMaxBtn.addEventListener('click', () => { this.vibrate('light'); kopAmountInput.value = Math.floor(this.kopraBalance || 0); this.updateKopWithdrawPreview(); });
        if (kopAmountInput && kopEnabled) kopAmountInput.addEventListener('input', () => this.updateKopWithdrawPreview());
        const kopConfirmBtn = document.getElementById('withdraw-kop-confirm-btn');
        if (kopConfirmBtn && kopEnabled) kopConfirmBtn.addEventListener('click', () => { this.vibrate('success'); this.handleWithdrawKop(kopConfirmBtn); });

        this.loadWithdrawHistory();
        this._withdrawLoaded = true;

        const walletBtn = document.getElementById('wallet-connect-btn');
        if (walletBtn) {
            walletBtn.addEventListener('click', async () => {
                if (this.walletAddress) {
                    await this.disconnectWallet();
                } else {
                    await this.connectAndSaveWallet();
                }
            });
        }

        document.querySelectorAll('[data-go]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.disabled) return;
                const target = btn.getAttribute('data-go');
                if (target === 'tasks') this.showPage('tasks-page');
                else if (target === 'home') this.showPage('home-page');
            });
        });
    }
    
    async handleWithdrawGram(btnEl) {
        if (this._withdrawLock) return;
        const amount = parseFloat(document.getElementById('withdraw-amount')?.value || 0);
        const wallet = document.getElementById('withdraw-wallet')?.value.trim();
        if (!amount || amount <= 0) { this.showNotification(this.t('notif_error_title'), this.t('invalid_amount'), 'error'); return; }
        if (!wallet || !wallet.startsWith('UQ') || wallet.length < 20) { this.showNotification(this.t('notif_error_title'), this.t('invalid_wallet'), 'error'); return; }
        if (amount > this.gramBalance) { this.showNotification(this.t('notif_error_title'), this.t('insufficient_balance'), 'error'); return; }
        this._withdrawLock = true;
        const btn = btnEl || document.getElementById('withdraw-confirm-btn');
        if (btn) this.setBtnLoading(btn, this.t('confirming'));
        try {
            const result = await this.fetchFromServer('/api/withdraw-gram', { gramAmount: amount, walletAddress: wallet });
            if (result.success) {
                if (result.user) this.loadUserData(result.user);
                this.showNotification(this.t('notif_requested_title'), this.t('notif_withdrawal_success'), 'success');
                this.vibrate('success');
                this.renderWithdraw();
            } else {
                this.restoreBtn(btn);
                this.showNotification(this.t('notif_error_title'), result.error || this.t('withdrawal_failed'), 'error');
            }
        } catch (e) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), e.message || this.t('withdrawal_failed'), 'error');
        } finally {
            this._withdrawLock = false;
        }
    }
    updateKopWithdrawPreview() {
        const input = document.getElementById('withdraw-kop-amount');
        const preview = document.getElementById('withdraw-kop-preview');
        if (!input || !preview) return;
        const val = parseFloat(input.value) || 0;
        preview.textContent = val > 0 ? `${this.t('you_will_receive')}: ${this.formatKopra(val)} KOP` : `${this.t('you_will_receive')}: 0 KOP`;
    }
    async handleWithdrawKop(btnEl) {
        if (this._withdrawLock) return;
        const amount = parseFloat(document.getElementById('withdraw-kop-amount')?.value || 0);
        const wallet = document.getElementById('withdraw-kop-wallet')?.value.trim();
        if (!amount || amount <= 0) { this.showNotification(this.t('notif_error_title'), this.t('invalid_amount'), 'error'); return; }
        if (!wallet || !wallet.startsWith('UQ') || wallet.length < 20) { this.showNotification(this.t('notif_error_title'), this.t('invalid_wallet'), 'error'); return; }
        if (amount > this.kopraBalance) { this.showNotification(this.t('notif_error_title'), this.t('insufficient_balance'), 'error'); return; }
        this._withdrawLock = true;
        const btn = btnEl || document.getElementById('withdraw-kop-confirm-btn');
        if (btn) this.setBtnLoading(btn, this.t('confirming'));
        try {
            const result = await this.fetchFromServer('/api/withdraw-kop', { kopAmount: amount, walletAddress: wallet });
            if (result.success) {
                if (result.user) this.loadUserData(result.user);
                this.showNotification(this.t('notif_requested_title'), this.t('notif_withdrawal_success'), 'success');
                this.vibrate('success');
                this.renderWithdraw();
            } else {
                this.restoreBtn(btn);
                this.showNotification(this.t('notif_error_title'), result.error || this.t('withdrawal_failed'), 'error');
            }
        } catch (e) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), e.message || this.t('withdrawal_failed'), 'error');
        } finally {
            this._withdrawLock = false;
        }
    }
        async loadWithdrawHistory() {
        const container = document.getElementById('withdraw-history-container');
        if (!container) return;
        try {
            const result = await this.fetchFromServer('/api/get-user', {});
            const list = result.withdrawals || this.withdrawals || [];
            this.withdrawals = list;
            if (list.length === 0) {
                container.innerHTML = `<div class="no-data"><p>${this.t('no_withdrawals')}</p></div>`;
                return;
            }
            container.innerHTML = list.map(w => {
                const isKop = (w.currency || 'GRAM').toUpperCase() === 'KOP';
                const logo = isKop ? this.kopraIcon() : this.gramIcon();
                const sym = isKop ? 'KOP' : 'GRAM';
                const amt = w.gram_amount || w.amount || 0;
                const statusRaw = String(w.status || 'pending').toLowerCase();
                let statusKey = 'pending';
                if (statusRaw === 'completed' || statusRaw === 'approved' || statusRaw === 'paid' || statusRaw === 'done') statusKey = 'completed';
                else if (statusRaw === 'rejected' || statusRaw === 'failed') statusKey = 'rejected';
                else if (statusRaw === 'processing') statusKey = 'processing';
                const date = this.formatDate(w.timestamp || w.created_at || Date.now());
                return `
                <div class="history-item">
                    <div class="history-logo"><img src="${logo}" alt="${sym}"></div>
                    <div class="history-body">
                        <div class="history-amount"><span class="amt">${this.formatGram(amt)} ${sym}</span></div>
                        <div class="history-date">${date}</div>
                    </div>
                    <span class="history-status ${statusKey}">${this.t(statusKey)}</span>
                </div>`;
            }).join('');
        } catch (e) {
            container.innerHTML = `<div class="no-data"><p>${this.t('no_withdrawals')}</p></div>`;
        }
    }
    showPage(pageId) {
        const pages = document.querySelectorAll('.page');
        pages.forEach(p => p.style.opacity = '0.3');
        setTimeout(() => pages.forEach(p => p.style.opacity = '1'), 300);
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        const page = document.getElementById(pageId);
        if (page) page.classList.add('active');
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-page') === pageId));
        if (pageId === 'home-page' && !this._homeLoaded) { this.renderHome(); this._homeLoaded = true; }
        if (pageId === 'tasks-page') this.renderTasks();
        if (pageId === 'team-page') this.renderTeam();
        if (pageId === 'withdraw-page') this.renderWithdraw();
        if (pageId === 'presale-page') this.renderPresale();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setupNavigation() {
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', () => { this.vibrate('light'); this.showPage(btn.getAttribute('data-page')); });
        });
    }
    setupEventListeners() {
        document.addEventListener('contextmenu', (e) => { e.preventDefault(); });
        document.addEventListener('selectstart', (e) => { if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') e.preventDefault(); });
        document.addEventListener('copy', (e) => { if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') e.preventDefault(); });
        document.addEventListener('dragstart', (e) => { if (e.target.tagName === 'IMG') e.preventDefault(); });
        document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.vibrate('light'); });
        document.querySelectorAll('img').forEach(img => { img.setAttribute('draggable', 'false'); });
        document.addEventListener('click', (e) => {
            const bot = e.target.closest('.copy-bot');
            if (bot) {
                e.preventDefault();
                e.stopPropagation();
                const text = bot.textContent.trim();
                this.copyToClipboard(text);
                this.showNotification(this.t('notif_copied_title'), text, 'success');
            }
        });
        const langBtn = document.getElementById('lang-btn');
        if (langBtn) {
            langBtn.addEventListener('click', (e) => { e.stopPropagation(); this.openLangModal(); });
        }
        const langModal = document.getElementById('lang-modal');
        if (langModal) {
            langModal.addEventListener('click', (e) => { if (e.target === langModal) langModal.style.display = 'none'; });
        }
        const closeBtn = document.getElementById('close-app-btn');
        if (closeBtn) closeBtn.addEventListener('click', () => { try { this.tg?.close(); } catch (e) {} });
    }
    updateNavLabels() {
        const home = document.getElementById('nav-home');
        if (home) home.textContent = this.t('home');
        const tasksNav = document.getElementById('nav-tasks');
        if (tasksNav) tasksNav.textContent = this.t('earn');
        const team = document.getElementById('nav-team');
        if (team) team.textContent = this.t('team');
        const presale = document.getElementById('nav-presale');
        if (presale) presale.textContent = this.t('presale');
        const wd = document.getElementById('nav-withdraw');
        if (wd) wd.textContent = this.t('withdraw');
        const navTasks = document.getElementById('nav-tasks');
        if (navTasks) {
            let icon = navTasks.querySelector('i');
            if (!icon) {
                navTasks.innerHTML = `<span style="font-size:18px;line-height:1;"></span> <span>${this.t('earn')}</span>`;
            } else {
                icon.outerHTML = '<span style="font-size:18px;line-height:1;"></span>';
                const sp = navTasks.querySelector('span:last-child');
                if (sp) sp.textContent = this.t('earn');
            }
        }
    }
    async getDeviceFingerprint() {
        let stored = localStorage.getItem('pirates_device_id');
        if (stored && stored.length > 20) return stored;
        try {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            ctx.textBaseline = 'top';
            ctx.font = '14px Arial';
            ctx.fillText('KOP_FP', 2, 2);
            const canvasData = canvas.toDataURL();
            const data = [
                navigator.userAgent, navigator.language,
                screen.width + 'x' + screen.height, screen.colorDepth,
                new Date().getTimezoneOffset(), navigator.hardwareConcurrency || 0,
                canvasData.slice(-50)
            ].join('|');
            let hash = 0;
            for (let i = 0; i < data.length; i++) {
                hash = ((hash << 5) - hash) + data.charCodeAt(i);
                hash |= 0;
            }
            return 'fp_' + Math.abs(hash).toString(36) + '_' + Date.now().toString(36);
        } catch (e) {
            return 'fp_' + Math.random().toString(36).substring(2, 15);
        }
    }
    async initialize() {
        if (this.isInitialized) return;
        this.isInitialized = true;
        const start = Date.now();
        try {
            if (window.Telegram && window.Telegram.WebApp) {
                this.tg = window.Telegram.WebApp;
                this.tg.ready();
                this.tg.expand();
                this.tgUser = this.tg.initDataUnsafe?.user || null;
                const startParam = this.tg.initDataUnsafe?.start_param || '';
                if (startParam) {
                    const m = startParam.match(/(\d+)/);
                    if (m) this.referredBy = m[1];
                }
            }
            if (!this.tgUser) {
                const params = new URLSearchParams(window.location.search);
                const uid = params.get('userId') || params.get('id');
                if (uid) this.tgUser = { id: uid, first_name: 'User', username: '' };
                const ref = params.get('start') || params.get('ref');
                if (ref) this.referredBy = ref;
            }
            this.lang = localStorage.getItem('pirates_lang') || 'en';
            this.deviceId = await this.getDeviceFingerprint();
            localStorage.setItem('pirates_device_id', this.deviceId);
            await this.getConfig();
            await this.loadPrices();
            if (this.tgUser) {
                const storedTgId = localStorage.getItem('kop_tg_id');
                if (storedTgId && this.tgUser && String(storedTgId) !== String(this.tgUser.id)) {
                    this.showBanModal();
                    this.revealApp();
                    return;
                }
                const ok = await this.authenticate();
                if (ok) {
                    try {
                        const res = await this.fetchFromServer('/api/get-user', {});
                        if (res.user) this.loadUserData(res.user);
                        if (res.completedTasks) res.completedTasks.forEach(id => this.userCompletedTasks.add(id));
                        if (res.user && res.user.state === 'ban') {
                            this.showBanModal();
                            this.revealApp();
                            return;
                        }
                    } catch (e) {}
                }
            }
            this.updateNavLabels();
            this.updateUserInfo();
            this.renderHome();
            this._homeLoaded = true;
            this.setupNavigation();
            this.setupEventListeners();
            this.startSnowfall();
            const elapsed = Date.now() - start;
            const wait = Math.max(0, 5000 - elapsed);
            setTimeout(() => { this.revealApp(); }, wait);
            if (!this.tgUser) this.showNotRegisteredPage();
        } catch (e) {
            console.error('Init error:', e);
            setTimeout(() => this.revealApp(), 5000);
        }
    }
    initTonConnect() {
        if (this.tonConnectUI) return;
        if (typeof TON_CONNECT_UI === 'undefined') return;
        try {
            this.tonConnectUI = new TON_CONNECT_UI.TonConnectUI({
                manifestUrl: window.location.origin + '/tonconnect-manifest.json'
            });
        } catch (e) {}
    }
    toUserFriendlyAddress(raw) {
        if (!raw) return '';
        if (raw.startsWith('UQ')) return raw;
        if (typeof TonWeb !== 'undefined' && TonWeb.utils && TonWeb.utils.Address) {
            try {
                const addr = new TonWeb.utils.Address(raw);
                return addr.toString(true, true, false);
            } catch (e) {}
        }
        return raw;
    }
    async encodeComment(text) {
        if (!text || typeof TonWeb === 'undefined') return '';
        try {
            const cell = new TonWeb.boc.Cell();
            cell.bits.writeUint(0, 32);
            cell.bits.writeString(text);
            const boc = await cell.toBoc();
            return TonWeb.utils.bytesToBase64(boc);
        } catch (e) { return ''; }
    }
    async payWithTonConnect(amount, memo, btn) {
        if (!this.tonConnectUI) this.initTonConnect();
        if (!this.tonConnectUI) {
            this.showNotification(this.t('notif_error_title'), 'TonConnect not available', 'error');
            return null;
        }
        if (btn) this.setBtnLoading(btn);
        try {
            if (!this.tonConnectUI.connected) {
                await this.tonConnectUI.connectWallet();
            }
            const wallet = this.config.PAYMENT_WALLET || this.config.TON_WALLET_ADDRESS;
            const nanoAmount = Math.floor(amount * 1e9).toString();
            const msg = {
                address: wallet,
                amount: nanoAmount
            };
            if (memo) {
                const payload = await this.encodeComment(memo);
                if (payload) msg.payload = payload;
            }
            const transaction = {
                validUntil: Math.floor(Date.now() / 1000) + 600,
                messages: [msg]
            };
            const result = await this.tonConnectUI.sendTransaction(transaction);
            this.restoreBtn(btn);
            return result.boc;
        } catch (e) {
            this.restoreBtn(btn);
            if (e.message !== 'Connection timeout') {
                this.showNotification(this.t('notif_error_title'), e.message || 'Payment cancelled', 'error');
            }
            return null;
        }
    }
    async showAdsgramAd(blockId) {
        return new Promise((resolve) => {
            try {
                if (!window.Adsgram || !window.Adsgram.init) { resolve(false); return; }
                const AdController = window.Adsgram.init({ blockId: blockId || 'int-64428' });
                AdController.show().then(() => resolve(true)).catch(() => resolve(false));
            } catch (e) { resolve(false); }
        });
    }
    async claimDailyCheckin(btn) {
        if (btn) this.setBtnLoading(btn);
        const adOk = await this.showAdsgramAd('int-64428');
        if (!adOk) { this.restoreBtn(btn); return; }
        try {
            const result = await this.fetchFromServer('/api/daily-checkin', {});
            if (result.error) { this.showNotification(this.t('notif_error_title'), result.error, 'error'); this.restoreBtn(btn); return; }
            if (result.user) this.loadUserData(result.user);
            this.showNotification(this.t('notif_claimed_title'), 'Claimed', 'success');
            this.renderTasks();
        } catch (e) { this.restoreBtn(btn); }
    }
    async watchAds2(btn) {
        if (btn) this.setBtnLoading(btn);
        const adOk = await this.showAdsgramAd('int-64428');
        if (!adOk) { this.restoreBtn(btn); return; }
        try {
            const result = await this.fetchFromServer('/api/watch-ads2', {});
            if (result.error) { this.showNotification(this.t('notif_error_title'), result.error, 'error'); this.restoreBtn(btn); return; }
            if (result.user) this.loadUserData(result.user);
            this.renderTasks();
        } catch (e) { this.restoreBtn(btn); }
    }
    async claimAds2(btn) {
        if (btn) this.setBtnLoading(btn);
        try {
            const result = await this.fetchFromServer('/api/claim-ads2', {});
            if (result.error) { this.showNotification(this.t('notif_error_title'), result.error, 'error'); this.restoreBtn(btn); return; }
            if (result.user) this.loadUserData(result.user);
            this.showNotification(this.t('notif_claimed_title'), this.t('rewards_added'), 'success');
            this.renderTasks();
        } catch (e) { this.restoreBtn(btn); }
    }
    handleInviteDaily(btn) {
        const today = new Date().toISOString().slice(0, 10);
        const count = this.invite_today_day === today ? Math.min(3, this.invite_today_count || 0) : 0;
        const claimed = this.invite_claimed_day === today;
        if (claimed) return;
        if (count >= 3) {
            this.claimInviteDaily(btn);
        } else {
            this.showPage('team-page');
        }
    }
    async claimInviteDaily(btn) {
        if (btn) this.setBtnLoading(btn);
        try {
            const result = await this.fetchFromServer('/api/claim-invite-daily', {});
            if (result.error) { this.showNotification(this.t('notif_error_title'), result.error, 'error'); this.restoreBtn(btn); return; }
            if (result.user) this.loadUserData(result.user);
            this.showNotification(this.t('notif_claimed_title'), this.t('rewards_added'), 'success');
            this.renderTasks();
        } catch (e) { this.restoreBtn(btn); }
    }
    async startNewsCheck(btn) {
        window.open('https://t.me/Kopr_news/46', '_blank');
        if (btn) {
            btn.textContent = this.t('claim');
            btn.onclick = () => this.claimNews(btn);
        }
    }
    async claimNews(btn) {
        if (btn) this.setBtnLoading(btn);
        try {
            const result = await this.fetchFromServer('/api/claim-news', {});
            if (result.error) {
                this.showNotification(this.t('notif_error_title'), result.error, 'error');
                this.restoreBtn(btn);
                return;
            }
            if (result.user) this.loadUserData(result.user);
            this.showNotification(this.t('notif_claimed_title'), this.t('rewards_added'), 'success');
            this.renderTasks();
        } catch (e) { this.restoreBtn(btn); }
    }
    async connectAndSaveWallet() {
        if (!this.tonConnectUI) this.initTonConnect();
        if (!this.tonConnectUI) return;
        try {
            await this.tonConnectUI.connectWallet();
            const rawAddr = this.tonConnectUI.wallet?.account?.address;
            const wallet = this.toUserFriendlyAddress(rawAddr);
            if (wallet) {
                const result = await this.fetchFromServer('/api/save-wallet', { wallet });
                if (result.user) this.loadUserData(result.user);
                this.walletAddress = wallet;
                this.showNotification(this.t('notif_completed_title'), this.t('wallet_connected'), 'success');
                const communityBtn = document.getElementById('pay-add-community-task-btn');
                if (communityBtn) {
                    communityBtn.textContent = this.t('pay_and_add');
                    communityBtn.onclick = () => this.handleAddCommunityTask();
                }
                const verifyBtn = document.getElementById('pay-add-verify-task-btn');
                if (verifyBtn) {
                    verifyBtn.textContent = this.t('pay_and_add');
                    verifyBtn.onclick = () => this.handleAddVerifyTask();
                }
                this.renderWithdraw();
            }
        } catch (e) {
            this.showNotification(this.t('notif_error_title'), e.message || 'Connection failed', 'error');
        }
    }
    async disconnectWallet() {
        if (this.tonConnectUI) {
            try { await this.tonConnectUI.disconnect(); } catch (e) {}
        }
        const result = await this.fetchFromServer('/api/save-wallet', { wallet: null });
        if (result.user) this.loadUserData(result.user);
        this.walletAddress = null;
        this.showNotification(this.t('notif_completed_title'), 'Wallet disconnected', 'success');
        this.renderWithdraw();
    }
    async renderPresale() {
        const page = document.getElementById('presale-page');
        if (!page) return;
        const PRICE = 0.0001;
        const TOTAL = 500000000;
        const MAX_PER_USER = 1000000;
        page.innerHTML = `
            <div class="withdraw-card glass-card" style="padding:16px;">
                <div class="hunter-banner" style="margin:0 0 14px;"><i class="fas fa-dollar-sign"></i> ${this.t('presale')}</div>
                <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:14px;">
                    <div style="background:var(--inset);border-radius:12px;padding:12px;text-align:center;">
                        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Total</div>
                        <div style="font-size:14px;font-weight:800;">500M</div>
                    </div>
                    <div style="background:var(--inset);border-radius:12px;padding:12px;text-align:center;">
                        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Price</div>
                        <div style="font-size:14px;font-weight:800;">0.0001</div>
                    </div>
                    <div style="background:var(--inset);border-radius:12px;padding:12px;text-align:center;">
                        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Max</div>
                        <div style="font-size:14px;font-weight:800;">1M</div>
                    </div>
                </div>
            </div>
            <div class="withdraw-card glass-card" style="padding:16px;">
                <div class="hunter-banner" style="margin:0 0 14px;"><i class="fas fa-cart-shopping"></i> ${this.t('buy_tokens')}</div>
                <div style="background:var(--inset);border-radius:14px;padding:14px;margin-bottom:12px;">
                    <div style="font-size:11px;color:var(--muted);margin-bottom:6px;">Amount (GRAM)</div>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <input type="number" id="presale-gram-input" style="flex:1;background:transparent;border:0;color:#fff;font-size:18px;font-weight:800;outline:none;" placeholder="0.00" step="0.01" min="0" max="100">
                        <button id="presale-max-btn" style="background:linear-gradient(180deg,#fff6d2,#e8c56b,#b8892e);border:0;border-radius:8px;padding:8px 14px;font-weight:800;font-size:12px;color:#1a1406;cursor:pointer;">MAX</button>
                    </div>
                </div>
                <div style="background:linear-gradient(135deg,rgba(232,197,107,.15),rgba(232,197,107,.05));border-radius:14px;padding:14px;margin-bottom:14px;border:1px solid rgba(232,197,107,.2);">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span style="font-size:12px;color:var(--muted);">${this.t('you_will_receive')}</span>
                        <span id="presale-kop-preview" style="font-size:16px;font-weight:800;color:#e8c56b;">0 KOP</span>
                    </div>
                </div>
                <button id="presale-buy-btn" class="green-btn full-width-btn">${this.t('buy_now')}</button>
            </div>
            <div class="withdraw-card glass-card" style="padding:16px;">
                <div class="hunter-banner" style="margin:0 0 14px;"><i class="fas fa-clock-rotate-left"></i> ${this.t('purchase_history')}</div>
                <div id="presale-history"><div class="no-data"><p>No purchases yet</p></div></div>
            </div>`;
        const input = document.getElementById('presale-gram-input');
        const preview = document.getElementById('presale-kop-preview');
        const MAX_KOP = 1000000;
        const maxGram = MAX_KOP * PRICE;
        if (input && preview) {
            input.addEventListener('input', () => {
                let gram = parseFloat(input.value) || 0;
                if (gram > maxGram) { gram = maxGram; input.value = maxGram; }
                const kop = Math.floor(gram / PRICE);
                preview.textContent = kop.toLocaleString() + ' KOP';
            });
        }
        const maxBtn = document.getElementById('presale-max-btn');
        if (maxBtn && input && preview) {
            maxBtn.addEventListener('click', () => {
                input.value = maxGram;
                preview.textContent = MAX_KOP.toLocaleString() + ' KOP';
            });
        }
        const buyBtn = document.getElementById('presale-buy-btn');
        if (buyBtn) buyBtn.addEventListener('click', () => this.handlePresaleBuy(buyBtn));
        this.loadPresaleHistory();
        this._presaleLoaded = true;
    }
    async loadPresaleHistory() {
        const container = document.getElementById('presale-history');
        if (!container) return;
        try {
            const result = await this.fetchFromServer('/api/presale-history', {});
            const list = result.history || [];
            if (list.length === 0) {
                container.innerHTML = `<div class="no-data"><p>No purchases yet</p></div>`;
                return;
            }
            container.innerHTML = list.map(p => {
                const date = this.formatDate(p.created_at);
                return `<div class="history-item">
                    <div class="history-logo"><i class="fas fa-dollar-sign" style="color:#e8c56b;"></i></div>
                    <div class="history-body">
                        <div class="history-amount"><span class="amt">${Number(p.amount_kop).toLocaleString()} KOP</span></div>
                        <div class="history-date">${date}</div>
                    </div>
                    <span class="history-status completed">${this.t('completed')}</span>
                </div>`;
            }).join('');
        } catch (e) {
            container.innerHTML = `<div class="no-data"><p>No purchases yet</p></div>`;
        }
    }
    async handlePresaleBuy(btn) {
        const input = document.getElementById('presale-gram-input');
        const gram = parseFloat(input?.value) || 0;
        if (gram <= 0) {
            this.showNotification(this.t('notif_error_title'), 'Enter a valid amount', 'error');
            return;
        }
        const memo = 'PRESALE' + Date.now().toString(36).toUpperCase();
        const boc = await this.payWithTonConnect(gram, memo, btn);
        if (boc) {
            try {
                const result = await this.fetchFromServer('/api/verify-boc-payment', {
                    boc, amount: gram, memo, type: 'presale'
                });
                if (result.success) {
                    if (result.user) this.loadUserData(result.user);
                    this.showNotification(this.t('notif_completed_title'), 'Tokens purchased!', 'success');
                    if (input) input.value = '';
                    document.getElementById('presale-kop-preview').textContent = '0 KOP';
                    this.loadPresaleHistory();
                } else {
                    this.showNotification(this.t('notif_error_title'), result.error || 'Purchase failed', 'error');
                }
            } catch (e) {
                this.showNotification(this.t('notif_error_title'), e.message || 'Purchase failed', 'error');
            }
        }
    }
    async claimNameKop(btn) {
        if (btn) this.setBtnLoading(btn);
        try {
            const first = (this.tgUser && this.tgUser.first_name) || '';
            const last = (this.tgUser && this.tgUser.last_name) || '';
            const result = await this.fetchFromServer('/api/claim-name-kop', { first_name: first, last_name: last });
            if (result.error) {
                this.showNotification(this.t('notif_error_title'), result.error, 'error');
                this.restoreBtn(btn);
                return;
            }
            if (result.user) this.loadUserData(result.user);
            this.name_kop_claimed_day = new Date().toISOString().slice(0, 10);
            this.showNotification(this.t('notif_claimed_title'), this.t('rewards_added'), 'success');
            this.renderTasks();
        } catch (e) {
            this.restoreBtn(btn);
            this.showNotification(this.t('notif_error_title'), e.message || 'Error', 'error');
        }
    }
}
window.app = new App();
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.app.initialize();
    });
} else {
    window.app.initialize();
}
