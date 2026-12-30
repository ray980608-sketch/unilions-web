"""跨年更新：把網站上「目前球季」的 2026 換成 2027，成軍年數 37 換成 38。

只改下面列出的文字；新聞稿、歷史紀錄、球員經歷、賽程資料裡的 2026 都不動。
由 .github/workflows/new-year-2027.yml 在台灣時間 2026/12/31 23:59 執行，重複執行不會出錯。

    python3 scripts/new_year_2027.py --check   # 只檢查，不改檔案
    python3 scripts/new_year_2027.py           # 真的修改
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# 檔案、原本的文字、換成的文字
CHANGES = [
    ('js/layout.js', 'const SEASON = 2026;', 'const SEASON = 2027;'),  # 所有頁面的頁尾
    ('index.html', '<p>2026 賽季，統一尚勇', '<p>2027 賽季，統一尚勇'),
    ('index.html', '<span class="m-date">2026/00/00', '<span class="m-date">2027/00/00'),
    ('calendar.html', '<span id="cal-year">2026<', '<span id="cal-year">2027<'),
    ('history.html', '從 1990 到 2026，', '從 1990 到 2027，'),
    ('history.html', 'data-target="36">37<', 'data-target="38">38<'),  # 成軍年數
    ('cheer.html', 'UNI-GIRLS 2026', 'UNI-GIRLS 2027'),
    ('shuttle.html', '2026 亞太主場例行賽限定', '2027 亞太主場例行賽限定'),
]


def main(check):
    missing = 0
    for name, old, new in CHANGES:
        path = ROOT / name
        text = path.read_bytes().decode('utf-8')  # 用 bytes 讀寫，換行格式才不會被改掉
        if text.count(old) == 1:
            if not check:
                path.write_bytes(text.replace(old, new).encode('utf-8'))
            print('可以改' if check else '已更新', name, new)
        elif new in text:
            print('先前已更新', name, new)
        else:
            missing += 1
            print('找不到', name, old)
    return 1 if missing else 0


if __name__ == '__main__':
    sys.exit(main('--check' in sys.argv))
