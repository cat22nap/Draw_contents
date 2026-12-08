// =========================================================
// 全体のつなぎ役（キー操作・マウスカーソル・リセット・起動）
// 賞品スライドを使うときは slides.js に、使わないときは lottery.js に操作を渡す。
// =========================================================

// ===== 設定 =====
// 「進む」キー（抽選する／次の画面へ）：スペース・Enter・→・↓・PageDown
// プレゼン用リモコンの「次へ」ボタンは、たいてい → か PageDown を送る
const DRAW_KEYS = ['Space', 'Enter', 'NumpadEnter', 'ArrowRight', 'ArrowDown', 'PageDown'];
// 「戻る」キー（前の画面へ。抽選結果は消えない）：←・↑・PageUp
const BACK_KEYS = ['ArrowLeft', 'ArrowUp', 'PageUp'];

// マウスカーソルを自動で隠す（抽選中と、マウスを動かさずに一定時間たったとき）
const HIDE_CURSOR = true;
const CURSOR_HIDE_DELAY = 2000;  // マウスを止めてから隠すまでの時間（ミリ秒）

// リセットのキー操作：Shift + Backspace（確認ダイアログが出る）
// 画面にはリセットボタンを置かない。開発者ツールのコンソールで resetDraw() と打ってもリセットできる

// ===== 進む・戻る =====
function goNext() {
    if (USE_PRIZES) {
        slidesNext();
    } else {
        startDraw();
    }
}

function goBack() {
    if (USE_PRIZES) slidesBack();
}

// ===== リセット =====
function resetDraw() {
    if (isDrawing) return;
    resetLottery();
    resetSlides();
    showFirstPage();
}

// ===== マウスカーソル =====
let cursorTimer = null;

function hideCursor() {
    clearTimeout(cursorTimer);
    document.documentElement.classList.add('hide-cursor');
}

function showCursorForAWhile() {
    document.documentElement.classList.remove('hide-cursor');
    clearTimeout(cursorTimer);
    cursorTimer = setTimeout(hideCursor, CURSOR_HIDE_DELAY);
}

// ===== 操作 =====
drawButton.addEventListener('click', goNext);

document.addEventListener('keydown', (e) => {
    // リセット：Shift + Backspace
    if (e.shiftKey && e.code === 'Backspace') {
        e.preventDefault();
        if (!isDrawing && confirm('抽選結果をすべて消去して最初からやり直しますか？')) {
            resetDraw();
        }
        return;
    }

    // 不在マーク：この賞品で直前に引いた番号
    if (e.code === ABSENT_KEY && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (!e.repeat) toggleAbsentLast();
        return;
    }

    if (DRAW_KEYS.includes(e.code)) {
        // ボタンにフォーカスがあるときの二重実行や、ページのスクロールを防ぐ
        e.preventDefault();
        if (!e.repeat) goNext();
    } else if (BACK_KEYS.includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) goBack();
    }
});

if (HIDE_CURSOR) {
    document.addEventListener('mousemove', showCursorForAWhile);
    showCursorForAWhile();
}

// ===== 起動 =====
function showFirstPage() {
    if (USE_PRIZES) {
        renderSlide(false);
    } else {
        prizePage.hidden = true;
        drawPage.hidden = false;
        openDrawPage();
    }
}

showFirstPage();
