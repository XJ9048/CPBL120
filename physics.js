// 每場取六個均勻亂數中的第二小值，即 Beta(2,5)。
// 換算到 3～10 分，平均 5 分、眾數 4.4 分，雙方共用。
function drawBaseRuns() {
    let first = Infinity, second = Infinity;
    for (let i = 0; i < 6; i++) {
        const value = rand();
        if (value < first) {
            second = first;
            first = value;
        } else if (value < second) {
            second = value;
        }
    }
    return 3 + 7 * second;
}

// 固定守位索引。CP 是第 14 號索引，請勿按畫面順序重排。
const slots = 'C SS 2B 3B CF LF RF 1B DH SP SP SP SP SP CP RP RP RP'.split(' ');

// 第 1 至 9 棒每場預估打席數，合計 38。
const pa = [4.66, 4.55, 4.44, 4.33, 4.22, 4.11, 4, 3.90, 3.79];

let state = 123456;

function rand() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
}

// 彙整打線與守備，再按 6 局先發、1 局終結、每位中繼 2/3 局加權。
function rates(team) {
    let atk = 0, def = 0;
    for (let i = 0; i < 9; i++) {
        atk += team[i].x * pa[i] / 38;
        def += team[i].d[team[i].slot];
    }
    let pen = team[14].x + team.slice(15).reduce((s, r) => s + 2 * r.x / 3, 0);
    return { atk, def, rot: team.slice(9, 14).map(r => (6 * r.x + pen) / 9) };
}

// 將能力倍率轉換成期望得失分，每一組代表一名先發。
function means(s, alpha, base = 4.5) {
    return s.rot.map(p => [base * Math.pow(Math.max(.05, s.atk), alpha), Math.max(.05, base * Math.pow(Math.max(.05, p), alpha) - s.def)]);
}

// 依期望得分抽出非負整數。
function poisson(m) {
    let x = 0, t = Math.exp(-m), p = rand();
    while (p > t) {
        x++;
        p *= rand();
    }
    return x;
}

// fixed 為 0 時抽取右偏基準分，平手逐局加賽。
function season(s, alpha = 1.275, fixed = 0) {
    return Array.from({ length: 120 }, (_, i) => {
        let base = fixed || drawBaseRuns();
        let [a, b] = means(s, alpha, base)[i % 5], r = poisson(a), l = poisson(b), inn = 9;
        while (r === l) {
            r += poisson(a / 9);
            l += poisson(b / 9);
            inn++;
        }
        return { r, l, inn, win: r > l };
    });
}

// 計算順序為九棒、五名先發、終結者、三名中繼。與畫面次序不同。
const strength = () => rates(B.concat([9, 10, 11, 12, 13, 14, 15, 16, 17]).map(i => ({ ...A[i], slot: slots[i] })));
