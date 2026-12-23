// 新聞內頁：依 data/weekly_news.json 產生獅子軍週報
(() => {
const $ = id => document.getElementById(id);
const listHTML = items => items.map(item => `<li>${item}</li>`).join('');

function gameHTML(game) {
    return `
        <div class="game-item">
            <p class="game-header">${game.date} — ${game.title}</p>
            <p class="game-details">${game.details}</p>
            ${game.videoLink ? `<a href="${game.videoLink}" target="_blank" class="video-btn">🎬 ${game.videoTitle}</a>` : ''}
        </div>`;
}

async function renderReport() {
    const response = await fetch('../data/weekly_news.json');
    if (!response.ok) throw new Error('找不到 data/weekly_news.json');
    const data = await response.json();

    $('main-title').innerText = `▍獅子軍週報 ${data.weekRange} ▍`;
    $('banner-img').src = data.bannerImg;
    $('rec-1st').innerText = data.record1st;
    $('rec-2nd').innerText = data.record2nd;
    $('first-team-wrap').innerHTML = data.firstTeamGames.map(gameHTML).join('');
    $('second-team-wrap').innerHTML = data.secondTeamGames.map(gameHTML).join('');
    $('up-1st-list').innerHTML = listHTML(data.upcoming1st);
    $('up-2nd-list').innerHTML = listHTML(data.upcoming2nd);
    $('up-event').innerText = data.upcomingEvent;
}

renderReport().catch(error => console.warn('週報讀取失敗:', error));
})();
