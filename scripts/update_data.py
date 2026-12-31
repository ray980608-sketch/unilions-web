"""每天從統一獅官網更新賽程、比分、戰績，並比對球員名單。

由 .github/workflows/update-data.yml 定時執行，也可以在電腦上手動跑：
    python scripts/update_data.py
只用 Python 內建功能，不用安裝套件。讀取失敗或資料不合理時，保留原本的檔案。
"""
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = 'https://www.uni-lions.com.tw'
TAIPEI = timezone(timedelta(hours=8))
LIONS = 'ADD011'
FIRST_HALF_LAST_ID = 180   # 例行賽 1～180 號是上半季
HALF_GAMES = 60            # 每隊半季場數
WATCH_LINK = 'https://hamivideo.hinet.net/main/606.do'

# 官網代號：(賽程用隊名, 隊徽, 戰績表隊名)
TEAMS = {
    'ADD011': ('統一獅', 'images/unilions_team.png', '統一7-ELEVEn獅'),
    'ACN011': ('中信兄弟', 'images/brothers_logo.png', '中信兄弟'),
    'AEO011': ('富邦悍將', 'images/guardians_logo.png', '富邦悍將'),
    'AKP011': ('台鋼雄鷹', 'images/tsg_logo.png', '台鋼雄鷹'),
    'AJL011': ('樂天桃猿', 'images/Rakuten_Monkeys_logo.png', '樂天桃猿'),
    'AAA011': ('味全龍', 'images/drangons_logo.png', '味全龍'),
}
FIELDS = {
    '亞太主': '台南亞太成棒主球場', '亞太副': '台南亞太成棒副球場', '亞太副場': '台南亞太成棒副球場',
    '洲際': '台中洲際棒球場', '澄清湖': '高雄澄清湖棒球場', '樂天桃園': '樂天桃園棒球場',
    '新莊': '新莊棒球場', '天母': '天母棒球場', '嘉義市': '嘉義市立棒球場', '嘉義縣': '嘉義縣立棒球場',
    '大巨蛋': '台北大巨蛋', '台東': '台東棒球場', '斗六': '斗六棒球場', '花蓮': '花蓮棒球場',
    '台南': '台南棒球場',
}
KINDS = {'A': '例行賽', 'G': '熱身賽', 'E': '季後挑戰賽', 'C': '台灣大賽'}
OFF = ('延賽', '保留')


# ---------- 讀取官網 ----------
def fetch(path, **params):
    """官網把資料以 JSON 放在頁面的 data-page 裡，取出其中的 rt_data"""
    url = f'{SITE}{path}' + ('?' + urllib.parse.urlencode(params) if params else '')
    for attempt in range(3):
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (daily schedule reader)'})
            with urllib.request.urlopen(request, timeout=30) as response:
                page = response.read().decode('utf-8')
            time.sleep(1)  # 放慢速度，不造成官網負擔
            return json.loads(html.unescape(re.search(r'data-page="([^"]*)"', page)[1]))['props']['response']['rt_data']
        except Exception:
            if attempt == 2:
                raise
            time.sleep(10 * (attempt + 1))


def months_to_read(today, season, schedule):
    """平常只讀前後一個月；星期一或還沒有例行賽時，讀整季"""
    known = any(g['date'].startswith(str(season)) and '例行賽' in g['venue'] for g in schedule)
    if not known or today.weekday() == 0:
        return range(2, 12)
    return [m for m in (today.month - 1, today.month, today.month + 1) if 2 <= m <= 11]


# ---------- 賽程與比分 ----------
def parse_game(raw):
    kind = KINDS.get(raw['kind_code'])
    if not kind or not {raw['home_team_code'], raw['away_team_code']} <= TEAMS.keys():
        return None
    start = datetime.strptime(raw['pre_exe_date'][:16], '%Y-%m-%dT%H:%M') + timedelta(hours=8)
    game = {
        'date': start.strftime('%Y/%m/%d'), 'id': f"G{int(raw['game_s_no']):03d}",
        'time': start.strftime('%H:%M'), 'kind': kind,
        'home': raw['home_team_code'], 'away': raw['away_team_code'],
        'field': FIELDS.get(raw['field_abbe'], raw['field_abbe']), 'result': raw['game_result_name'],
    }
    if game['result'] == 'Final':
        game['score'] = (int(raw['vIsiting_team_score']), int(raw['home_team_score']))
        if not all(0 <= n <= 60 for n in game['score']):
            raise ValueError(f'比分不合理：{raw}')
    return game


def merge_schedule(schedule, official, season):
    """把官網的比賽併入 schedule.json，手動加的比賽和文字不動。回傳 (新賽程, 變更說明)"""
    log = []
    schedule = [dict(g) for g in schedule]
    if any(o['kind'] == '例行賽' for o in official):
        old = [g for g in schedule if g['date'] < str(season)]
        if old:
            log.append(f'{season} 例行賽已公布，移除舊球季 {len(old)} 場')
            schedule = [g for g in schedule if g['date'] >= str(season)]

    official = sorted(official, key=lambda o: (o['date'], o['id']))
    same = lambda g, o: g['id'] == o['id'] and o['kind'] in g['venue'] and g['date'][:4] == o['date'][:4]
    listed = {(o['date'], o['id'], o['kind']) for o in official}

    for o in official:
        game = next((g for g in schedule if same(g, o) and g['date'] == o['date']), None)
        if game is None:
            # 同一場還沒打、官網也不再列在原日期：是改期，不是新比賽
            game = next((g for g in schedule if same(g, o) and 'homeScore' not in g and g.get('status') not in OFF
                         and (g['date'], o['id'], o['kind']) not in listed), None)
            if game:
                log.append(f"{o['id']} 改期 {game['date']} → {o['date']}")
                game['date'] = o['date']
        if game is None:
            game = {'date': o['date'], 'id': o['id'], 'time': '未定'}
            for side in ('home', 'away'):
                game[f'{side}Team'], game[f'{side}Logo'] = TEAMS[o[side]][:2]
            game.update(venue=f"{o['field'] or '場地未定'}<br><br>⚾ 一軍{o['kind']}", link=WATCH_LINK)
            schedule.append(game)
            log.append(f"新增 {o['date']} {o['id']}")

        before = dict(game)
        if o['time'] != '00:00':
            game['time'] = o['time']
        if o['field'] and not game['venue'].startswith(o['field'] + '<br>'):
            game['venue'] = '<br>'.join([o['field'], *game['venue'].split('<br>')[1:]])

        makeup = any(p['id'] == o['id'] and p['kind'] == o['kind'] and p['date'] < o['date'] and p['result'] in OFF
                     for p in official) or any(same(g, o) and g['date'] < o['date'] and g.get('status') in OFF
                                               for g in schedule)
        if o['result'] in OFF:
            game['status'] = o['result']
            game.pop('awayScore', None), game.pop('homeScore', None)
        else:
            if o['result'] == 'Final':
                game['awayScore'], game['homeScore'] = o['score']
            if makeup:
                game['status'] = '補賽'
            elif game.get('status') in OFF:
                del game['status']
        if before != game and f"新增 {o['date']} {o['id']}" not in log:
            log.append(f"更新 {o['date']} {o['id']}：{o['result']} {o.get('score', '')}")

    schedule.sort(key=lambda g: g['date'])
    return schedule, log


# ---------- 戰績 ----------
def merge_standings(standings, rows, official_log, state, season, today, game_day=False):
    """官網只有全年度戰績，上下半季在這裡拆開。回傳 (新戰績, 需要人確認的事)"""
    rows = {r['record_team_code']: r for r in rows
            if str(r['record_year']) == str(season) and r['record_group'] == 'A'}
    if not rows:
        return standings, []  # 新球季的戰績還沒出來
    if rows.keys() != TEAMS.keys():
        raise ValueError(f'戰績球隊不完整：{sorted(rows)}')

    full = {}
    for code, r in rows.items():
        full[code] = tuple(int(r[k]) for k in ('record_win', 'record_lose', 'record_tie'))
        if sum(full[code]) != int(r['record_game_appear']) or sum(full[code]) > HALF_GAMES * 2:
            raise ValueError(f'戰績數字對不起來：{r}')

    # 統一獅的每一場都有編號，可以直接算；別隊在下半季開打前記下上半季戰績
    regular = [g for g in official_log if g['date'].startswith(str(season)) and '例行賽' in g['venue']]
    number = lambda g: int(g['id'][1:])
    second = min((g['date'] for g in regular if number(g) > FIRST_HALF_LAST_ID), default='9999')
    day, notices = today.strftime('%Y/%m/%d'), []

    if state.get('season') != season:
        state.update(season=season, firstHalf={}, firstHalfDate='')
    # 下半季第一天：每日更新在開打前先記好，比賽開始後就不能再改記錄
    after = day > second or (day == second and game_day)
    if not after:
        state['firstHalf'] = {code: list(full[code]) for code in TEAMS}
        state['firstHalfDate'] = day
    elif not state['firstHalf'] or state['firstHalfDate'] < (
            datetime.strptime(second, '%Y/%m/%d') - timedelta(days=3)).strftime('%Y/%m/%d'):
        raise ValueError('沒有記到上半季結束時的戰績，請手動填 data/auto-state.json 的 firstHalf')

    first = {code: list(state['firstHalf'][code]) for code in TEAMS}
    names = {team[0]: code for code, team in TEAMS.items()}
    if after:
        for g in regular:  # 下半季才補打的上半季比賽，算回上半季
            if number(g) <= FIRST_HALF_LAST_ID and g['date'] >= second and 'homeScore' in g:
                h, a = g['homeScore'], g['awayScore']
                for code, us, them in ((names[g['homeTeam']], h, a), (names[g['awayTeam']], a, h)):
                    first[code][0 if us > them else 1 if us < them else 2] += 1
        # 跟統一獅還沒補打的場次之後會自動算，不用通知
        done = {g['id'] for g in regular if 'homeScore' in g}
        waiting = {(names[g[side]], g['id']) for g in regular for side in ('homeTeam', 'awayTeam')
                   if number(g) <= FIRST_HALF_LAST_ID and g['id'] not in done}
        short = [TEAMS[c][0] for c in TEAMS if c != LIONS
                 and sum(first[c]) + sum(code == c for code, _ in waiting) < HALF_GAMES]
        if short:
            notices.append(f"上半季還有比賽沒打完的球隊：{'、'.join(short)}。這幾隊補賽後，"
                           '上下半季的勝敗可能會算錯半季，請對照中職官網確認（全年度不受影響）。')

    result = {'year': season, 'teams': []}
    by_name = {TEAMS[c][2]: c for c in TEAMS}
    for old in standings['teams']:
        code = by_name[old['team']]
        rest = [f - h for f, h in zip(full[code], first[code])]
        if min(rest) < 0 or sum(first[code]) > HALF_GAMES or sum(rest) > HALF_GAMES:
            raise ValueError(f"{old['team']} 上下半季拆不開：全年 {full[code]}、上半季 {first[code]}")
        streak = int(rows[code]['record_game_win_or_lose_streak'] or 0)
        result['teams'].append({**old, 'first': '-'.join(map(str, first[code])), 'second': '-'.join(map(str, rest)),
                                'streak': f"{'勝' if streak > 0 else '敗'}{abs(streak)}" if streak else '-'})
    return result, notices


# ---------- 球員名單 ----------
def compare_roster(old, players):
    """回傳 (新名單, 異動說明)。只通知，不會改網站上的球員頁"""
    new = {str(p['id']): [p['number'], p['name'].strip(), (p['jobTitle'] or '').strip()] for p in players}
    if len(new) < 25:
        raise ValueError(f'官網名單只有 {len(new)} 人，可能沒讀完整')
    label = lambda p: f"{p[1]}（{p[0]} 號{'，' + p[2] if p[2] else ''}）"
    notes = []
    if old:
        notes += [f'新增：{label(new[i])}' for i in new if i not in old]
        notes += [f'移除：{label(old[i])}' for i in old if i not in new]
        notes += [f'變更：{label(old[i])} → {label(new[i])}' for i in new if i in old and new[i] != old[i]]
    return dict(sorted(new.items(), key=lambda kv: int(kv[0]))), notes


# ---------- 讀寫檔案 ----------
def dump_standings(data):
    rows = ',\n'.join('        { ' + ', '.join(f'"{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in t.items()) + ' }'
                      for t in data['teams'])
    return f'{{\n    "year": {data["year"]},\n    "teams": [\n{rows}\n    ]\n}}\n'


def dump(data):
    return json.dumps(data, ensure_ascii=False, indent=4) + '\n'


def run(fetch, today, root=ROOT, log=print, game_day=False):
    """執行一次更新。回傳 (要通知的事, 錯誤)。game_day：比賽日每 10 分鐘用，只讀當月賽程和戰績"""
    load = lambda name: json.loads((root / 'data' / name).read_text(encoding='utf-8'))
    schedule, standings = load('schedule.json'), load('standings.json')
    state_file = root / 'data' / 'auto-state.json'
    state = json.loads(state_file.read_text(encoding='utf-8')) if state_file.exists() else {}
    before = json.dumps(state, sort_keys=True)
    season = today.year + (today.month == 12)  # 12 月起看下一季
    notices, errors = [], []

    try:
        official = []
        for month in [today.month] if game_day else months_to_read(today, season, schedule):
            official += filter(None, map(parse_game, fetch('/schedule', date=f'{season}/{month}/1')['games']))
        official = [o for o in official if o['date'].startswith(str(season))]
        merged, changes = merge_schedule(schedule, official, season)
        for line in changes:
            log(line)
        if merged != schedule:
            schedule = merged
            (root / 'data' / 'schedule.json').write_text(dump(schedule), encoding='utf-8', newline='\n')
    except Exception as error:
        errors.append(f'賽程：{error!r}')

    if not errors:  # 上下半季要靠賽程計算，賽程沒更新成功就先不動戰績
        try:
            merged, todo = merge_standings(standings, fetch('/')['teams'], schedule, state, season, today, game_day)
            if merged != standings:
                log('戰績已更新')
                (root / 'data' / 'standings.json').write_text(dump_standings(merged), encoding='utf-8', newline='\n')
            for text in [] if game_day else todo:  # 通知留給每日更新；同一件事一季只通知一次
                if state.get('noticed') != [season, text]:
                    state['noticed'] = [season, text]
                    notices.append(text)
        except Exception as error:
            errors.append(f'戰績：{error!r}')

    try:
        if game_day:
            return notices, errors  # 名單由每日更新負責
        state['roster'], changes = compare_roster(state.get('roster'), fetch('/about/player')['players'])
        if changes:
            notices.append('**官網球員名單有變動**\n' + '\n'.join(f'- {c}' for c in changes)
                           + f'\n\n官網名單：{SITE}/about/player\n網站上的球員頁不會自動修改，確認後再更新。')
    except Exception as error:
        errors.append(f'球員名單：{error!r}')

    # GitHub 會停掉 60 天沒有任何更新的專案的定時工作，所以至少每 40 天記錄一次
    stale = today - date.fromisoformat(state.get('checked', '2000-01-01')) >= timedelta(days=40)
    if stale or json.dumps(state, sort_keys=True) != before:
        state['checked'] = today.isoformat()
        state_file.write_text(dump(state), encoding='utf-8', newline='\n')
    return notices, errors


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    game_day = '--game-day' in sys.argv
    # 比賽日打過午夜，還是讀前一天的比賽
    notices, errors = run(fetch, (datetime.now(TAIPEI) - timedelta(hours=3 * game_day)).date(), game_day=game_day)
    if notices:
        print('\n\n'.join(notices))
        if len(sys.argv) > 1:  # 通知內容寫到檔案，由 workflow 開 issue
            Path(sys.argv[1]).write_text('\n\n'.join(notices), encoding='utf-8')
    for error in errors:
        print('::error::' + error)
    print('完成' if not errors else '有部分沒有更新成功，保留原本的資料')
    sys.exit(1 if errors else 0)
