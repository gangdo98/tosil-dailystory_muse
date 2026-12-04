/* 토실 다이어리 — 피드형 만화 사이트
   디자인: 기존 가족 사이트와 동일 (크림 #FBF6EC / 민트 #2F7F68 / Pretendard + Gowun Batang)
   데이터: 기본 에피소드는 아래 EPISODES 배열에, 가족이 폰에서 직접 올린 글은
          Firebase(tosil_story/home/muse_dailystory)에 쌓여요. 둘을 합쳐서 보여줘요.
   좋아요 기능은 2026-12-04에 빼고, 그 자리에 '이미지 저장' 버튼을 넣었어요.
   2026-12-04: 직접 사진 올리고 글 쓰기 + 두 폰 실시간 동기화를 더했어요.
*/
(function(){
"use strict";

var BIRTH = new Date(2027, 3, 12); // 출산 예정일 2027-04-12
var AVATAR = "https://gangdo98.github.io/assets/tosili/poses-muse/001.png";

/* ---------- Firebase (다른 _muse 사이트와 같은 tosil-family DB) ---------- */
var FB_CONFIG = {
  apiKey: "AIzaSyCvKMCwlJ-C0hgNQU_9mdWckhWciYa49js",
  authDomain: "tosil-family.firebaseapp.com",
  databaseURL: "https://tosil-family-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "tosil-family",
  storageBucket: "tosil-family.firebasestorage.app",
  messagingSenderId: "1017568368990",
  appId: "1:1017568368990:web:f6a30f86556847b01957cf"
};
var FB_ROOT = "tosil_story/home/muse_dailystory";
var DB = null;
var PENDING_KEY = "tosil.dailystory.pending.v1";

/* ---------- 기본 에피소드 데이터 ---------- */
var EPISODES = [
  {
    id: "ep1",
    no: "1화",
    title: "아빠 목소리",
    date: "2026-12-03",
    caption: "쿨쿨 자고 있는데, 밖에서 아빠가 동화책을 읽어줘요. 토실이가 귀를 쫑긋 세우더니, 통통! 발로 대답했어요.",
    images: [
      { src: "assets/ep1-summary.png", alt: "1화 한 장 그림 요약 — 아빠 목소리", tag: "한 장 그림 요약" },
      { src: "assets/ep1-manga.png", alt: "1화 만화 컷 — 아빠 목소리", tag: "만화 컷" }
    ],
    status: "open"
  }
];

/* ---------- 직접 올린 에피소드 (Firebase + 올리는 중 임시 보관) ---------- */
var USER_EPISODES = [];
var PENDING = [];            // 아직 DB에 확인되지 않은 글 (화면에는 바로 보여 줘요)
var PENDING_TRIES = {};
var retryTimer = null;

function loadPending(){
  try {
    var v = JSON.parse(localStorage.getItem(PENDING_KEY) || "null");
    if (v && Array.isArray(v.items)) PENDING = v.items.filter(function(e){ return e && e.id; });
  } catch(e){}
}
function savePending(){
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ items: PENDING })); }
  catch(e){ /* 저장 공간이 모자라면 이번 화면에만 남겨 둬요 */ }
}
loadPending();

/* ---------- 날짜 / D-day ---------- */
function dayDiff(a, b){ // a-b (일 단위, KST 자정 기준)
  var da = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  var db = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((da - db) / 86400000);
}
function ddayLabel(date){
  var d = dayDiff(BIRTH, date);
  if (d > 0) return "D-" + d;
  if (d === 0) return "D-day";
  return "D+" + (-d);
}
function todayDday(){ return ddayLabel(new Date()); }
function fmtDate(iso){
  var p = String(iso || "").split("-");
  if (p.length < 3) return iso || "";
  return p[0] + "." + p[1] + "." + p[2];
}
function ymd(d){
  var m = d.getMonth() + 1, day = d.getDate();
  return d.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
}
function parseDate(iso){
  var d = new Date(String(iso || "") + "T00:00:00+09:00");
  return isNaN(d.getTime()) ? new Date() : d;
}

/* ---------- 에피소드 합치기 (기본 + 직접 올린 글) ---------- */
function numberedEpisodes(){
  var list = EPISODES.filter(function(ep){ return ep.status === "open"; }).slice();
  var users = USER_EPISODES.filter(function(ep){ return ep.status !== "closed"; }).slice().sort(function(a, b){
    var da = a.date || "", db = b.date || "";
    if (da !== db) return da < db ? -1 : 1;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });
  users.forEach(function(ep, i){ ep.no = (list.length + i + 1) + "화"; });
  return list.concat(users);
}
function visibleEpisodes(){ return numberedEpisodes().reverse(); } // 새 글이 위로
function findEpisode(id){
  var all = numberedEpisodes();
  for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
  return null;
}

/* ---------- 이미지 저장 (fetch → blob → a[download]) ---------- */
var DL_ICON = '<svg class="action__icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10"/><path d="M8 10.5l4 4 4-4"/><path d="M5 18.5h14"/></svg>';

function fileExt(src){
  var m = /^data:image\/([a-z]+)/i.exec(String(src));
  if (m) return m[1].toLowerCase() === "jpeg" ? "jpg" : m[1].toLowerCase();
  m = /\.(png|jpe?g|webp|gif|svg)$/i.exec(String(src).split("?")[0]);
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : "png";
}
function safeName(s){
  return String(s).replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "-");
}
function imageName(ep, im, idx, total){
  var base = "토실다이어리-" + safeName(ep.no) + "-" + safeName(ep.title);
  if (total > 1) base += "-" + (idx + 1);
  return base + "." + fileExt(im.src);
}
function triggerBlobDownload(blob, name){
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url; a.download = name; a.rel = "noopener";
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(e){} }, 20000);
}
/* 같은 주소(깃허브 페이지)라 download 속성만으로도 저장되지만, 확실히 파일로 받도록 blob으로 한 번 받아 저장해요. */
function saveFile(src, name){
  return new Promise(function(resolve, reject){
    if (!window.fetch || !window.URL || !URL.createObjectURL){ reject(new Error("no-fetch")); return; }
    fetch(src, { cache: "force-cache" }).then(function(r){
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.blob();
    }).then(function(blob){
      triggerBlobDownload(blob, name);
      resolve();
    }).catch(reject);
  });
}
function directDownload(src, name){
  var a = document.createElement("a");
  a.href = src; a.download = name || ""; a.rel = "noopener";
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}
function wait(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
function flashDone(btn){
  if (!btn) return;
  btn.classList.add("is-done");
  setTimeout(function(){ btn.classList.remove("is-done"); }, 1400);
}
/* indexes: 저장할 그림 번호들 (없으면 이 화의 모든 그림) */
function saveImages(ep, indexes, btn){
  if (!ep || !ep.images.length) return;
  var total = ep.images.length;
  var list = (indexes && indexes.length) ? indexes : ep.images.map(function(_, i){ return i; });
  var done = 0, fallback = 0;
  if (btn){ btn.disabled = true; }
  var chain = Promise.resolve();
  list.forEach(function(idx, k){
    chain = chain.then(function(){
      if (k > 0) return wait(700); // 여러 장일 때 브라우저가 연속 저장을 막지 않게 조금씩 띄워요
    }).then(function(){
      var im = ep.images[idx];
      if (!im) return;
      var name = imageName(ep, im, idx, total);
      return saveFile(im.src, name).then(function(){ done++; }, function(){
        fallback++; directDownload(im.src, name); // blob을 못 받으면 브라우저 기본 저장으로
      });
    });
  });
  chain.then(function(){
    if (btn) btn.disabled = false;
    if (fallback) toast("저장을 마쳤어요 · 안 받아졌으면 그림을 길게 눌러 저장해 주세요");
    else if (done > 1) toast(done + "장 저장했어요 · 다운로드 폴더를 확인해 주세요");
    else toast("이미지 저장했어요 · 다운로드 폴더를 확인해 주세요");
    flashDone(btn);
  });
}
/* 캐러셀에서 지금 보고 있는 그림 번호 */
function slideIndex(carousel){
  if (!carousel || !carousel.children.length) return 0;
  var w = carousel.clientWidth || 1;
  var i = Math.round(carousel.scrollLeft / w);
  return Math.max(0, Math.min(carousel.children.length - 1, i));
}

/* ---------- 그림 없이 글만 올린 화의 자리 ---------- */
function placeholderHtml(){
  return '<div class="post__ph" aria-hidden="true">🐣</div>';
}

/* ---------- 피드 렌더링 ---------- */
function esc(s){
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function renderFeed(){
  var feed = document.getElementById("feed");
  var html = visibleEpisodes().map(function(ep){
    var d = parseDate(ep.date);
    var imgs = ep.images.map(function(im){
      return '<img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '" loading="lazy">';
    }).join("");
    var hint = ep.images.length > 1 ? '<div class="carousel__hint">◀ ▶ 넘겨서 보기 · ' + ep.images.map(function(im){ return esc(im.tag); }).join(" · ") + '</div>' : "";
    return '' +
    '<article class="post" id="post-' + esc(ep.id) + '">' +
      '<div class="post__head">' +
        '<img class="post__avatar" src="' + AVATAR + '" alt="토실이">' +
        '<div><div class="post__name">토실이네</div>' +
        '<div class="post__meta">@tosil_dailystory · ' + fmtDate(ep.date) + (ep.source === "user" ? " · 직접 올린 이야기" : "") + '</div></div>' +
        '<span class="post__dday">' + ddayLabel(d) + '</span>' +
      '</div>' +
      '<h2 class="post__title">' + esc(ep.no) + ' ' + esc(ep.title) + '</h2>' +
      (ep.caption ? '<p class="post__caption">' + esc(ep.caption) + '</p>' : '') +
      (imgs ? '<div class="carousel">' + imgs + '</div>' + hint : placeholderHtml()) +
      '<div class="post__actions">' +
        (imgs ? '<button class="action action--save" type="button" data-save="' + esc(ep.id) + '">' + DL_ICON + '<span class="action__label">이미지 저장</span></button>' : '') +
        '<button class="action" type="button" data-share="' + esc(ep.id) + '">공유하기</button>' +
      '</div>' +
    '</article>';
  }).join("");
  feed.innerHTML = html || '<p class="feed__end">아직 올라온 에피소드가 없어요.</p>';
  feed.querySelectorAll(".post").forEach(function(post){
    var car = post.querySelector(".carousel");
    if (car){
      car.addEventListener("click", function(){ openPost(post.id.replace("post-", "")); });
    }
    post.querySelector(".post__title").addEventListener("click", function(){ openPost(post.id.replace("post-", "")); });
  });
  feed.querySelectorAll("[data-save]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var id = btn.getAttribute("data-save");
      var ep = findEpisode(id);
      if (!ep) return;
      var post = btn.closest(".post");
      var car = post ? post.querySelector(".carousel") : null;
      saveImages(ep, [slideIndex(car)], btn);
    });
  });
  feed.querySelectorAll("[data-share]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var id = btn.getAttribute("data-share");
      var url = location.href.split("#")[0] + "#post-" + id;
      shareText(url, "링크를 복사했어요");
    });
  });
}
/* ---------- 인스타 스타일 그리드 + 게시물 모달 ---------- */
var currentPost = null;
function renderGrid(){
  var grid = document.getElementById("grid");
  grid.innerHTML = visibleEpisodes().map(function(ep){
    var first = ep.images[0];
    return '' +
    '<button class="grid__item' + (first ? '' : ' grid__item--text') + '" data-grid-ep="' + esc(ep.id) + '">' +
      (first ? '<img src="' + esc(first.src) + '" alt="' + esc(ep.no + " " + ep.title) + '" loading="lazy">'
             : '<div class="grid__ph" aria-hidden="true">🐣</div>') +
      '<span>' + esc(ep.no + " " + ep.title) + '</span>' +
    '</button>';
  }).join("") || '<p class="feed__end">아직 올라온 에피소드가 없어요.</p>';
  grid.querySelectorAll("[data-grid-ep]").forEach(function(btn){
    btn.addEventListener("click", function(){ openPost(btn.getAttribute("data-grid-ep")); });
  });
}
function updateStats(){
  document.getElementById("statEpisodes").textContent = numberedEpisodes().length;
}
function renderAll(){ renderFeed(); renderGrid(); updateStats(); }

function openPost(id){
  var ep = findEpisode(id);
  if (!ep) return;
  currentPost = ep;
  var d = parseDate(ep.date);
  var carousel = document.getElementById("modalCarousel");
  carousel.innerHTML = ep.images.map(function(im){
    return '<img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '" loading="lazy">';
  }).join("");
  if (!ep.images.length){
    carousel.className = "carousel";
    carousel.innerHTML = placeholderHtml();
  }
  document.getElementById("modalTitle").textContent = ep.no + " " + ep.title;
  document.getElementById("modalCaption").textContent = ep.caption || "";
  document.getElementById("modalMeta").textContent = fmtDate(ep.date) + " · " + ddayLabel(d) + (ep.images.length ? " · " + ep.images.map(function(im){ return im.tag; }).join(" · ") : "");
  carousel.scrollLeft = 0;
  var allBtn = document.getElementById("modalSaveAll");
  allBtn.hidden = ep.images.length < 2;
  document.getElementById("modalSaveAllLabel").textContent = "전체 저장 (" + ep.images.length + "장)";
  document.getElementById("modalSave").hidden = !ep.images.length;
  var delBtn = document.getElementById("modalDelete");
  resetDeleteBtn();
  delBtn.hidden = ep.source !== "user";
  var modal = document.getElementById("postModal");
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}
function closePost(){
  var modal = document.getElementById("postModal");
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  currentPost = null;
}
document.querySelectorAll("#postModal [data-close]").forEach(function(el){
  el.addEventListener("click", closePost);
});
document.addEventListener("keydown", function(e){
  if (e.key === "Escape"){ closePost(); closeWrite(); }
});
document.getElementById("modalSave").addEventListener("click", function(){
  if (!currentPost) return;
  saveImages(currentPost, [slideIndex(document.getElementById("modalCarousel"))], this);
});
document.getElementById("modalSaveAll").addEventListener("click", function(){
  if (!currentPost) return;
  saveImages(currentPost, null, this);
});

/* ---------- 직접 올린 이야기 지우기 (두 번 눌러 확인) ---------- */
var deleteArmed = false, deleteTimer = null;
function resetDeleteBtn(){
  deleteArmed = false;
  clearTimeout(deleteTimer);
  var b = document.getElementById("modalDelete");
  if (!b) return;
  b.textContent = "이 이야기 삭제";
  b.classList.remove("is-armed");
}
document.getElementById("modalDelete").addEventListener("click", function(){
  if (!currentPost || currentPost.source !== "user") return;
  if (!deleteArmed){
    deleteArmed = true;
    this.textContent = "한 번 더 누르면 지워요";
    this.classList.add("is-armed");
    deleteTimer = setTimeout(resetDeleteBtn, 4000);
    return;
  }
  var id = currentPost.id;
  resetDeleteBtn();
  deleteEpisode(id);
});

function deleteEpisode(id){
  var ep = findEpisode(id);
  USER_EPISODES = USER_EPISODES.filter(function(e){ return e.id !== id; });
  PENDING = PENDING.filter(function(e){ return e.id !== id; });
  savePending();
  closePost();
  renderAll();
  toast("이야기를 지웠어요");
  if (!DB) return;
  DB.ref(FB_ROOT + "/episodes/" + id).remove().catch(function(err){
    console.warn("[dailystory] 삭제 실패", err && err.code);
    toast("지우지 못했어요 · 잠시 뒤 다시 해 주세요");
  });
}

/* ---------- SNS 공유 ---------- */
function postText(ep){
  return "토실토실 아기토실이 " + ep.no + " " + ep.title + "\n" + (ep.caption || "") + "\n#토실이 #토실토실아기토실이 #배속토실이일기";
}
function postUrl(ep){
  return location.href.split("#")[0] + "#post-" + ep.id;
}
function downloadImage(src, filename){
  var a = document.createElement("a");
  a.href = src; a.download = filename || "tosil.png";
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}
/* X: 작성창에 글+링크 채워서 열기 (사진은 X가 링크로 안 붙여줘서 직접 첨부) */
document.getElementById("shareX").addEventListener("click", function(){
  if (!currentPost) return;
  var url = "https://twitter.com/intent/tweet?text=" + encodeURIComponent(postText(currentPost)) + "&url=" + encodeURIComponent(postUrl(currentPost));
  window.open(url, "_blank");
  toast("X 작성창이 열렸어요. 사진은 직접 첨부해줘");
});
/* 인스타: 휴대폰 공유창으로 사진 파일 넘기기 (안 되면 사진 저장) */
document.getElementById("shareIG").addEventListener("click", function(){
  if (!currentPost) return;
  var ep = currentPost;
  if (!ep.images.length){ toast("사진이 없는 이야기라 인스타로는 못 넘겨요"); return; }
  var files = [];
  var jobs = ep.images.slice(0, 10).map(function(im){
    return fetch(im.src).then(function(r){ return r.blob(); }).then(function(b){
      files.push(new File([b], "tosil-" + ep.id + "-" + files.length + "." + fileExt(im.src), { type: b.type || "image/png" }));
    }).catch(function(){});
  });
  Promise.all(jobs).then(function(){
    if (files.length && navigator.canShare && navigator.canShare({ files: files })){
      navigator.share({ files: files, text: postText(ep) }).catch(function(){});
    } else {
      downloadImage(ep.images[0].src, "tosil-" + ep.id + "." + fileExt(ep.images[0].src));
      toast("사진을 저장했어요. 인스타 앱에서 올려줘");
    }
  });
});
/* 틱톡: 사진 저장 + 문구 복사 (틱톡은 웹에서 바로 올리는 기능이 없어요) */
document.getElementById("shareTT").addEventListener("click", function(){
  if (!currentPost) return;
  var ep = currentPost;
  if (ep.images.length) downloadImage(ep.images[0].src, "tosil-" + ep.id + "." + fileExt(ep.images[0].src));
  shareText(postText(ep), "사진 저장 + 문구 복사했어요. 틱톡 앱에서 올려줘");
});

/* ---------- 이미지 압축 (장변 1200px WebP → 그래도 크면 1000px JPEG) ---------- */
function drawScaled(img, maxSide, quality){
  var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  var scale = Math.min(1, maxSide / Math.max(w || 1, h || 1));
  var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
  var cv = document.createElement("canvas");
  cv.width = cw; cv.height = ch;
  var ctx = cv.getContext("2d");
  ctx.fillStyle = "#FFFFFF";           // 투명 PNG도 하얀 바탕으로 (JPEG 대비)
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch);
  var data = cv.toDataURL("image/webp", quality);
  if (data.indexOf("data:image/webp") !== 0){          // WebP가 안 되는 브라우저
    data = cv.toDataURL("image/jpeg", quality);
  }
  return { src: data, w: cw, h: ch };
}
function compressImage(file){
  return new Promise(function(resolve, reject){
    if (!/^image\//i.test(file.type || "")){ reject(new Error("not-image")); return; }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function(){
      try {
        var out = drawScaled(img, 1200, 0.82);
        if (out.src.length > 900000) out = drawScaled(img, 1000, 0.7);  // 1장이 너무 크면 한 번 더 줄여요
        URL.revokeObjectURL(url);
        out.name = file.name || "";
        resolve(out);
      } catch(e){
        URL.revokeObjectURL(url);
        reject(e);
      }
    };
    img.onerror = function(){ URL.revokeObjectURL(url); reject(new Error("decode")); };
    img.src = url;
  });
}

/* ---------- 글 작성 모달 ---------- */
var writeImages = [];   // [{src,w,h,name}]
var writeBusy = false;

function $w(id){ return document.getElementById(id); }

function setWriteBusy(on, msg){
  writeBusy = !!on;
  $w("writeSubmit").disabled = !!on;
  $w("writePick").disabled = !!on;
  $w("writeStatus").textContent = msg || "";
}
function paintWriteDday(){
  var v = $w("writeDate").value;
  $w("writeDday").textContent = v ? ddayLabel(parseDate(v)) : todayDday();
}
function renderThumbs(){
  var box = $w("writeThumbs");
  box.innerHTML = writeImages.map(function(im, i){
    return '<div class="thumb" data-idx="' + i + '">' +
      '<img src="' + esc(im.src) + '" alt="올릴 사진 ' + (i + 1) + '">' +
      (i === 0 ? '<span class="thumb__badge">대표</span>' : '') +
      '<div class="thumb__tools">' +
        '<button type="button" data-move="-1" aria-label="앞으로"' + (i === 0 ? ' disabled' : '') + '>‹</button>' +
        '<button type="button" data-move="1" aria-label="뒤로"' + (i === writeImages.length - 1 ? ' disabled' : '') + '>›</button>' +
        '<button type="button" data-remove aria-label="빼기">✕</button>' +
      '</div>' +
    '</div>';
  }).join("");
  $w("writePhotoNote").textContent = writeImages.length
    ? writeImages.length + "장 담았어요 · 첫 사진이 대표 그림이에요"
    : "여러 장 고를 수 있어요 · 첫 사진이 대표 그림";
}
$w("writeThumbs").addEventListener("click", function(e){
  var btn = e.target.closest("button");
  if (!btn || writeBusy) return;
  var thumb = btn.closest(".thumb");
  var idx = Number(thumb.getAttribute("data-idx"));
  if (btn.hasAttribute("data-remove")){
    writeImages.splice(idx, 1);
  } else {
    var dir = Number(btn.getAttribute("data-move"));
    var to = idx + dir;
    if (to < 0 || to >= writeImages.length) return;
    var tmp = writeImages[idx];
    writeImages[idx] = writeImages[to];
    writeImages[to] = tmp;
  }
  renderThumbs();
});

function openWrite(){
  writeImages = [];
  $w("writeTitle").value = "";
  $w("writeBody").value = "";
  $w("writeDate").value = ymd(new Date());
  $w("writeFiles").value = "";
  $w("writeStatus").textContent = "";
  $w("writeDday").textContent = todayDday();
  renderThumbs();
  setWriteBusy(false, "");
  var m = $w("writeModal");
  m.classList.add("is-open");
  m.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}
function closeWrite(){
  var m = $w("writeModal");
  if (!m || !m.classList.contains("is-open")) return;
  m.classList.remove("is-open");
  m.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}
document.querySelectorAll("[data-wopen]").forEach(function(el){
  el.addEventListener("click", function(e){ e.preventDefault(); openWrite(); });
});
document.querySelectorAll("#writeModal [data-wclose]").forEach(function(el){
  el.addEventListener("click", closeWrite);
});
$w("writeDate").addEventListener("change", paintWriteDday);
$w("writePick").addEventListener("click", function(){ $w("writeFiles").click(); });
$w("writeFiles").addEventListener("change", function(){ handleFiles(this.files); });

function handleFiles(files){
  var arr = Array.prototype.slice.call(files || []);
  if (!arr.length) return;
  var room = 10 - writeImages.length;
  if (room <= 0){ toast("사진은 최대 10장까지 올릴 수 있어요"); return; }
  if (arr.length > room){
    arr = arr.slice(0, room);
    toast("사진은 최대 10장까지예요 · " + room + "장만 담았어요");
  }
  var i = 0, failed = 0;
  setWriteBusy(true, "사진 줄이는 중…");
  (function next(){
    if (i >= arr.length){
      setWriteBusy(false, failed ? failed + "장은 열 수 없어서 빼고 담았어요" : "");
      renderThumbs();
      $w("writeFiles").value = "";   // 같은 사진을 다시 고를 수 있게 비워 둬요
      return;
    }
    var f = arr[i];
    $w("writeStatus").textContent = "사진 줄이는 중… (" + (i + 1) + "/" + arr.length + ")";
    compressImage(f).then(function(im){
      writeImages.push(im); i++; next();
    }, function(){
      failed++; i++; next();
    });
  })();
}

$w("writeForm").addEventListener("submit", function(e){
  e.preventDefault();
  if (writeBusy) return;
  var title = $w("writeTitle").value.trim();
  var body = $w("writeBody").value.trim();
  if (!title){ toast("제목을 적어 주세요"); $w("writeTitle").focus(); return; }
  var date = $w("writeDate").value || ymd(new Date());
  if (!writeImages.length && !body){ toast("사진이나 이야기 하나는 담아 주세요"); return; }
  var ep = {
    id: "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title: title,
    date: date,
    caption: body,
    createdAt: Date.now(),
    source: "user",
    status: "open",
    images: writeImages.map(function(im){ return { src: im.src, alt: title, tag: "사진" }; })
  };
  USER_EPISODES.push(ep);
  closeWrite();
  renderAll();
  toast(writeImages.length ? writeImages.length + "장 사진으로 새 이야기를 올렸어요" : "새 이야기를 올렸어요");
  saveEpisode(ep);
  if (location.hash.indexOf("#post-") === 0) location.hash = "";
});

/* ---------- Firebase 저장 / 동기화 ---------- */
function saveEpisode(ep){
  PENDING.push(ep);
  savePending();
  if (!DB){
    paintSync("err", "인터넷 연결을 기다리는 중 · 이 기기에 담아 뒀어요");
    toast("지금은 이 기기에만 담아 뒀어요 · 연결되면 다시 올려요");
    return;
  }
  var up = {};
  up["episodes/" + ep.id + "/meta"] = {
    title: ep.title, date: ep.date, caption: ep.caption,
    createdAt: ep.createdAt, source: "user"
  };
  ep.images.forEach(function(im, i){
    up["episodes/" + ep.id + "/images/" + i] = { src: im.src, alt: im.alt, tag: im.tag };
  });
  DB.ref(FB_ROOT).update(up).then(function(){
    PENDING = PENDING.filter(function(e){ return e.id !== ep.id; });
    savePending();
    paintSync("on", "두 폰에 함께 저장했어요");
  }).catch(function(err){
    console.warn("[dailystory] 저장 실패", err && err.code);
    paintSync("err", "이 기기에만 담아 뒀어요 · 연결되면 다시 올려요");
    toast("지금은 이 기기에만 담아 뒀어요 · 연결되면 다시 올려요");
  });
}

function normImages(raw){
  if (!raw) return [];
  var list = Array.isArray(raw) ? raw : Object.keys(raw).map(function(k){ return raw[k]; });
  return list.filter(function(im){ return im && im.src; }).map(function(im){
    return { src: im.src, alt: im.alt || "", tag: im.tag || "사진" };
  });
}
function remoteToEpisodes(val){
  var out = [];
  Object.keys(val || {}).forEach(function(id){
    var node = val[id];
    if (!node || typeof node !== "object") return;
    var meta = node.meta || node;
    var ep = {
      id: id,
      title: String(meta.title || "").slice(0, 80),
      date: String(meta.date || ""),
      caption: String(meta.caption || ""),
      createdAt: Number(meta.createdAt) || 0,
      source: "user",
      status: "open",
      images: normImages(node.images)
    };
    if (!ep.date) ep.date = ymd(new Date(ep.createdAt || Date.now()));
    if (ep.title || ep.images.length) out.push(ep);
  });
  return out;
}
function applyRemote(val){
  var list = remoteToEpisodes(val);
  var ids = {};
  list.forEach(function(e){ ids[e.id] = true; });
  var stillPending = [];
  PENDING.forEach(function(p){
    if (ids[p.id]) return;
    stillPending.push(p);
    // 아직 DB에 없는 글은 한 번 더 올려 봐요 (사진이 커서 실패했을 수 있어요)
    var tries = PENDING_TRIES[p.id] = (PENDING_TRIES[p.id] || 0) + 1;
    if (tries <= 3 && DB){
      (function(ep){
        var up = {};
        up["episodes/" + ep.id + "/meta"] = { title: ep.title, date: ep.date, caption: ep.caption, createdAt: ep.createdAt, source: "user" };
        ep.images.forEach(function(im, i){ up["episodes/" + ep.id + "/images/" + i] = { src: im.src, alt: im.alt, tag: im.tag }; });
        DB.ref(FB_ROOT).update(up).catch(function(){});
      })(p);
    }
  });
  PENDING = stillPending;
  savePending();
  USER_EPISODES = list.concat(PENDING);
  renderAll();
  if (currentPost){
    var again = findEpisode(currentPost.id);
    if (again) openPost(again.id); else closePost();
  }
}

function paintSync(state, text){
  var el = document.getElementById("syncState");
  if (!el) return;
  el.dataset.state = state;
  var t = el.querySelector(".sync__text");
  var msg = {
    on: "두 폰 실시간 동기화 중",
    off: "연결을 기다리는 중",
    err: "이 기기에만 저장 중"
  };
  if (t) t.textContent = text || msg[state] || "";
}

function initSync(){
  if (!window.firebase || typeof window.firebase.database !== "function"){
    paintSync("err");
    return;
  }
  try {
    var app = (firebase.apps && firebase.apps.length) ? firebase.app() : firebase.initializeApp(FB_CONFIG);
    DB = firebase.database(app);
  } catch(e){
    console.warn("[dailystory] firebase 시작 실패", e);
    paintSync("err");
    return;
  }
  DB.ref(".info/connected").on("value", function(snap){
    var on = snap.val() === true;
    paintSync(on ? "on" : "off");
  });
  DB.ref(FB_ROOT + "/episodes").on("value", function(snap){
    applyRemote(snap.val());
  }, function(err){
    console.warn("[dailystory] 동기화 읽기 실패", err && err.code);
    paintSync("err");
  });
}

/* ---------- 에피소드 목록 (그리드로 대체됨, 호환용) ---------- */
function renderEpisodeList(){ renderGrid(); }

/* ---------- 탭 / 팔로우 / 공유 / 토스트 ---------- */
function switchTab(name){
  document.querySelectorAll(".tab").forEach(function(t){
    t.classList.toggle("is-active", t.getAttribute("data-tab") === name);
  });
  document.querySelectorAll(".tabpage").forEach(function(p){
    p.classList.toggle("is-active", p.id === "tab-" + name);
  });
}
var toastTimer = null;
function toast(msg){
  var t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("is-show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.classList.remove("is-show"); }, 2600);
}
function shareText(text, okMsg){
  function done(){ toast(okMsg || "복사했어요"); }
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done).catch(function(){ fallbackCopy(text); done(); });
  } else { fallbackCopy(text); done(); }
}
function fallbackCopy(text){
  var ta = document.createElement("textarea");
  ta.value = text; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); } catch(e){}
  document.body.removeChild(ta);
}

document.querySelectorAll(".tab").forEach(function(t){
  t.addEventListener("click", function(){ switchTab(t.getAttribute("data-tab")); });
});
document.getElementById("followBtn").addEventListener("click", function(){
  var b = this;
  var on = b.classList.toggle("is-on");
  b.textContent = on ? "팔로잉 ✓" : "팔로우";
  toast(on ? "토실이네를 팔로우했어요" : "팔로우를 취소했어요");
});
document.getElementById("shareProfileBtn").addEventListener("click", function(){
  shareText(location.href.split("#")[0], "다이어리 링크를 복사했어요");
});

/* ---------- 상단바 높이 → 탭 붙는 자리 / 플로팅 버튼 ---------- */
function syncTopbarHeight(){
  var bar = document.querySelector(".topbar");
  if (!bar) return;
  document.documentElement.style.setProperty("--topbar-h", bar.offsetHeight + "px");
}
syncTopbarHeight();
window.addEventListener("resize", syncTopbarHeight);
window.addEventListener("load", syncTopbarHeight);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(syncTopbarHeight).catch(function(){});
}

/* 위로 가기 버튼: 조금 내리면 나타나고, 누르면 맨 위로 부드럽게 */
(function(){
  var fabTop = document.getElementById("fabTop");
  if (!fabTop) return;
  function onScroll(){
    fabTop.classList.toggle("is-on", (window.scrollY || document.documentElement.scrollTop || 0) > 240);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  fabTop.addEventListener("click", function(e){
    e.preventDefault();
    try { window.scrollTo({ top: 0, behavior: "smooth" }); }
    catch(err){ window.scrollTo(0, 0); }
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
  });
})();

/* ---------- 시작 ---------- */
document.getElementById("topDday").textContent = todayDday();
document.getElementById("statDday").textContent = todayDday();
renderAll();
initSync();
})();
