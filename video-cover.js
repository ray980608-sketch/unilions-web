// 影片封面：先顯示封面圖，點擊後才載入 YouTube 播放器 (首頁、應援專區共用)
// 用法：<button class="video-cover" data-embed="YouTube 嵌入網址" aria-label="播放影片：標題">

document.addEventListener('click', event => {
    const cover = event.target.closest('.video-cover');
    if (!cover) return;

    const url = new URL(cover.dataset.embed);
    url.searchParams.set('autoplay', '1');

    const player = document.createElement('iframe');
    player.src = url.href;
    player.title = cover.getAttribute('aria-label').replace('播放影片：', '');
    player.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.allowFullscreen = true;
    cover.replaceWith(player);
});

// 影片沒有高畫質封面時，YouTube 會回傳 120px 寬的灰色小圖，這時改用一般封面
function useFallbackCover(event) {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !img.closest('.video-cover')) return;
    if (event.type === 'load' && img.naturalWidth > 120) return;
    if (img.src.includes('maxresdefault')) img.src = img.src.replace('maxresdefault', 'hqdefault');
}
document.addEventListener('load', useFallbackCover, true);
document.addEventListener('error', useFallbackCover, true);
