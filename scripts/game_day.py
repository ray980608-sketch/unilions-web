"""比賽日要不要繼續盯著官網？印出 watch（要）或 idle（不用）。

由 .github/workflows/game-day.yml 使用。開賽前 5 小時開始盯，
直到今天的比賽有比分、戰績也跟上，或是延賽、保留；最晚盯到開賽後 8 小時。
"""
import json
from datetime import datetime, timedelta

from update_data import KINDS, OFF, ROOT, TAIPEI, TEAMS, LIONS

BEFORE, AFTER = timedelta(hours=5), timedelta(hours=8)


def game_date(now):
    """打過午夜的比賽還算前一天的"""
    return (now - timedelta(hours=3)).date()


def start_time(game):
    clock = game['time'] if ':' in game['time'] else '18:35'  # 時間未定時先當一般夜場
    return datetime.strptime(f"{game['date']} {clock}", '%Y/%m/%d %H:%M').replace(tzinfo=TAIPEI)


def standings_ready(schedule, standings, season):
    """官網戰績的場數有沒有跟上已經打完的例行賽"""
    if standings['year'] != season:
        return False
    lions = next(t for t in standings['teams'] if t['team'] == TEAMS[LIONS][2])
    counted = sum(int(n) for half in ('first', 'second') for n in lions[half].split('-'))
    finished = sum(g['date'].startswith(str(season)) and '例行賽' in g['venue'] and 'homeScore' in g for g in schedule)
    return counted >= finished


def should_watch(schedule, standings, now):
    day = game_date(now)
    # 交流賽等官網賽程沒有的比賽，盯了也抓不到，略過
    games = [g for g in schedule if g['date'] == day.strftime('%Y/%m/%d')
             and TEAMS[LIONS][0] in (g['homeTeam'], g['awayTeam']) and any(k in g['venue'] for k in KINDS.values())]
    for game in games:
        if not start_time(game) - BEFORE <= now <= start_time(game) + AFTER:
            continue
        if 'homeScore' in game:
            if '例行賽' in game['venue'] and not standings_ready(schedule, standings, day.year):
                return True
        elif game.get('status') not in OFF:
            return True
    return False


if __name__ == '__main__':
    load = lambda name: json.loads((ROOT / 'data' / name).read_text(encoding='utf-8'))
    print('watch' if should_watch(load('schedule.json'), load('standings.json'), datetime.now(TAIPEI)) else 'idle')
