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
function gameCardHTML(title, game) {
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
                    <span class="vs-txt-v6">VS</span>
                    <span class="time-v6">${game.time}</span>
                </div>
                <div class="team-v6">
                    <img src="${game.homeLogo}" class="m-logo-v6">
                    <span class="side-v6">HOME</span>
                </div>
            </div>
            <div class="m-footer-v6">
                <p class="venue-v6">📍 ${game.venue}</p>
                <a href="${game.link}" target="_blank" class="watch-now-btn">
                    📺 前往 CPBL TV 觀看
                </a>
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

async function renderMatch() {
    const games = (await load('schedule.json')).sort((a, b) => a.date.localeCompare(b.date));
    const today = todayInTaiwan();
    const next = games.find(game => game.date >= today);
    document.querySelector('.match-side').innerHTML = next
        ? gameCardHTML(next.date === today ? '今日比賽 TODAY' : '下一場 NEXT GAME', next)
        : seasonEndHTML(games[games.length - 1].date.slice(0, 4));
}

/* ---------- 戰績表 ---------- */
async function renderStandings() {
    const rate = team => team.win / (team.win + team.loss);
    const teams = (await load('standings.json')).sort((a, b) => rate(b) - rate(a));
    const first = teams[0];

    document.getElementById('standings-body').innerHTML = teams.map((team, index) => {
        // 勝差：[(第一名勝 - 該隊勝) + (該隊敗 - 第一名敗)] / 2
        const behind = ((first.win - team.win) + (team.loss - first.loss)) / 2;
        return `
            <tr ${team.team.includes('統一') ? 'class="highlight"' : ''}>
                <td class="rank-num">${index + 1}</td>
                <td class="team-name">
                    <img src="${team.icon}" alt="${team.team}" class="team-icon">
                    ${team.team}
                </td>
                <td>${team.win + team.loss + team.draw}</td>
                <td>${team.win}-${team.loss}-${team.draw}</td>
                <td>${rate(team).toFixed(3)}</td>
                <td>${behind === 0 ? '-' : behind}</td>
                <td>${team.streak}</td>
            </tr>`;
    }).join('');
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
