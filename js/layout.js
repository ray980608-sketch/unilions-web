// 全站共用的導覽列與頁尾
// 用法：<head> 裡載入這個檔案，頁面上寫 <site-header active="roster"></site-header> 和 <site-footer></site-footer>
// active 是要亮起來的選單：home / history / stadium / roster / cheer，不寫就都不亮
(() => {
const SEASON = 2026;   // 換球季時改這裡，所有頁面的頁尾會一起更新

// 由這個檔案的位置推算網站根目錄，所以放在哪一層資料夾的頁面都能用
const ROOT = new URL('..', document.currentScript.src).href;

const MENU = [
    { key: 'home', text: '獅王基地', href: 'index.html' },
    { key: 'history', text: '榮耀歷史', href: 'history.html' },
    { key: 'stadium', text: '主場攻略', href: 'stadium.html' },
    { key: 'roster', text: '猛獅戰將', href: 'roster.html' },
    { key: 'cheer', text: '看台應援', href: 'cheer.html' },
    { text: '萊恩酷', href: 'https://lioncrew.uni-lions.com.tw/' },
    { text: '搶票去', href: 'https://ticket.ibon.com.tw/Index/Sport' }
];

const FOOTER = [
    { title: '快速導航', links: [
        ['首頁', 'index.html'],
        ['球隊沿革', 'history.html'],
        ['獅王主場', 'stadium.html'],
        ['猛獅戰隊', 'roster.html'],
        ['應援專區', 'cheer.html']
    ] },
    { title: '球迷資源', links: [
        ['ibon 售票系統', 'https://ticket.ibon.com.tw/Index/Sport'],
        ['萊恩酷官網', 'https://lioncrew.uni-lions.com.tw/'],
        ['CPBL 官網', 'https://www.cpbl.com.tw/'],
        ['資料來源', 'credits.html', true]
    ] }
];

// 站內連結補上根目錄；外部連結（或指定時）開新分頁
function link(text, href, newTab = href.startsWith('http'), cls = '') {
    const url = href.startsWith('http') ? href : ROOT + href;
    return `<a href="${url}"${newTab ? ' target="_blank"' : ''}${cls ? ` class="${cls}"` : ''}>${text}</a>`;
}

function headerHTML(active) {
    return `
    <header class="navbar">
        <div class="logo">
            <a href="${ROOT}index.html"><img src="${ROOT}images/unilions_logo.jpg" alt="Uni-Lions Logo"></a>
        </div>
        <input type="checkbox" id="menu-toggle">
        <label for="menu-toggle" class="hamburger"><span></span><span></span><span></span></label>
        <nav id="nav-menu">
            <ul>
                ${MENU.map(m => `<li>${link(m.text, m.href, undefined, m.key && m.key === active ? 'active' : '')}</li>`).join('\n                ')}
            </ul>
        </nav>
    </header>`;
}

function footerHTML() {
    return `
    <footer class="main-footer">
        <div class="footer-container">
            <div class="footer-column branding">
                <img src="${ROOT}images/unilions_logo.jpg" alt="Logo" class="footer-logo">
                <p>${SEASON} 賽季，統一尚勇！我們是台南的守護者，猛獅精神永遠傳承。</p>
                <div class="social-icons">
                    <a href="https://www.facebook.com/unilions/?locale=zh_TW" class="social-btn">FB</a>
                    <a href="https://www.instagram.com/unilions_official/" class="social-btn">IG</a>
                    <a href="https://www.youtube.com/@unilions" class="social-btn">YT</a>
                </div>
            </div>
            ${FOOTER.map(col => `
            <div class="footer-column links">
                <h3>${col.title}</h3>
                <ul>${col.links.map(l => `<li>${link(...l)}</li>`).join('')}</ul>
            </div>`).join('')}
        </div>
        <div class="footer-bottom">
            <p>&copy; ${SEASON} Uni-Lions Fan Project. Designed by @chenray121 | 陳柏睿製作</p>
        </div>
    </footer>`;
}

// 瀏覽器讀到標籤時就直接換成真正的內容，畫面不會閃一下
function define(name, render) {
    customElements.define(name, class extends HTMLElement {
        connectedCallback() { this.outerHTML = render(this).trim(); }
    });
}
define('site-header', el => headerHTML(el.getAttribute('active')));
define('site-footer', footerHTML);
})();
