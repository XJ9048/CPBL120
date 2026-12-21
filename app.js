// 資料索引。球隊代號代表特定年份的一支球隊。
const $ = id => document.getElementById(id),
    keys = Object.keys(T).sort((a, b) => T[b][0].localeCompare(T[a][0], 'zh-TW')),
    group = k => groups.get(k),
    groups = new Map(keys.map(k => [k, DB.filter(p => p.t === k)]));

const year = k => T[k][0].slice(0, 4), clubName = k => T[k][0].slice(5).replace('LaNew', 'La New');

// 同一球團的歷年名稱，換年份時以此分組。
const lines = ['兄弟象 中信兄弟', '俊國熊 興農牛 義大犀牛 富邦悍將', '第一金剛 LaNew熊 Lamigo桃猿 樂天桃猿', '誠泰太陽 誠泰COBRAS 米迪亞暴龍', '統一獅 統一7-ELEVEn獅', '和信鯨 中信鯨'];

const franchise = k => lines.find(l => l.split(' ').includes(T[k][0].slice(5))) || clubName(k);

// 球隊主色與選用的第二色，色碼省略井號。
const colors = {
    "統一獅": ["008738", "FFFFFF"],
    "統一7-ELEVEn獅": ["EE6900", "000000"],
    "兄弟象": ["FFCC00"],
    "中信兄弟": ["FFCC00"],
    "俊國熊": ["0E3E18"],
    "興農牛": ["04873A"],
    "義大犀牛": ["5F1783"],
    "富邦悍將": ["004F99"],
    "第一金剛": ["49B7CB"],
    "LaNew熊": ["016E6B"],
    "Lamigo桃猿": ["036794"],
    "樂天桃猿": ["7E0017"],
    "味全龍": ["C1020E", "F7F7F7"],
    "台鋼雄鷹": ["034537"],
    "和信鯨": ["008336", "0F2087"],
    "中信鯨": ["014E46", "F60002"],
    "三商虎": ["0162A5", "048237"],
    "時報鷹": ["FE0000", "000000"],
    "誠泰太陽": ["F79517"],
    "誠泰COBRAS": ["FF5A01", "000000"],
    "米迪亞暴龍": ["F20018", "000000"]
};

// A 依守位存球員，B 保存打序指向的守位索引。tmp 為暫選位置，-1 代表未選。left 是剩餘重轉次數。
let mode,
    diff,
    cap,
    left,
    budget,
    moving,
    A,
    B,
    current,
    seen,
    log,
    tab = 0,
    tmp = -1,
    lab,
    busy = false,
    done = false,
    drag,
    audio,
    timer,
    sort = [1, 2],
    dir = [-1, -1],
    started = false;

// 難度依序為簡單、中等、困難、地獄。每列為洋將上限、重轉次數、能否換位。
const modes = ['經典', '專家', '沙盒'],
    levels = ['簡單', '中等', '困難', '地獄', '自訂'],
    rules = [[18, 5, true], [18, 3, true], [4, 1, true], [4, 0, false]],
    labels = ['抽取', '換球隊', '換年份', '兩者都換'];

const occ = () => A.filter(Boolean),
    quota = () => occ().reduce((s, p) => s + p.q, 0),
    pos = i => slots[i] + (i >= 9 && i <= 13 ? i - 8 : i > 14 ? i - 14 : ''),
    name = p => (p.q ? '★ ' : '') + p.n.split(' ').slice(2).join(' '),
    full = p => (p.q ? '★ ' : '') + p.n.replace('LaNew', 'La New');

state = crypto.getRandomValues(new Uint32Array(1))[0];

function tone(f, len = .07) {
    if (!$('sound').checked)
        return;
    try {
        audio ??= new AudioContext();
        audio.resume();
        let o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = f;
        o.connect(g);
        g.connect(audio.destination);
        g.gain.value = .045;
        g.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + len);
        o.start();
        o.stop(audio.currentTime + len);
    }
    catch { }
}

// 設定保留於本機。修改預設值請看 index.html 的 prefs。
function pref(update) {
    let cfg = {};
    try {
        cfg = JSON.parse(localStorage.cpbl4prefs || '{}');
    }
    catch { }
    for (let el of $('prefs').querySelectorAll('input,select')) {
        let k = el.type === 'checkbox' ? 'checked' : 'value';
        if (!update && el.id in cfg)
            el[k] = cfg[el.id];
        cfg[el.id] = el[k];
    }
    try {
        localStorage.cpbl4prefs = JSON.stringify(cfg);
    }
    catch { }
    document.documentElement.classList.toggle('dark', cfg.theme === 'dark');
    if (started && !busy && !done)
        list();
}

$('prefs').onchange = () => pref(true);

pref(false);

// 個人最佳獨立於選秀進度。鍵名不含遊戲版本，升級時保留紀錄。
// 0 經典、1 專家，難度 0～4。自訂規則共用同一格。
function bestKey(m, d) {
    return 'cpbl120.best.' + m + '.' + d;
}

function readBest(m, d) {
    try {
        const raw = localStorage.getItem(bestKey(m, d));
        const n = Number(raw);
        return raw !== null && Number.isInteger(n) && n >= 0 && n <= 120 ? n : null;
    } catch {
        return null;
    }
}

function bestLabel(m, d) {
    const wins = readBest(m, d);
    const score = wins === null ? '—' : wins + ' 勝 ' + (120 - wins) + ' 敗';
    return '<span class="personalBest">個人最佳<b>' + score + '</b></span>';
}

function updateBest(wins) {
    if (lab || mode > 1) return '';
    const old = readBest(mode, diff);
    if (old !== null && wins < old) return '';
    if (old === wins) return '追平個人最佳';
    try {
        localStorage.setItem(bestKey(mode, diff), String(wins));
        return old === null ? '首次紀錄' : '刷新個人最佳！';
    } catch {
        return '無法儲存個人紀錄，請確認瀏覽器允許網站儲存資料。';
    }
}

function cards(a, b, fn) {
    return '<div class="cards">'
        + a.map((v, i) => '<button onclick="' + fn + '(' + i + ')"><i>0' + (i + 1) + '</i>' + v + '<small>' + b[i]
            + '</small>' + (fn === 'difficulty' ? bestLabel(mode, i) : '')
            + '</button>').join('') + '</div>';
}

// 回首頁時停止動畫，未完成的選秀可由本機存檔繼續。
function home() {
    clearInterval(timer);
    busy = started = false;
    $('landing').hidden = false;
    $('play').hidden = true;
    let has = false;
    try {
        has = !!localStorage.cpbl5game;
    }
    catch { }
    $('menu').innerHTML = '<h2>選擇模式</h2>'
        + cards(modes, ['查看球員數據，逐輪選秀', '隱藏數據，考驗你的球員記憶', '跨隊自由選人，測試夢幻陣容'], 'choose')
        + (has ? '<button class="go" onclick="resume()">繼續上次選秀</button>' : '');
    scrollTo(0, 0);
}

function choose(m) {
    mode = m;
    lab = m === 2;
    if (lab)
        return start(4, [18, 0, true]);
    $('menu').innerHTML = '<button onclick="home()">← 返回</button><h3>' + modes[m] + ' ／ 選擇難度</h3>'
        + cards(levels, difficultyDescriptions(), 'difficulty')
        + '<section id="custom" hidden>洋將 <select id="limit">'
        + Array.from({ length: 19 }, (_, i) => '<option value="' + i + '" ' + (i === 4 ? 'selected' : '') + '>'
            + (i === 18 ? '不限' : i + ' 人') + '</option>').join('')
        + '</select> 重轉 <input id="tries" type="number" min="0" max="99" value="3"> <label><input id="move" type="checkbox" checked> 可換位</label> <button class="go" onclick="customStart()">開始選秀</button></section>';
}

function difficulty(i) {
    if (i === 4)
        $('custom').hidden = false;
    else
        start(i, rules[i]);
}

function customStart() {
    if ($('tries').reportValidity())
        start(4, [+$('limit').value, +$('tries').value, $('move').checked]);
}

function reset() {
    A = slots.map(() => null);
    B = Array.from({ length: 9 }, (_, i) => i);
    tmp = -1;
    done = false;
    $('result').hidden = true;
}

function start(d, r) {
    diff = d;
    [cap, budget, moving] = r;
    left = budget;
    seen = new Set();
    log = [];
    reset();
    tab = 0;
    enter();
    if (lab) {
        resetPages();
        current = $('club').value;
        render();
    }
    else
        roll(0);
}

function enter() {
    started = true;
    $('landing').hidden = true;
    $('play').hidden = false;
    $('sandbox').hidden = !lab;
    $('search').value = '';
    scrollTo(0, 0);
}

// 只儲存球員索引，若未來重排 DB 要同步更換存檔鍵。
function save() {
    if (lab || !started)
        return;
    try {
        if (done) {
            localStorage.removeItem('cpbl5game');
            return;
        }
        localStorage.cpbl5game = JSON.stringify({ mode, diff, cap, budget, left, moving, ids: A.map(p => p?.u ?? null), B, current, seen: [...seen], log, tmp, tab, state });
    }
    catch { }
}

function resume() {
    let r = JSON.parse(localStorage.cpbl5game);
    lab = false;
    reset();
    ({ mode, diff, cap, budget, left, moving, B, current, log, tmp, tab, state } = r);
    seen = new Set(r.seen);
    A = r.ids.map(i => DB[i] || null);
    enter();
    render();
}

// 選人限制與可用守位共用同一套判定，避免拖放與點選結果不同。
function legal(p) {
    return quota() + p.q <= cap && !A.some(r => r?.id === p.id) && slots.some((s, i) => !A[i] && p.p.includes(s));
}

// 0 一般抽選、1 換球隊、2 換年份、3 兩者都換。先排除已抽組合。
function choices(m) {
    return keys.filter(k => !seen.has(k) && (!m || ((year(k) === year(current)) === (m === 1) && (franchise(k) === franchise(current)) === (m === 2))) && group(k).some(legal));
}

// 實際結果先由 rand 決定，畫面滾動只使用 Math.random。
function roll(m) {
    if (busy || tmp >= 0 || m && !left)
        return;
    let pool = choices(m);
    if (m && !pool.length)
        return;
    if (m)
        left--;
    current = pool[Math.floor(rand() * pool.length)];
    if (!current)
        return render();
    seen.add(current);
    log.push(labels[m] + ' · ' + T[current][0]);
    tab = group(current).some(p => legal(p) && p.d.DH !== undefined) ? 0 : 1;
    save();
    if (!$('anim').checked) {
        tone(740);
        render();
        return;
    }
    busy = true;
    render();
    let tick = 0;
    const y = $('yr'), t = $('tm');
    if (m !== 1) {
        y.className = 'spinning';
        y.textContent = '••••';
    }
    if (m !== 2) {
        t.className = 'spinning';
        t.textContent = '••••';
    }
    tone(380);
    timer = setInterval(() => {
        tick++;
        let k = pool[Math.floor(Math.random() * pool.length)];
        if (m !== 1)
            y.textContent = tick < 6 ? year(k) : year(current);
        if (tick >= 6)
            y.className = '';
        if (m !== 2)
            t.textContent = clubName(k);
        tone(320 + tick * 35);
        if (tick >= 9 || !$('anim').checked) {
            clearInterval(timer);
            busy = false;
            y.className = t.className = '';
            tone(1050, .2);
            render();
        }
    }, 78);
}

// 暫選後可撤回。關閉確認設定則直接提交。
function add(u, i) {
    let p = DB[u];
    if (done || busy || tmp >= 0 || !legal(p) || A[i] || !p.p.includes(slots[i]) || !lab && current !== p.t)
        return;
    A[i] = p;
    tmp = i;
    tone(560);
    if ($('confirmPick').checked)
        render();
    else
        commit();
}

function undo() {
    if (tmp < 0)
        return;
    A[tmp] = null;
    tmp = -1;
    render();
}

function commit() {
    if (tmp < 0)
        return;
    let p = A[tmp];
    log.push('✓ ' + full(p) + ' · ' + pos(tmp));
    tmp = -1;
    if (lab)
        render();
    else {
        roll(0);
        if ($('pickbox').getBoundingClientRect().top < 0)
            $('pickbox').scrollIntoView();
    }
}

// 每次名單異動後更新畫面及本機進度。
function render() {
    $('play').classList.remove('finished');
    if ($('stats'))
        $('stats').textContent = '';
    let n = occ().length, t = T[current], complete = n === 18 && tmp < 0;
    $('pickbox').hidden = done;
    $('status').textContent = modes[mode]
        + (lab ? ' ／ 自由組隊' : ' · ' + levels[diff] + '　'
            + (complete ? '選秀完成' : '第 ' + Math.min(18, n + 1 - (tmp >= 0 ? 1 : 0)) + ' 抽　重轉 ' + left + ' 次'));
    $('sandbox').inert = tmp >= 0;
    let [c, a] = colors[t?.[0].slice(5)] || ['164891'];
    $('pickbox').style.setProperty('--team', '#' + (busy ? '173451' : c));
    $('pickbox').style.setProperty('--trim', '#' + (a || c));
    $('reels').hidden = !t;
    $('yr').className = $('tm').className = '';
    if (t) {
        $('yr').textContent = year(current);
        $('tm').textContent = clubName(current);
    }
    // 全部球員沒有單一球隊戰績，也不能載入特定球隊主力。
    if ($('loadTeam')) $('loadTeam').disabled = !t;
    $('record').textContent = lab && !t ? '1990–2026　／　全部球員' : lab ? t[1] + ' 勝 ' + t[2] + ' 敗 ' + (t[3] - t[1] - t[2]) + ' 和　勝率 '
        + (+t[1] / (+t[1] + +t[2])).toFixed(3) + '　場均得失分 '
        + (t[4] / t[3]).toFixed(2) + ' / '
        + (t[5] / t[3]).toFixed(2) : !t && !complete ? '無合法組合，請回首頁重新選秀。' : '';
    $('reroll').innerHTML = lab || !t || tmp >= 0 ? '' : [1, 2, 3].map(i => '<button ' + (busy || !left || !choices(i).length ? 'disabled' : '') + ' onclick="roll(' + i + ')">' + labels[i] + '</button>').join('');
    $('pending').innerHTML = tmp >= 0 ? '<b>暫選 ' + pos(tmp) + '　' + name(A[tmp])
        + '</b><button onclick="undo()">× 撤回</button><button class="go" onclick="commit()">確認</button>' : complete ? '<b>陣容就緒</b><button class="go" onclick="simulate()">模擬 120 場</button>' : '';
    $('history').innerHTML = log.join('<br>');
    $('result').hidden = true;
    list();
    lineup();
    save();
}


// 卡片與實際設定共用 rules，避免只改到其中一處。
function difficultyDescriptions() {
    const descriptions = rules.map(([max, turns, move]) => {
        const quotaLabel = max === 18 ? "洋將不限" : max + " 洋將";
        const turnLabel = turns ? "重轉 " + turns + " 次" : "重轉 0 次";
        return [quotaLabel, turnLabel, move ? "可換位" : "不可換位"].join(" · ");
    });
    return descriptions.concat("自行設定限制");
}
