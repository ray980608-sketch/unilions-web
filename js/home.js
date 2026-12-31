// 首頁：今日比賽卡片、戰績表、球員異動／週報／影片
(() => {
async function load(file) {
    const response = await fetch('data/' + file);
    if (!response.ok) throw new Error('找不到 data/' + file);
    return response.json();
}

// 台灣時間的今天，格式和 schedule.json 一樣（2026/08/15）
function todayInTaiwan() {
    return new Date().toLocaleDateString('zh-TW', {
        timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit'
    });
}

/* ---------- 今日比賽／下一場 ---------- */
// 當天沒打成的比賽：時間換成狀況，按鈕換成說明
const OFF_NOTES = { 延賽: '<span>今日比賽延賽，</span><span>補賽時間請留意官方公告</span>', 保留: '<span>本場保留比賽，</span><span>續賽時間請留意官方公告</span>' };

function gameCardHTML(title, game) {
    const offNote = OFF_NOTES[game.status];
    const final = game.homeScore !== undefined;
    return `
        <h2 class="section-title underline">${title}</h2>
        <div class="matchup-ticket-v6">
            <div class="m-header-v6">
                <span class="m-date">${game.date}</span>
                <span class="m-id-tag">${game.id}</span>
            </div>
            <div class="m-content-v6">
                <div class="team-v6">
                    <img src="${game.awayLogo}" class="m-logo-v6">
                    <span class="side-v6">AWAY</span>
                </div>
                <div class="vs-v6">
                    <span class="vs-txt-v6${final ? ' score' : ''}">${final ? `${game.awayScore} : ${game.homeScore}` : 'VS'}</span>
                    <span class="time-v6${offNote ? ' off' : ''}">${offNote ? game.status : final ? '比賽結束' : game.time}</span>
                </div>
                <div class="team-v6">
                    <img src="${game.homeLogo}" class="m-logo-v6">
                    <span class="side-v6">HOME</span>
                </div>
            </div>
            <div class="m-footer-v6">
                <p class="venue-v6">📍 ${game.venue}</p>
                ${offNote ? `<p class="off-note">${offNote}</p>` : `<a href="${game.link}" target="_blank" class="watch-now-btn">
                    ${game.linkText || '📺 前往 CPBL TV 觀看'}
                </a>`}
            </div>
        </div>`;
}

function seasonEndHTML(year) {
    return `
        <h2 class="section-title underline">賽事公告 NOTICE</h2>
        <div class="matchup-ticket-v6 season-end">
            <p class="season-end-title">🦁 ${year} 賽季已圓滿結束</p>
            <p>感謝一號隊友整季的應援！</p>
            <p>約好球場相遇，明年見！</p>
        </div>`;
}

// 目前公布的比賽都打完了，但例行賽還沒公布
function comingSoonHTML(year) {
    return `
        <h2 class="section-title underline">賽事公告 NOTICE</h2>
        <div class="matchup-ticket-v6 season-end">
            <p class="season-end-title">🦁 ${year} 賽程即將公布</p>
            <p>新球季的比賽公布後，</p>
            <p>會自動顯示在這裡！</p>
        </div>`;
}

async function renderMatch() {
    const games = (await load('schedule.json')).sort((a, b) => a.date.localeCompare(b.date));
    const today = todayInTaiwan();
    // 今天的比賽就算延賽也要顯示；之後的比賽跳過已經延賽的
    const next = games.find(game => game.date === today || (game.date > today && !OFF_NOTES[game.status]));
    const year = games[games.length - 1].date.slice(0, 4);
    const seasonPublished = games.some(game => game.date.startsWith(year) && game.venue.includes('例行賽'));
    document.querySelector('.match-side').innerHTML = next
        ? gameCardHTML(next.date === today ? '今日比賽 TODAY' : '下一場 NEXT GAME', next)
        : seasonPublished ? seasonEndHTML(year) : comingSoonHTML(year);
}

/* ---------- 戰績表：全年度／上半季／下半季 ---------- */
const HALF_GAMES = 60; // 每隊半季的場數
const PERIODS = { full: '全年度', first: '上半季', second: '下半季' };

// 某段期間的排名、勝率、勝差，全年度＝上半季＋下半季
function rankTeams(teams, period) {
    const rows = teams.map(team => {
        const halves = (period === 'full' ? ['first', 'second'] : [period])
            .map(half => team[half].split('-').map(Number));
        const [win, loss, draw] = [0, 1, 2].map(i => halves.reduce((sum, half) => sum + half[i], 0));
        return { ...team, win, loss, draw, games: win + loss + draw, rate: win / (win + loss || 1) };
    }).sort((a, b) => b.rate - a.rate);

    return rows.map(row => ({
        ...row,
        rank: rows.findIndex(other => other.rate === row.rate) + 1, // 勝率相同就並列
        behind: ((rows[0].win - row.win) + (row.loss - rows[0].loss)) / 2
    }));
}

async function renderStandings() {
    const { year, teams } = await load('standings.json');
    const tables = Object.fromEntries(Object.keys(PERIODS).map(period => [period, rankTeams(teams, period)]));
    const secondStarted = tables.second.some(row => row.games > 0);
    const seasonOver = tables.second.every(row => row.games >= HALF_GAMES);
    const tabs = document.getElementById('standings-tabs');

    document.getElementById('standings-year').textContent = year;
    tabs.innerHTML = Object.entries(PERIODS).map(([period, name]) => `
        <button type="button" class="season-tab" data-period="${period}">${name}</button>`).join('');

    function show(period) {
        tabs.querySelectorAll('button').forEach(tab =>
            tab.setAttribute('aria-pressed', tab.dataset.period === period));

        // 近況是「目前」的連勝連敗，下半季開打後就不屬於上半季
        const showStreak = period !== 'first' || !secondStarted;

        const started = tables[period].some(row => row.games > 0);

        document.getElementById('standings-body').innerHTML = tables[period].map(row => {
            // 還沒開打的球隊，數字全部顯示 -；全聯盟都還沒開打時，排名並列第 1
            const cells = row.games === 0 ? [started ? '-' : 1, ...Array(5).fill('-')] : [
                row.rank,
                row.games,
                `${row.win}-${row.loss}-${row.draw}`,
                row.rate.toFixed(3),
                row.behind === 0 ? '-' : row.behind,
                showStreak ? row.streak : '-'
            ];
            return `
            <tr ${row.team.includes('統一') ? 'class="highlight"' : ''}>
                <td class="rank-num">${cells[0]}</td>
                <td>
                    <div class="team-name">
                        <img src="${row.icon}" alt="" class="team-icon">
                        ${row.team}
                    </div>
                </td>
                ${cells.slice(1).map(cell => `<td>${cell}</td>`).join('')}
            </tr>`;
        }).join('');
    }

    tabs.addEventListener('click', event => {
        const tab = event.target.closest('button');
        if (tab) show(tab.dataset.period);
    });

    // 球季中先顯示正在打的半季，打完後顯示全年度
    show(seasonOver ? 'full' : secondStarted ? 'second' : 'first');
}

/* ---------- 球員異動、週報、影片 ---------- */
async function renderFocus() {
    const { rosterMovement, weeklyReport, youtubeVideo } = await load('home_focus.json');

    document.getElementById('move-date').innerText = rosterMovement.date;
    document.getElementById('move-title').innerText = rosterMovement.title;
    document.getElementById('movement-list-wrap').innerHTML = rosterMovement.list.map(player => `
        <div class="movement-item-row">
            <span class="p-name p-name-mobile">${player.name}</span>
            <span class="p-status ${/降|離隊|洽談/.test(player.status) ? 'badge-down' : 'badge-up'} p-status-mobile">${player.status}</span>
        </div>`).join('');

    document.getElementById('weekly-report-card').innerHTML = `
        <div class="news-image">
            <img src="${weeklyReport.image}" alt="${weeklyReport.title}">
        </div>
        <div class="news-card-content">
            <span class="date">${weeklyReport.date}</span>
            <h3>${weeklyReport.title}</h3>
            <p>${weeklyReport.summary}</p>
            <a href="${weeklyReport.link}" class="read-more">閱讀更多 &rarr;</a>
        </div>`;

    // 先顯示封面圖，點擊後才載入 YouTube 播放器（video-cover.js）
    const videoId = new URL(youtubeVideo.embedUrl).pathname.split('/').pop();
    document.getElementById('youtube-card').innerHTML = `
        <div class="video-wrapper">
            <button type="button" class="video-cover" data-embed="${youtubeVideo.embedUrl}" aria-label="播放影片：${youtubeVideo.title}">
                <img src="https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg" alt="">
                <span class="video-play"></span>
            </button>
        </div>
        <div class="news-card-content">
            <span class="date">${youtubeVideo.date}</span>
            <h3>${youtubeVideo.title}</h3>
            <p>${youtubeVideo.summary}</p>
            <a href="${youtubeVideo.btnLink}" target="_blank" class="read-more">${youtubeVideo.btnText} &rarr;</a>
        </div>`;
}

// 三個區塊各自載入，其中一個失敗不會影響其他區塊
[renderMatch, renderStandings, renderFocus].forEach(render =>
    render().catch(error => console.warn('首頁資料讀取失敗:', error)));
})();
