const caption = () => lab ? '沙盒模式 · 自由組隊' : modes[mode] + ' · ' + levels[diff];

let report;

// 結算只揭曉當季真實個人成績，比分來自本次模擬。
function simulate() {
    if (tmp >= 0 || occ().length !== 18 || done)
        return;
    let games = season(strength()), wins = 0, rs = 0, ra = 0, streak = 0, best = 0;
    for (let g of games) {
        wins += g.win;
        rs += g.r;
        ra += g.l;
        streak = g.win ? streak + 1 : 0;
        best = Math.max(best, streak);
    }
    const bestMessage = updateBest(wins);
    done = true;
    render();
    tone(wins === 120 ? 1100 : 780, .35);
    const pair = arr => arr.filter(g => g.win).length + ' 勝 ' + arr.filter(g => !g.win).length + ' 敗';
    report = {
        title: caption(), score: pair(games), best, rs, ra, perfect: wins === 120, summary: '最長連勝 ' + best + ' 場　場均得分 ' + (rs / 120).toFixed(2) + ' ／ 失分 '
            + (ra / 120).toFixed(2) + '　得失分差 '
            + (rs >= ra ? '+' : '') + (rs - ra),
        rules: lab ? '自由組隊　／　洋將 ' + quota() + ' 人' : '洋將 ' + quota() + ' / ' + (cap === 18 ? '不限' : cap) + '　重轉 ' + (budget - left) + ' / ' + budget + '　'
            + (moving ? '可換位' : '僅排棒次')
    };
    $('play').classList.add('finished');
    $('result').hidden = false;
    $('roster').innerHTML = finalTable();
    $('result').innerHTML = '<small>' + caption() + ' ／ 球季結算</small><h1>' + report.score
        + (report.perfect ? '　完美球季！' : '') + '</h1><p>' + report.summary + '</p><p><small>' + report.rules
        + '</small></p><button class="go" onclick="start(diff,[cap,budget,moving])">再來一場</button> <button onclick="home()">回首頁</button> <button onclick="exportCard()">匯出 PNG</button>'
        + (lab ? ' <button onclick="done=false;simulate()">原陣容重跑</button> <button onclick="done=false;render();scrollTo(0,0)">調整名單</button>' : '')
        + '<details><summary>詳細戰績</summary>勝率 '
        + (wins / 120).toFixed(3) + '　總得分 ' + rs + '　總失分 ' + ra + '<br>完封勝 '
        + games.filter(g => !g.l).length + ' 場　單場最高 '
        + Math.max(...games.map(g => g.r)) + ' 分<br>一分差 '
        + pair(games.filter(g => Math.abs(g.r - g.l) === 1)) + '　延長賽 '
        + pair(games.filter(g => g.inn > 9))
        + '</details><small>左側為我方得分，橘色為敗場，括號為延長局數。</small><div class="scores">'
        + games.map((g, i) => '<div class="' + (g.win ? '' : 'loss') + '"><small>#' + (i + 1) + '</small><br>' + g.r + '–' + g.l
            + (g.inn > 9 ? ' (' + g.inn + ')' : '') + '</div>').join('') + '</div>';
    if (bestMessage) {
        const message = document.createElement('b');
        message.textContent = bestMessage;
        message.className = 'recordNotice';
        $('result').querySelector('h1').after(message);
    }
    $('result').scrollIntoView();
}

// 1920 × 1080 PNG 使用獨立的 Canvas；文字位置不受網頁 CSS 控制。
async function exportCard() {
    const rosterCopy = A.slice(), savedReport = report;
    const cv = document.createElement('canvas');
    cv.width = 1920;
    cv.height = 1080;
    let ctx = cv.getContext('2d'),
        accent = lab ? '#e0b5ff' : '#90baff',
        panel = lab ? '#32214a' : '#141f30',
        ink = '#eff6ff';
    function box(x, y, w, h, color, r = 20) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
    }
    function txt(str, x, y, size, color = ink, width = 900, align = 'left') {
        ctx.fillStyle = color;
        ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
        ctx.textAlign = align;
        ctx.fillText(str, x, y, width);
    }
    box(0, 0, 1920, 1080, lab ? '#211332' : '#090f18', 0);
    txt('120–0   全勝之路', 58, 81, 46, accent);
    txt(report.title, 1860, 80, 42, accent, 900, 'right');
    box(48, 120, 864, 912, panel);
    txt(report.score + (report.perfect ? '　全勝！' : ''), 85, 227, 72, accent, 790);
    txt(report.summary, 85, 291, 26, ink, 790);
    txt(report.rules, 85, 345, 27, ink, 790);
    for (let t = 0; t < 2; t++) {
        let x = 944 + 469 * t;
        box(x, 120, 445, 912, panel);
        txt(t ? '投手陣容' : '先發打序', x + 27, 188, 36, accent);
        (t ? orderP : B).forEach((i, j) => {
            let y = 267 + 86 * j, p = A[i];
            box(x + 20, y + 23, 405, 1, '#526078', 0);
            txt(t ? pos(i) : (j + 1) + '  ' + pos(i), x + 25, y, 26, accent, 85);
            txt(year(p.t), x + 118, y, 26, ink);
            txt(name(p), x + 206, y, 27, ink, 218);
        });
    }
    let img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,'
        + encodeURIComponent(fieldSVG.replace('<svg ', '<svg width="1520" height="1000" '));
    await img.decode();
    if (report !== savedReport)
        return;
    ctx.drawImage(img, 81, 407, 798, 525);
    xy.forEach(([x, y], i) => {
        const px = 81 + x * 7.98, py = 407 + y * 5.25;
        box(px - 106, py - 37, 212, 74, '#072a32ed', 14);
        txt(pos(i), px, py - 7, 22, '#c3f590', 200, 'center');
        txt(name(rosterCopy[i]), px, py + 24, 26, ink, 200, 'center');
    });
    txt(lab ? '沙盒模式　／　自由選人' : 'CPBL　／　1990 — 2026', 480, 997, 26, accent, 780, 'center');
    const a = document.createElement('a');
    a.download = '120-0_' + report.title + '_' + report.score + '.png';
    a.href = cv.toDataURL('image/png');
    a.click();
}
