// 場地繪圖同時用於遊戲與分享圖片。內野依壘距等比例，外野壓縮。
const fieldSVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 250">
<defs><pattern id="stripes" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="48" height="48" fill="#14674e"/><rect width="24" height="48" fill="#197457"/></pattern><clipPath id="fair"><path d="M190 220L-40 -10H420Z"/></clipPath></defs>
<rect width="380" height="250" fill="url(#stripes)"/>
<path d="M3 33 Q190 -17 377 33" fill="none" stroke="#ffffffaa" stroke-width="2"/>
<g fill="#ce9466">
<circle cx="190" cy="153.175" r="104.5" clip-path="url(#fair)"/>
<path d="M120 150L190 220 260 150" fill="none" stroke="#ce9466" stroke-width="8"/>
<path d="M190 216.89L252.23 154.66 190 92.43 127.77 154.66Z" fill="url(#stripes)"/>
<circle cx="120" cy="150" r="14.3"/><circle cx="260" cy="150" r="14.3"/><circle cx="190" cy="80" r="14.3"/><circle cx="190" cy="220" r="14.3"/><circle cx="190" cy="155.1" r="9.9"/></g>
<path d="M3 33L190 220 377 33M227.33 187.33L262.33 152.33" fill="none" stroke="#fff" stroke-width="1"/>
<g fill="#fff"><rect x="188.9" y="152.9" width="2.2" height=".55"/><path d="M190 220l-.78 -.78v-.78h1.56v.78Z"/>
<g transform="translate(190 220) rotate(-45)"><rect x="97.35" y="-1.65" width="1.65" height="1.65"/><rect y="-99" width="1.65" height="1.65"/><rect x="98.175" y="-99.825" width="1.65" height="1.65"/></g></g>
<path d="M184.27 215.92h4.4v6.6h-4.4ZM191.33 215.92h4.4v6.6h-4.4Z" stroke="white" stroke-width=".32" fill="none"/></svg>`;

// 投手顯示次序為 SP、RP、CP。xy 為守位中心相對於球場左上角的百分比。
const orderP = [9, 10, 11, 12, 13, 15, 16, 17, 14],
    xy = [[50, 89], [34, 38], [66, 38], [16, 60], [50, 12], [16, 19], [84, 19], [84, 60], [84, 88], [50, 61]];

function canSwap(i, j) {
    return moving && i !== j && A[i]?.p.includes(slots[j]) && (!A[j] || A[j].p.includes(slots[i]));
}

function swap(i, j) {
    if (!canSwap(i, j))
        return;
    [A[i], A[j]] = [A[j], A[i]];
    if (!lab && current && !group(current).some(legal)) {
        [A[i], A[j]] = [A[j], A[i]];
        alert('換位後本輪無可選球員，請先選人。');
    }
    render();
}

function batMove(i, j) {
    B.splice(j, 0, B.splice(i, 1)[0]);
    render();
}

// 拖放到打序調整棒次，拖到球場依守位資格互換。
function dropOK(el) {
    if (!drag || !el)
        return false;
    let j = +el.dataset.i;
    if (drag.u != null)
        return !A[j] && DB[drag.u].p.includes(slots[j]);
    if (drag.b != null && el.dataset.b != null)
        return drag.b !== +el.dataset.b;
    return canSwap(drag.i, j);
}

document.ondragstart = e => {
    let el = e.target.closest('[draggable=true]');
    if (!el || busy || tmp >= 0 || done)
        return e.preventDefault();
    let d = el.dataset;
    drag = d.u != null ? { u: +d.u } : { i: +d.i, b: d.b == null ? null : +d.b };
    e.dataTransfer.setData('text/plain', JSON.stringify(drag));
    e.dataTransfer.effectAllowed = 'move';
    document.querySelectorAll('[data-i]').forEach(x => x.classList.toggle('target', !!dropOK(x)));
};

document.ondragover = e => {
    let el = e.target.closest('[data-i]');
    if (dropOK(el)) {
        e.preventDefault();
        el.classList.add('hover');
    }
};

document.ondragleave = e => e.target.closest('[data-i]')?.classList.remove('hover');

function clean() {
    drag = null;
    document.querySelectorAll('.target,.hover').forEach(el => el.classList.remove('target', 'hover'));
}

document.ondragend = clean;

document.ondrop = e => {
    e.preventDefault();
    let el = e.target.closest('[data-i]');
    if (dropOK(el)) {
        let j = +el.dataset.i;
        if (drag.u != null)
            add(drag.u, j);
        else if (drag.b != null && el.dataset.b != null)
            batMove(drag.b, +el.dataset.b);
        else
            swap(drag.i, j);
    }
    clean();
};

// 右側陣容與球場。修改圖面後也要核對匯出圖片。
function lineup() {
    let locked = busy || tmp >= 0 || done;
    $('count').textContent = '陣容 ' + occ().length + ' / 18';
    $('progress').value = occ().length;
    $('foreign').textContent = '★ 洋將 ' + quota() + ' / ' + (cap === 18 ? '不限' : cap);
    $('field').innerHTML = fieldSVG
        + xy.map(([x, y], i) => '<div class="base ' + (tmp === i ? 'temp' : '') + '" style="left:' + x + '%;top:' + y + '%" data-i="' + i + '" draggable="'
            + !!(moving && A[i] && !locked) + '"><b>' + pos(i) + '</b><span>'
            + (A[i] ? name(A[i]) : '＋') + '</span></div>').join('');
    $('roster').innerHTML = B.concat(orderP).map((i, h) => {
        let p = A[i],
            opt = slots.map((s, j) => j === i || canSwap(i, j) ? '<option value="' + j + '" ' + (j === i ? 'selected' : '') + '>' + pos(j) + '</option>' : '').join('');
        let label = p && moving && !locked ? '<select onchange="swap(' + i + ',+this.value)">' + opt + '</select>' : pos(i);
        return (h === 0 ? '<h3>打序</h3>' : h === 9 ? '<h3>先發輪值</h3>' : h === 14 ? '<h3>牛棚</h3>' : '') + '<div class="row '
            + (tmp === i ? 'temp' : '') + '" draggable="'
            + !!(p && !locked && (moving || h < 9)) + '" data-i="' + i + '" '
            + (h < 9 ? 'data-b="' + h + '"' : '') + '>'
            + (h < 9 ? '<em>' + (h + 1) + '</em>' : '') + label + '<span>'
            + (p ? full(p) : '—') + '</span>'
            + (!locked && h < 9 ? (h ? '<button onclick="batMove(' + h + ',' + (h - 1) + ')">↑</button>' : '')
                + (h < 8 ? '<button onclick="batMove(' + h + ',' + (h + 1) + ')">↓</button>' : '') : '')
            + (tmp === i ? '<button onclick="undo()">×</button>' : lab && p && !locked ? '<button onclick="A[' + i + ']=null;render()">×</button>' : '') + '</div>';
    }).join('');
}
