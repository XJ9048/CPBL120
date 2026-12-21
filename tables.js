// 與 data.js 的 s、end 陣列依序對應。改標題只改文字，改順序則需同步調整取值。
const cols = [
    ['出賽', '打席', '打擊率', 'OPS', '安打', '全壘打', '打點', '盜壘/成功率', '守備率'],
    ['出賽', '先發', '局數', '防禦率', 'WHIP', '三振', '勝-敗', '中繼', '救援']
];

const resultColumns = [
    ['打席', '打擊率', 'OPS', '安打', '全壘打', '盜壘', 'OPS+'],
    ['局數', '防禦率', '勝-敗/中繼/救援', '三振', 'ERA+', 'FIP']
];

// SP 顯示勝敗。後援取較高的紀錄，同數時沿用救援。
function seasonNumbers(player, slotIndex) {
    if (slotIndex < 9)
        return player.end;
    const [innings, era, strikeouts, eraPlus, fip] = player.end;
    const [record, holds, saves] = player.s.slice(6);
    let stat = record;
    if (slotIndex >= 14) {
        stat = Number(holds) > Number(saves) ? holds + ' 中繼' : saves + ' 救援';
    }
    return [innings, era, stat, strikeouts, eraPlus, fip];
}

// 投手位置跨兩欄，讓兩張表的年份、姓名與第一項數據從相同位置開始。
function resultGrid(indices, pitching) {
    const positionHeader = pitching
        ? '<th colspan="2">位置</th>'
        : '<th>棒次</th><th>守位</th>';
    const columns = resultColumns[Number(pitching)];
    const header = columns.map(label => '<th>' + label + '</th>').join('');
    const body = indices.map((slotIndex, row) => {
        const player = A[slotIndex];
        const position = pitching
            ? '<td colspan="2">' + pos(slotIndex) + '</td>'
            : '<td>' + (row + 1) + '</td><td>' + pos(slotIndex) + '</td>';
        const values = seasonNumbers(player, slotIndex).map(v => '<td>' + v + '</td>').join('');
        return `<tr>${position}<td>${year(player.t)}</td>
            <td class="player">${name(player)}</td>${values}</tr>`;
    }).join('');
    return `<table class="seasonStats">
        <colgroup>
            <col class="numberCol"><col class="positionCol"><col class="yearCol"><col class="nameCol">
            ${pitching ? '<col><col><col class="recordCol"><col><col><col>' : '<col span="7">'}
        </colgroup>
        <thead><tr>${positionHeader}<th>年份</th><th class="player">球員</th>${header}</tr></thead>
        <tbody>${body}</tbody>
    </table>`;
}

function finalTable() {
    return '<small>球員當季例行賽成績</small><div class="resultTables">'
        + resultGrid(B, false)
        + resultGrid(orderP, true) + '</div>';
}

// 沙盒：野手、投手各自記住頁碼。先排完整名單，最後才切頁。
const PAGE_SIZE = 20;
const pages = [1, 1];

function resetPages() {
    pages.fill(1);
}

function goPage(t, value) {
    pages[t] = Math.max(1, Math.trunc(Number(value)) || 1);
    const other = document.getElementById('pool' + (1 - t));
    const scroll = other && [other.scrollLeft, other.scrollTop];
    list();
    if (scroll) $('pool' + (1 - t)).scrollTo(...scroll);
    const bar = $('pager' + t);
    if (bar && bar.getBoundingClientRect().top < 0) bar.scrollIntoView();
}

function pageControls(t, count) {
    const max = Math.ceil(count / PAGE_SIZE);
    const page = pages[t] = Math.min(max, pages[t]);
    const label = t ? '投手' : '野手';
    const jump = (text, target) => '<button ' + (target < 1 || target > max ? 'disabled' : '')
        + ' onclick="goPage(' + t + ',' + target + ')">' + text + '</button>';
    return `<div id="pager${t}" class="pageControls">
        <small>${label} ${count.toLocaleString('en-US')} 筆</small>
        ${jump('上一頁', page - 1)}
        <select aria-label="${label}頁碼" onchange="goPage(${t},this.value)">
        ${Array.from({length:max}, (_, i) =>
            '<option value="' + (i+1) + '"' + (page === i+1 ? ' selected' : '') + '>' + (i+1) + ' / ' + max + '</option>').join('')}
        </select>
        ${jump('下一頁', page + 1)}
    </div>`;
}

function sorted(t, i) {
    if (lab) pages[t] = 1;
    dir[t] = sort[t] === i ? -dir[t] : -1;
    sort[t] = i;
    list();
}

// 小樣本旗標由資料預先計算。多守位守備率可展開。
function cells(p, t) {
    return p.s.map((v, i) => {
         // 盜壘成功率補上 0.
        if (!t && i === 7)
            v = v.replace(/\/(\d{3})$/, '/0.$1');

        // 守備率補上 0.
        if (!t && i === 8 && /^\d{3}$/.test(v))
            v = '0.' + v;
        if (i === (t ? 2 : 1) && p.low)
            return '<td class="low" title="小樣本門檻 ' + (t ? p.min + ' 局' : '150 打席') + '">' + v + '</td>';
        if (!t && i === 8 && Object.keys(p.field).length > 1)
            return '<td><details class="fld"><summary>' + v + '</summary>'
                + Object.entries(p.field).map(([k, f]) => k + ' ' + (/^\d{3}$/.test(f) ? '0.' + f : f)).join('<br>') + '</details></td>';
        return '<td>' + v + '</td>';
    }).join('');
}

// 選秀清單。先依可選狀態分組，專家模式只以姓名排序。
function list() {
    $('lists').innerHTML = '';
    if (busy || done || !current)
        return;
    const expert = mode === 1;
    if (tmp >= 0) {
        let p = A[tmp], t = +(tmp >= 9);
        $('lists').innerHTML = '<p>' + full(p) + '　' + p.p.join(' / ') + '</p>'
            + (expert ? '' : '<div class="scroll"><table><tr>' + cols[t].map(c => '<th>' + c + '</th>').join('') + '</tr><tr>' + cells(p, t)
                + '</tr></table></div>');
        return;
    }
    let q = lab ? $('search').value.trim().replace('La New', 'LaNew') : '', stack = $('layout').value === 'stack';
    const pool = q ? DB.filter(p => p.n.includes(q)) : lab && current === 'all' ? DB : group(current);
    let h = stack ? '' : ['野手', '投手'].map((v, i) => '<button class="' + (tab === i ? 'on' : '') + '" onclick="tab=' + i + ';list()">' + v + '</button>').join(' ');
    h += ' <small>★ 洋將　淡色為不可選' + (expert ? '' : '　<span class="low">紅字</span>為小樣本') + '</small>';
    for (let t of stack ? [0, 1] : [tab]) {
        const rows = pool.filter(p => Number(p.d.DH === undefined) === t).map(p => ({ p, ok: legal(p) }));
        if (stack)
            h += '<h3>' + ['野手', '投手'][t] + '</h3>';
        if (!rows.length) {
            h += '<p>此分類無球員</p>';
            continue;
        }
        rows.sort((a, b) => b.ok - a.ok || (expert ? a.p.n.localeCompare(b.p.n, 'zh-TW') : dir[t] * ((parseFloat(a.p.s[sort[t]]) || 0) - (parseFloat(b.p.s[sort[t]]) || 0))));
        if (lab) h += pageControls(t, rows.length);
        const startIndex = (pages[t] - 1) * PAGE_SIZE;
        const visible = lab ? rows.slice(startIndex, startIndex + PAGE_SIZE) : rows;
        h += '<div class="scroll" id="pool' + t + '"><table><tr><th>球員</th>'
            + (lab ? '<th>年份</th><th>隊伍</th>' : '') + '<th>' + (t ? '定位' : '守位') + '</th>'
            + (expert ? '' : cols[t].map((v, j) => '<th onclick="sorted(' + t + ',' + j + ')">' + v
                + (sort[t] === j ? (dir[t] > 0 ? ' ↑' : ' ↓') : '') + '</th>').join('')) + '</tr>'
            + visible.map(({ p, ok }) => {
                let why = ok ? '' : A.some(r => r?.id === p.id) ? '已選同一球員' : quota() + p.q > cap ? '洋將已滿' : '位置已滿';
                let buttons = p.p.map(x => {
                    let i = slots.findIndex((s, j) => s === x && !A[j]);
                    return '<button ' + (!ok || i < 0 ? 'disabled' : 'onclick="add(' + p.u + ',' + i + ')"') + '>' + x + '</button>';
                }).join('');
                return '<tr class="' + (ok ? '' : 'blocked') + '" draggable="' + ok + '" data-u="' + p.u + '"><td>'
                    + name(p)
                    + (why ? '<br><small>' + why + '</small>' : '') + '</td>'
                    + (lab ? '<td>' + year(p.t) + '</td><td>' + clubName(p.t) + '</td>' : '')
                    + '<td>' + buttons + '</td>'
                    + (expert ? '' : cells(p, t)) + '</tr>';
            }).join('') + '</table></div>';
    }
    $('lists').className = stack ? 'stack' : '';
    $('lists').innerHTML = h;
}
