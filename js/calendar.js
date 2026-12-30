// 賽程月曆：賽程頁（calendar.html）和首頁的「本月賽程」共用
// 賽程改 data/schedule.json、主題日改 data/themes.json，兩頁會自動更新
(() => {
const LIONS = '統一獅';
const WEEK = '日一二三四五六';
const VENUES = [['成棒副', '亞太副'], ['亞太', '亞太主'], ['洲際', '洲際'], ['澄清湖', '澄清湖'], ['桃園', '樂天桃園'], ['新莊', '新莊'],
    ['天母', '天母'], ['嘉義', '嘉義市'], ['大巨蛋', '大巨蛋'], ['台東', '台東'], ['斗六', '斗六']];

let games = [], themes = [], month = '', filter = 'all';
const $ = id => document.getElementById(id);

const isHome = g => g.homeTeam === LIONS;
const themeOf = g => isHome(g) ? themes.findIndex(t => t.dates.includes(g.date)) : -1;
const weekday = date => WEEK[new Date(date).getDay()];
const shortDate = date => date.slice(5).split('/').map(Number).join('/');

function shortVenue(g) {
    const name = g.venue.split('<br>')[0];
    const hit = VENUES.find(v => name.includes(v[0]));
    return hit ? hit[1] : name;
}

// 勝敗：回傳 [樣式, 文字]，還沒打完的比賽回傳 null
function resultOf(g) {
    if (g.homeScore === undefined) return null;
    const us = isHome(g) ? g.homeScore : g.awayScore;
    const them = isHome(g) ? g.awayScore : g.homeScore;
    const r = us > them ? ['win', '勝'] : us < them ? ['lose', '敗'] : ['tie', '和'];
    return [r[0], `${r[1]} ${us}:${them}`];
}

// 中華職棒官網的成績看板：由年份、賽別、場次編號組成網址；交流賽等沒有看板的比賽回傳空字串
const BOX_KINDS = { 熱身賽: 'G', 季後挑戰賽: 'E', 台灣大賽: 'C' };
function boxLink(g) {
    if (!/^G\d+$/.test(g.id) || g.venue.includes('交流賽')) return '';
    const kind = Object.keys(BOX_KINDS).find(name => g.venue.includes(name));
    const url = `https://www.cpbl.com.tw/box/index?gameSno=${Number(g.id.slice(1))}&year=${g.date.slice(0, 4)}&kindCode=${BOX_KINDS[kind] || 'A'}`;
    return `<a class="cal-link" href="${url}" target="_blank" rel="noopener" aria-label="${shortDate(g.date)} ${g.awayTeam} 對 ${g.homeTeam}，看中職成績看板"></a>`;
}

function gameHTML(g) {
    const home = isHome(g), result = resultOf(g), t = themeOf(g);
    const kind = ['熱身賽', '交流賽'].find(name => g.venue.includes(name));
    const tags = [];
    if (result) tags.push(`<span class="cal-result ${result[0]}">${result[1]}</span>`);
    if (g.status) tags.push(`<span class="cal-status">${g.status}</span>`);
    if (kind) tags.push(`<span class="cal-status">${kind}</span>`);
    return `
        <img class="cal-logo" src="${home ? g.awayLogo : g.homeLogo}" alt="">
        <div class="cal-info">
            <p class="cal-team"><span>${home ? 'vs' : '@'}</span> ${home ? g.awayTeam : g.homeTeam}</p>
            <p class="cal-place">${shortVenue(g)} ${g.time}</p>
            <p class="cal-tags">${tags.join('')}</p>
        </div>
        ${t >= 0 ? `<button type="button" class="cal-theme" data-theme="${t}">${themes[t].name}</button>` : ''}`;
}

// 一天的格子；g 是當天要顯示的比賽，沒有就留空
function dayHTML(date, g, extra = '') {
    const [, m, d] = date.split('/').map(Number);
    const cls = ['cal-day', g ? 'has-game' : 'empty'];
    if (g && isHome(g)) cls.push('home');
    if (g && themeOf(g) >= 0) cls.push('themed');
    return `<div class="${cls.join(' ')}">
        <p class="cal-date"><span class="cal-m">${m}/</span>${d}<span class="cal-w">週${weekday(date)}</span></p>
        ${g ? gameHTML(g) + boxLink(g) + extra : ''}</div>`;
}

// 首頁手機版：格子只放隊徽，點選後在月曆下方顯示該場資訊
function pickGame(date) {
    $('cal-detail').innerHTML = dayHTML(date, games.find(g => g.date === date));
    document.querySelectorAll('.cal-pick').forEach(b => b.setAttribute('aria-pressed', b.dataset.date === date));
}

function renderMonth() {
    const [y, m] = month.split('/').map(Number);
    const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7;   // 星期一開頭
    const days = new Date(y, m, 0).getDate();
    let html = '<div class="cal-day blank"></div>'.repeat(blanks), shown = 0;

    for (let d = 1; d <= days; d++) {
        const date = `${month}/${String(d).padStart(2, '0')}`;
        const g = games.find(x => x.date === date);
        const show = g && (filter === 'all' || (filter === 'home' && isHome(g)) || (filter === 'theme' && themeOf(g) >= 0));
        if (show) shown++;
        const pick = show && !isFullPage
            ? `<button type="button" class="cal-pick" data-date="${date}" aria-label="${m}/${d} ${isHome(g) ? 'vs ' + g.awayTeam : '@ ' + g.homeTeam}"></button>` : '';
        html += dayHTML(date, show && g, pick);
    }
    if (!shown) html += '<p class="cal-none">這個月沒有符合條件的比賽</p>';
    $('cal-grid').innerHTML = html;
    document.querySelector('.cal-hint').hidden = !document.querySelector('.cal-grid .cal-link');

    const rec = { win: 0, lose: 0, tie: 0 };
    games.filter(g => g.date.startsWith(month)).forEach(g => { const r = resultOf(g); if (r) rec[r[0]]++; });
    const title = $('cal-title');
    if (title) title.textContent = `${y} 年 ${m} 月`;
    $('cal-record').textContent = rec.win + rec.lose + rec.tie ? `本月 ${rec.win} 勝 ${rec.lose} 敗${rec.tie ? ` ${rec.tie} 和` : ''}` : '';
}

function themeHTML(t) {
    const rows = t.dates.map(d => {
        const g = games.find(x => x.date === d && isHome(x));
        const r = g && resultOf(g);
        const end = !g ? '' : r ? `<span class="cal-result ${r[0]}">${r[1]}</span>` : g.status ? `<span class="cal-status">${g.status}</span>` : '';
        return `<li><strong>${shortDate(d)}（${weekday(d)}）</strong><span>${g ? `${g.time} vs ${g.awayTeam}` : ''}</span>${end}</li>`;
    }).join('');
    return `<h3>${t.name}</h3><p class="theme-venue">📍 ${t.venue}</p><p>${t.desc}</p><ul>${rows}</ul>`;
}

function renderThemes() {
    $('theme-view').innerHTML = [...new Set(themes.map(t => t.half))].map(h =>
        `<h3 class="theme-half">${h}</h3><div class="theme-grid">${themes.filter(t => t.half === h).map(t => `<article class="theme-card">${themeHTML(t)}</article>`).join('')}</div>`).join('');
}

function openTab(key) {
    document.querySelectorAll('#cal-tabs .tab-button').forEach(b => b.classList.toggle('active', b.dataset.tab === key));
    const isTheme = key === 'theme';
    $('theme-view').hidden = !isTheme;
    $('cal-view').hidden = isTheme;
    $('cal-year').textContent = (isTheme ? themes[0].dates[0] : key).slice(0, 4);
    if (!isTheme) { month = key; renderMonth(); }
}

// 首頁沒有月份按鈕，只顯示一個月
const isFullPage = !!$('cal-tabs');
if (isFullPage) {
    $('cal-tabs').addEventListener('click', e => { if (e.target.dataset.tab) openTab(e.target.dataset.tab); });

    document.querySelector('.cal-filters').addEventListener('click', e => {
        if (!e.target.dataset.filter) return;
        filter = e.target.dataset.filter;
        document.querySelectorAll('.cal-filter').forEach(b => {
            b.classList.toggle('active', b === e.target);
            b.setAttribute('aria-pressed', b === e.target);
        });
        renderMonth();
    });
}

// 點主題日標籤跳出的介紹視窗
document.body.insertAdjacentHTML('beforeend', `
    <dialog class="theme-dialog" id="theme-dialog">
        <button type="button" class="theme-close" aria-label="關閉">✕</button>
        <div id="theme-dialog-body"></div>
    </dialog>`);

document.addEventListener('click', e => {
    if (e.target.matches('.cal-pick')) pickGame(e.target.dataset.date);
    if (!e.target.matches('.cal-theme')) return;
    $('theme-dialog-body').innerHTML = themeHTML(themes[e.target.dataset.theme]);
    $('theme-dialog').showModal();
});
// 點 ✕ 或視窗外面都可以關閉
$('theme-dialog').addEventListener('click', e => {
    if (e.target === $('theme-dialog') || e.target.closest('.theme-close')) $('theme-dialog').close();
});

async function loadCalendar() {
    try {
        const [s, t] = await Promise.all(['data/schedule.json', 'data/themes.json'].map(async f => {
            const r = await fetch(f);
            if (!r.ok) throw new Error('找不到 ' + f);
            return r.json();
        }));
        games = s.filter(g => g.homeTeam === LIONS || g.awayTeam === LIONS);
        themes = t;
        const months = [...new Set(games.map(g => g.date.slice(0, 7)))].sort();
        const now = new Date();
        const current = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;

        if (!isFullPage) {
            // 首頁：顯示當月；當月沒比賽就顯示下一個有比賽的月份，球季結束則停在最後一個月
            month = months.find(m => m >= current) || months[months.length - 1];
            renderMonth();
            // 預設選今天或下一場，都打完了就選最後一場
            const inMonth = games.filter(g => g.date.startsWith(month));
            const today = `${current}/${String(now.getDate()).padStart(2, '0')}`;
            pickGame((inMonth.find(g => g.date >= today) || inMonth[inMonth.length - 1]).date);
            return;
        }

        // 跨年度的月份，按鈕上加註年份
        const label = m => (m.slice(0, 4) === months[0].slice(0, 4) ? '' : `${m.slice(0, 4)}年`) + `${Number(m.slice(5))}月`;
        $('cal-tabs').innerHTML = months.map(m => `<button type="button" class="tab-button" data-tab="${m}">${label(m)}</button>`).join('')
            + '<button type="button" class="tab-button" data-tab="theme">主題日</button>';
        renderThemes();
        // 賽程頁：停在當月或下一個有比賽的月份，都打完了就停在第一個月
        openTab(months.find(m => m >= current) || months[0]);
    } catch (error) {
        console.warn('賽程讀取失敗:', error);
        $('cal-grid').innerHTML = '<p class="cal-none">賽程暫時讀取不到，請稍後再試</p>';
    }
}
loadCalendar();
})();
