// =========================================================
// くじ引き（抽選・抽選済み一覧・不在マーク・結果の保存）
// 賞品スライドのことは知らない。どの賞品の抽選かは slides.js が openDrawPage() で教える。
// =========================================================

// ===== 設定 =====
const START_NUMBER = 1;   // 開始番号
const END_NUMBER = 88;    // 終了番号

// 除外する番号（重複して書いても問題なし）
const EXCLUDED_NUMBERS = [
    6, 7, 12, 13, 16, 18,
    20, 21, 23, 27, 29, 30, 33, 36,
    56, 63, 67, 72, 73, 74, 75, 76, 77, 78,
    81, 82, 83, 87, 88,
];

const MAX_ROW = 5;             // 一覧で縦に並べる数字の個数
const SHUFFLE_INTERVAL = 100;  // 抽選中に数字を切り替える間隔（ミリ秒）
// const DRAW_DURATION = 600;    // 抽選開始から確定までの時間（ミリ秒）
const DRAW_DURATION = 3500;    // 抽選開始から確定までの時間（ミリ秒）

// const SHOW_REMAINING = true;   // 残り人数を表示するなら true、隠すなら false
const SHOW_REMAINING = false;   // 残り人数を表示するなら true、隠すなら false

const SAVE_RESULTS = true;     // 抽選結果をブラウザに保存し、再読み込みしても復元するなら true

// 効果音（抽選中のドラムロールと、決まった瞬間の音）
const SOUND_ENABLED = true;    // 効果音を鳴らすなら true
// 音声ファイルのパス。空（''）にすると合成音を鳴らす
const DRUMROLL_FILE = 'src/sound/ドラムロール.mp3';  // 抽選中の音
const RESULT_FILE = 'src/sound/jaja.mp3';             // 決まった瞬間の音
// 音量（0〜1）
const DRUMROLL_VOLUME = 0.8;
const RESULT_VOLUME = 0.8;

// 番号が決まった瞬間に、数字を拡大するアニメーションを出すなら true
// （大きさや速さは lottery.css の --reveal-... で調整）
const REVEAL_ANIMATION = true;

// 不在マーク：当選者がその場にいなかった番号に取り消し線を付ける
// ・ABSENT_KEY を押す → 直前に引いた番号に付ける（もう一度押すと外す）
// ・一覧の数字をクリック → その番号に付ける／外す（あとから変更したいとき用）
// 不在の人は当選人数に数えないので、その分だけ引き直せる
const ABSENT_MARK_ENABLED = true;
const ABSENT_KEY = 'KeyX';     // X キー

// ===== 状態 =====
const STORAGE_KEY = 'draw_contents.draws';
const ABSENT_STORAGE_KEY = 'draw_contents.absentNumbers';
const draws = loadDraws();                                   // 抽選結果（引いた順）{ number, prize }
const absentNumbers = new Set(loadList(ABSENT_STORAGE_KEY)); // 不在マークを付けた番号
let shownNumber = null;   // 大きく表示中の当選番号
let isDrawing = false;

// 今の抽選画面の情報（openDrawPage() で設定される）
// prize: 賞品の番号（賞品の区別がないときは null）　count: 当選人数（制限なしなら null）
// isLast: 最後の賞品か（ボタンの文字を「終了」にするため）
let drawContext = { prize: null, count: null, isLast: true };

const sound = createSoundPlayer({
    enabled: SOUND_ENABLED,
    drumrollFile: DRUMROLL_FILE,
    resultFile: RESULT_FILE,
    drumrollVolume: DRUMROLL_VOLUME,
    resultVolume: RESULT_VOLUME,
});

// ===== 画面要素 =====
const drawPage = document.getElementById('drawPage');
const drawTitle = document.getElementById('drawTitle');
const progress = document.getElementById('progress');
const drawButton = document.getElementById('drawButton');
const result = document.getElementById('result');
const resultNum = document.getElementById('result_num');
const listTitle = document.getElementById('listTitle');
const table = document.getElementById('selectedTable');
const remaining = document.getElementById('remaining');

// ===== 保存・復元（slides.js からも使う） =====
function loadJSON(key) {
    if (!SAVE_RESULTS) return null;
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
}

function saveJSON(key, value) {
    if (!SAVE_RESULTS) return;
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // 保存できない環境でも抽選自体は続けられるようにする
    }
}

function removeSaved(key) {
    try {
        localStorage.removeItem(key);
    } catch {}
}

function loadList(key) {
    const saved = loadJSON(key);
    return Array.isArray(saved) ? saved.filter(Number.isInteger) : [];
}

function loadDraws() {
    const saved = loadJSON(STORAGE_KEY);
    if (!Array.isArray(saved)) return [];
    return saved.filter((d) => d && Number.isInteger(d.number)
        && (d.prize === null || Number.isInteger(d.prize)));
}

function saveLottery() {
    saveJSON(STORAGE_KEY, draws);
    saveJSON(ABSENT_STORAGE_KEY, [...absentNumbers]);
}

// 抽選結果と不在マークを消す
function resetLottery() {
    if (isDrawing) return;
    draws.length = 0;
    absentNumbers.clear();
    removeSaved(STORAGE_KEY);
    removeSaved(ABSENT_STORAGE_KEY);
}

// ===== 集計 =====
// 今の抽選画面の賞品で引いた番号（引いた順）
function currentNumbers() {
    return draws.filter((d) => d.prize === drawContext.prize).map((d) => d.number);
}

// 不在マークの付いていない当選者の人数
function winnerCount() {
    return currentNumbers().filter((n) => !absentNumbers.has(n)).length;
}

// 今の賞品の当選人数がそろったか（人数の制限がないときは常に false）
function isLotteryDone() {
    return drawContext.count !== null && winnerCount() >= drawContext.count;
}

// まだ引かれていない番号の一覧を返す
function getAvailableNumbers() {
    const excluded = new Set([...EXCLUDED_NUMBERS, ...draws.map((d) => d.number)]);
    const numbers = [];
    for (let n = START_NUMBER; n <= END_NUMBER; n++) {
        if (!excluded.has(n)) numbers.push(n);
    }
    return numbers;
}

function pickRandom(array) {
    return array[Math.floor(Math.random() * array.length)];
}

// ===== 抽選 =====
function startDraw() {
    // 抽選中は受け付けない（同じ番号が2回出るのを防ぐ）
    if (isDrawing) return;

    const availableNumbers = getAvailableNumbers();

    // 残りがなければ演出なしで終了表示
    if (availableNumbers.length === 0) {
        showFinished();
        return;
    }

    const prize = drawContext.prize;
    isDrawing = true;
    drawButton.disabled = true;
    result.textContent = '';
    shownNumber = null;
    resultNum.classList.remove('reveal', 'absent');
    if (HIDE_CURSOR) hideCursor();
    sound.startDrumroll(DRAW_DURATION);

    // 抽選中はランダムな番号を表示し続ける
    const intervalId = setInterval(() => {
        resultNum.textContent = pickRandom(availableNumbers);
    }, SHUFFLE_INTERVAL);

    setTimeout(() => {
        clearInterval(intervalId);
        sound.stopDrumroll();
        sound.playResult();

        const drawnNumber = pickRandom(availableNumbers);
        draws.push({ number: drawnNumber, prize });
        saveLottery();

        result.textContent = '選ばれた番号は:';
        resultNum.textContent = drawnNumber;
        shownNumber = drawnNumber;
        if (REVEAL_ANIMATION) playReveal();

        isDrawing = false;
        renderDrawStatus();
    }, DRAW_DURATION);
}

// ===== 不在マーク =====
function toggleAbsent(number) {
    if (!ABSENT_MARK_ENABLED || isDrawing || drawPage.hidden) return;
    if (!currentNumbers().includes(number)) return;
    if (absentNumbers.has(number)) {
        absentNumbers.delete(number);
    } else {
        absentNumbers.add(number);
    }
    saveLottery();
    renderDrawStatus();
}

// この賞品で直前に引いた番号の不在マークを付ける／外す
function toggleAbsentLast() {
    const numbers = currentNumbers();
    if (numbers.length > 0) toggleAbsent(numbers[numbers.length - 1]);
}

// ===== 表示 =====
// 抽選画面を開く
// title: 画面上部の見出し　listTitle: 一覧の見出し（省略すると元の文言のまま）
function openDrawPage({ prize = null, count = null, isLast = true, title, listTitle: listHeading } = {}) {
    drawContext = { prize, count, isLast };
    if (title !== undefined) drawTitle.textContent = title;
    if (listHeading !== undefined) listTitle.textContent = listHeading;
    progress.hidden = count === null;

    // この賞品で最後に引いた番号を表示し直す
    const numbers = currentNumbers();
    shownNumber = numbers.length > 0 ? numbers[numbers.length - 1] : null;
    result.textContent = shownNumber === null ? '開始' : '選ばれた番号は:';
    resultNum.textContent = shownNumber === null ? '' : shownNumber;
    resultNum.classList.remove('reveal');
    renderDrawStatus();
}

// 一覧・人数・ボタンを描き直す
function renderDrawStatus() {
    renderTable();
    renderRemaining();

    if (drawContext.count !== null) {
        progress.textContent = `当選 ${winnerCount()} / ${drawContext.count} 人`;
    }

    const done = isLotteryDone();
    drawButton.textContent = !done ? 'くじ引き' : (drawContext.isLast ? '終了' : '次の賞品へ');
    drawButton.disabled = isDrawing || (done && drawContext.isLast);
}

// 抽選済み一覧を描き直す
// 上から下へ MAX_ROW 個ずつ並べ、埋まったら右の列へ進む。最新の番号だけ強調する。
function renderTable() {
    const numbers = currentNumbers();
    table.innerHTML = '';
    numbers.forEach((number, i) => {
        const rowIndex = i % MAX_ROW;
        const row = table.rows[rowIndex] || table.insertRow(-1);
        const cell = row.insertCell(-1);
        cell.textContent = number;
        cell.dataset.number = number;
        cell.className = (i === numbers.length - 1) ? 'last-child' : 'first-child';
        if (absentNumbers.has(number)) cell.classList.add('absent');
    });
    // 大きく表示中の番号にも不在マークを反映する
    resultNum.classList.toggle('absent', shownNumber !== null && absentNumbers.has(shownNumber));
}

function renderRemaining() {
    remaining.textContent = `残り ${getAvailableNumbers().length} 人`;
}

function showFinished() {
    result.textContent = '終了';
    resultNum.textContent = '';
    shownNumber = null;
    resultNum.classList.remove('reveal', 'absent');
}

// 数字を拡大するアニメーションを最初から再生する
function playReveal() {
    resultNum.classList.remove('reveal');
    void resultNum.offsetWidth;  // アニメーションをリセットするためのおまじない
    resultNum.classList.add('reveal');
}

// ===== 初期設定 =====
table.addEventListener('click', (e) => {
    const cell = e.target.closest('td');
    if (cell) toggleAbsent(Number(cell.dataset.number));
});

remaining.hidden = !SHOW_REMAINING;
table.classList.toggle('absent-enabled', ABSENT_MARK_ENABLED);
