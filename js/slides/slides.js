// =========================================================
// 賞品スライド（賞品の設定・発表スライドの表示・画面の進む／戻る）
// 「3等の発表 → 3等の抽選 → 2等の発表 → 2等の抽選 …」の流れを管理する。
// 抽選そのものは lottery.js に任せる（このファイルは lottery.js の後に読み込む）。
// =========================================================

// ===== 設定 =====
// 賞品スライドを使うなら true
// false にすると、賞品の区別がない（くじ引き画面だけの）動きに戻る
const PRIZE_MODE = true;

// 賞品の一覧（上から順に発表・抽選する）
// rank: 等級　name: 賞品名　image: 写真のパス（src/prizes/ に置く）　count: 当選人数
const PRIZES = [
    { rank: '3等', name: 'ハーゲンダッツギフト券×5', image: 'src/prizes/3-1.png', count: 1 },
    { rank: '3等', name: 'ホットサンドメーカー', image: 'src/prizes/3-2.png', count: 1 },
    { rank: '3等', name: 'だし茶漬けセット', image: 'src/prizes/3-3.png', count: 1 },
    { rank: '2等', name: 'フットマッサージ機', image: 'src/prizes/2-1.png', count: 1 },
    { rank: '2等', name: 'ひつじのいらない枕', image: 'src/prizes/2-2.png', count: 1 },
    { rank: '1等', name: '帝国ホテルハイティーペアチケット\n東京メトロ都営乗り放題チケット×2', image: 'src/prizes/1-1.png', count: 1 },
    { rank: '特賞', name: 'サンシャイン水族館ペアチケット\nクルーズクルーズディナーコースペアチケット', image: 'src/prizes/s.png', count: 1 },
];

// 画面が切り替わるときにふわっと表示するなら true
// （速さは slides.css の --slide-duration で調整）
const SLIDE_TRANSITION = true;

// ===== 画面の並び =====
// 賞品ごとに「発表スライド」と「抽選画面」を交互に並べる
const USE_PRIZES = PRIZE_MODE && PRIZES.length > 0;
const pages = USE_PRIZES
    ? PRIZES.flatMap((_, i) => [{ type: 'prize', prize: i }, { type: 'draw', prize: i }])
    : [];

// ===== 状態 =====
const PAGE_STORAGE_KEY = 'draw_contents.page';
let pageIndex = loadPage();  // 今表示している画面

function loadPage() {
    const saved = loadJSON(PAGE_STORAGE_KEY);
    return Number.isInteger(saved) && saved >= 0 && saved < pages.length ? saved : 0;
}

// ===== 画面要素 =====
const prizePage = document.getElementById('prizePage');
const prizeRank = document.getElementById('prizeRank');
const prizeImage = document.getElementById('prizeImage');
const prizeName = document.getElementById('prizeName');

// ===== 進む・戻る =====
// 「進む」：発表スライドなら抽選画面へ。抽選画面なら、人数がそろうまで抽選し、そろったら次の賞品へ
function slidesNext() {
    if (isDrawing) return;
    const page = pages[pageIndex];
    if (page.type === 'draw' && !isLotteryDone()) {
        startDraw();
    } else if (pageIndex < pages.length - 1) {
        showPage(pageIndex + 1);
    }
}

// 「戻る」：前の画面へ（抽選結果は消えない）
function slidesBack() {
    if (isDrawing || pageIndex === 0) return;
    showPage(pageIndex - 1);
}

function showPage(index) {
    pageIndex = index;
    saveJSON(PAGE_STORAGE_KEY, pageIndex);
    renderSlide(SLIDE_TRANSITION);
}

// 最初の画面に戻す（リセット用）
function resetSlides() {
    pageIndex = 0;
    removeSaved(PAGE_STORAGE_KEY);
}

// ===== 表示 =====
function renderSlide(animate) {
    const page = pages[pageIndex];
    const prize = PRIZES[page.prize];

    prizePage.hidden = page.type !== 'prize';
    drawPage.hidden = page.type !== 'draw';

    if (page.type === 'prize') {
        prizeRank.textContent = prize.rank;
        prizeName.textContent = prize.name;
        prizeName.classList.toggle('multiline', prize.name.includes('\n'));
        prizeImage.hidden = false;
        prizeImage.alt = prize.name;
        prizeImage.src = prize.image;
        fitPrizeImage();
    } else {
        openDrawPage({
            prize: page.prize,
            count: prize.count,
            isLast: pageIndex === pages.length - 1,
            title: `${prize.rank}　${prize.name}`,
            listTitle: `${prize.rank} 当選番号`,
        });
    }

    if (animate) playSlideIn(page.type === 'prize' ? prizePage : drawPage);
}

// 写真が画面からはみ出さないよう、等級と賞品名を除いた残りの高さに収める
// （上限は slides.css の --prize-image-height）
function fitPrizeImage() {
    if (prizePage.hidden) return;
    const NAME_MARGIN = 20;                          // 賞品名の上の余白（slides.css の #prizeName と同じ）
    const screenMargin = window.innerHeight * 0.08;  // 画面の上下に残すすき間
    const available = window.innerHeight - screenMargin - NAME_MARGIN
        - prizeRank.offsetHeight - prizeName.offsetHeight;
    prizeImage.style.maxHeight = `min(var(--prize-image-height), ${Math.max(available, 100)}px)`;
}

window.addEventListener('resize', fitPrizeImage);

// 画面をふわっと表示するアニメーションを最初から再生する
function playSlideIn(element) {
    element.classList.remove('slide-in');
    void element.offsetWidth;
    element.classList.add('slide-in');
}

// 写真が見つからないときは、壊れた画像アイコンを出さずに隠す
prizeImage.addEventListener('error', () => { prizeImage.hidden = true; });
