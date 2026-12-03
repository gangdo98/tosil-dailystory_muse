/* 토실 다이어리 — 피드형 만화 사이트
   디자인: 기존 가족 사이트와 동일 (크림 #FBF6EC / 민트 #2F7F68 / Pretendard + Gowun Batang)
   데이터: 에피소드는 아래 EPISODES 배열에 추가하면 피드·목록에 자동 반영됨.
   좋아요 기능은 2026-12-04에 빼고, 그 자리에 '이미지 저장' 버튼을 넣었어요.
*/
(function(){
"use strict";

var BIRTH = new Date(2027, 3, 12); // 출산 예정일 2027-04-12
var AVATAR = "https://gangdo98.github.io/assets/tosili/poses-muse/001.png";

/* ---------- 에피소드 데이터 ---------- */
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
  },
];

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
  var p = iso.split("-");
  return p[0] + "." + p[1] + "." + p[2];
}

/* ---------- 이미지 저장 (fetch → blob → a[download]) ---------- */
var DL_ICON = '<svg class="action__icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10"/><path d="M8 10.5l4 4 4-4"/><path d="M5 18.5h14"/></svg>';

function fileExt(src){
  var m = /\.(png|jpe?g|webp|gif|svg)$/i.exec(String(src).split("?")[0]);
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

/* ---------- 피드 렌더링 ---------- */
function esc(s){
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function renderFeed(){
  var feed = document.getElementById("feed");
  var html = EPISODES.filter(function(ep){ return ep.status === "open"; }).map(function(ep){
    var d = new Date(ep.date + "T00:00:00+09:00");
    var imgs = ep.images.map(function(im){
      return '<img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '" loading="lazy">';
    }).join("");
    var hint = ep.images.length > 1 ? '<div class="carousel__hint">◀ ▶ 넘겨서 보기 · ' + ep.images.map(function(im){ return esc(im.tag); }).join(" · ") + '</div>' : "";
    return '' +
    '<article class="post" id="post-' + esc(ep.id) + '">' +
      '<div class="post__head">' +
        '<img class="post__avatar" src="' + AVATAR + '" alt="토실이">' +
        '<div><div class="post__name">토실이네</div>' +
        '<div class="post__meta">@tosil_dailystory · ' + fmtDate(ep.date) + '</div></div>' +
        '<span class="post__dday">' + ddayLabel(d) + '</span>' +
      '</div>' +
      '<h2 class="post__title">' + esc(ep.no) + ' ' + esc(ep.title) + '</h2>' +
      '<p class="post__caption">' + esc(ep.caption) + '</p>' +
      '<div class="carousel">' + imgs + '</div>' + hint +
      '<div class="post__actions">' +
        '<button class="action action--save" type="button" data-save="' + esc(ep.id) + '">' + DL_ICON + '<span class="action__label">이미지 저장</span></button>' +
        '<button class="action" type="button" data-share="' + esc(ep.id) + '">공유하기</button>' +
      '</div>' +
    '</article>';
  }).join("");
  feed.innerHTML = html || '<p class="feed__end">아직 올라온 에피소드가 없어요.</p>';
  feed.querySelectorAll(".post").forEach(function(post){
    post.querySelector(".carousel").addEventListener("click", function(){
      openPost(post.id.replace("post-", ""));
    });
  });
  feed.querySelectorAll("[data-save]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var id = btn.getAttribute("data-save");
      var ep = EPISODES.find(function(e){ return e.id === id; });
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
  grid.innerHTML = EPISODES.filter(function(ep){ return ep.status === "open"; }).map(function(ep){
    return '' +
    '<button class="grid__item" data-grid-ep="' + esc(ep.id) + '">' +
      '<img src="' + esc(ep.images[0].src) + '" alt="' + esc(ep.no + " " + ep.title) + '" loading="lazy">' +
      '<span>' + esc(ep.no + " " + ep.title) + '</span>' +
    '</button>';
  }).join("") || '<p class="feed__end">아직 올라온 에피소드가 없어요.</p>';
  grid.querySelectorAll("[data-grid-ep]").forEach(function(btn){
    btn.addEventListener("click", function(){ openPost(btn.getAttribute("data-grid-ep")); });
  });
}
function openPost(id){
  var ep = EPISODES.find(function(e){ return e.id === id; });
  if (!ep || ep.status !== "open") return;
  currentPost = ep;
  var d = new Date(ep.date + "T00:00:00+09:00");
  document.getElementById("modalCarousel").innerHTML = ep.images.map(function(im){
    return '<img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '" loading="lazy">';
  }).join("");
  document.getElementById("modalTitle").textContent = ep.no + " " + ep.title;
  document.getElementById("modalCaption").textContent = ep.caption;
  document.getElementById("modalMeta").textContent = fmtDate(ep.date) + " · " + ddayLabel(d) + " · " + ep.images.map(function(im){ return im.tag; }).join(" · ");
  var carousel = document.getElementById("modalCarousel");
  carousel.scrollLeft = 0;
  var allBtn = document.getElementById("modalSaveAll");
  allBtn.hidden = ep.images.length < 2;
  document.getElementById("modalSaveAllLabel").textContent = "전체 저장 (" + ep.images.length + "장)";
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
  if (e.key === "Escape") closePost();
});
document.getElementById("modalSave").addEventListener("click", function(){
  if (!currentPost) return;
  saveImages(currentPost, [slideIndex(document.getElementById("modalCarousel"))], this);
});
document.getElementById("modalSaveAll").addEventListener("click", function(){
  if (!currentPost) return;
  saveImages(currentPost, null, this);
});

/* ---------- SNS 공유 ---------- */
function postText(ep){
  return "토실토실 아기토실이 " + ep.no + " " + ep.title + "\n" + ep.caption + "\n#토실이 #토실토실아기토실이 #배속토실이일기";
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
  var files = [];
  var jobs = ep.images.slice(0, 10).map(function(im){
    return fetch(im.src).then(function(r){ return r.blob(); }).then(function(b){
      files.push(new File([b], im.src.split("/").pop(), { type: b.type || "image/png" }));
    }).catch(function(){});
  });
  Promise.all(jobs).then(function(){
    if (files.length && navigator.canShare && navigator.canShare({ files: files })){
      navigator.share({ files: files, text: postText(ep) }).catch(function(){});
    } else {
      downloadImage(ep.images[0].src, "tosil-" + ep.id + ".png");
      toast("사진을 저장했어요. 인스타 앱에서 올려줘");
    }
  });
});
/* 틱톡: 사진 저장 + 문구 복사 (틱톡은 웹에서 바로 올리는 기능이 없어요) */
document.getElementById("shareTT").addEventListener("click", function(){
  if (!currentPost) return;
  var ep = currentPost;
  downloadImage(ep.images[0].src, "tosil-" + ep.id + ".png");
  shareText(postText(ep), "사진 저장 + 문구 복사했어요. 틱톡 앱에서 올려줘");
});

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
  toastTimer = setTimeout(function(){ t.classList.remove("is-show"); }, 2200);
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
document.getElementById("statEpisodes").textContent = EPISODES.filter(function(e){ return e.status === "open"; }).length;
renderFeed();
renderEpisodeList();
})();
