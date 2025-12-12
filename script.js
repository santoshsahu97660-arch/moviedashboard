/* ================================================
   MOVIE EXPLORER PRO — FULL JAVASCRIPT FILE
   ================================================ */

const API_KEY = "f836ce39"; // ← अपनी OMDB API key यहाँ डालें।

// UI Elements
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const movieContainer = document.getElementById("movieContainer");
const filterYear = document.getElementById("filterYear");
const sortBy = document.getElementById("sortBy");
const statusBar = document.getElementById("statusBar");
const paginationTop = document.getElementById("paginationTop");
const paginationBottom = document.getElementById("paginationBottom");
const infiniteLoader = document.getElementById("infiniteLoader");
const themeToggle = document.getElementById("themeToggle");
const trendingList = document.getElementById("trendingList");
const modal = document.getElementById("modal");
const modalClose = document.getElementById("modalClose");
const modalBody = document.getElementById("modalBody");
const toast = document.getElementById("toast");
const bookmarkList = document.getElementById("bookmarkList");
const bookmarksToggle = document.getElementById("bookmarksToggle");
const clearBookmarks = document.getElementById("clearBookmarks");

// App State
let currentQuery = "";
let currentPage = 1;
let totalResults = 0;
let perPage = 10;
let loading = false;
let bookmarks = loadBookmarks();
let TRENDING = ["Avengers", "Oppenheimer", "John Wick", "Barbie", "Spider-Man"];

// Init
window.addEventListener("load", init);
searchBtn.addEventListener("click", onSearch);
searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") onSearch();
});
modalClose.addEventListener("click", closeModal);
themeToggle.addEventListener("click", toggleTheme);
clearBookmarks.addEventListener("click", clearAllBookmarks);
bookmarksToggle.addEventListener("click", () => {
    document.querySelector(".sidebar").classList.toggle("open");
});
window.addEventListener("scroll", infiniteScrollHandler);

/* ============================================
   INITIALIZE APP
============================================ */
function init() {
    renderTrending();
    renderBookmarks();

    if (localStorage.getItem("dark") === "true") {
        document.body.classList.add("dark");
    }
}

/* ============================================
   SEARCH FUNCTION
============================================ */
async function onSearch() {
    const q = searchInput.value.trim();
    if (!q) return showToast("Please type a movie name!");

    currentQuery = q;
    currentPage = 1;
    movieContainer.innerHTML = "";

    showSkeletons();

    await loadPage(1, true);
    renderPagination();
}

/* ============================================
   API CALLS
============================================ */
async function apiSearch(query, page = 1) {
    const url = `https://www.omdbapi.com/?apikey=${API_KEY}&s=${query}&page=${page}`;
    const res = await fetch(url);
    const data = await res.json();
    return data;
}

async function apiDetails(id) {
    const url = `https://www.omdbapi.com/?apikey=${API_KEY}&i=${id}&plot=full`;
    const res = await fetch(url);
    const data = await res.json();
    return data;
}

/* ============================================
   LOAD MOVIES PAGE
============================================ */
async function loadPage(page = 1, replace = false) {
    if (loading) return;
    loading = true;

    statusBar.textContent = "Loading...";

    const data = await apiSearch(currentQuery, page);

    if (data.Response === "False") {
        statusBar.textContent = data.Error;
        loading = false;
        return;
    }

    totalResults = parseInt(data.totalResults);

    // Filter by year
    let results = data.Search;
    if (filterYear.value) {
        results = results.filter(x => x.Year === filterYear.value);
    }

    // Sort
    if (sortBy.value === "year") {
        results.sort((a, b) => parseInt(b.Year) - parseInt(a.Year));
    }

    if (sortBy.value === "rating") {
        const details = await Promise.all(
            results.map(m => apiDetails(m.imdbID))
        );
        results = details.sort((a, b) => b.imdbRating - a.imdbRating);
    }

    renderMovies(results, replace);

    statusBar.textContent =
        `Showing ${((page - 1) * 10) + 1} - ${Math.min(page * 10, totalResults)} of ${totalResults}`;

    loading = false;
}

/* ============================================
   RENDER MOVIES
============================================ */
function renderMovies(list, replace = false) {
    if (replace) movieContainer.innerHTML = "";

    list.forEach(movie => {
        const card = document.createElement("div");
        card.className = "movie-card";

        card.innerHTML = `
      <img class="poster" src="${movie.Poster !== 'N/A' ? movie.Poster : placeholder(movie.Title)}">
      <div class="meta">
        <h3>${movie.Title}</h3>
        <div class="row"><div>${movie.Year}</div></div>
        <div class="actions">
          <button class="btn btn-primary detail-btn" data-id="${movie.imdbID}">Details</button>
          <button class="btn btn-ghost bookmark-btn" data-id="${movie.imdbID}">
            ${isBookmarked(movie.imdbID) ? "Remove" : "Bookmark"}
          </button>
        </div>
      </div>
    `;

        // Details event
        card.querySelector(".detail-btn").addEventListener("click", () =>
            openDetails(movie.imdbID)
        );

        // Bookmark event
        card.querySelector(".bookmark-btn").addEventListener("click", (e) =>
            toggleBookmark(movie, e)
        );

        movieContainer.appendChild(card);
    });
}

/* ============================================
   PAGINATION
============================================ */
function renderPagination() {
    const totalPages = Math.ceil(totalResults / 10);
    paginationTop.innerHTML = "";
    paginationBottom.innerHTML = "";

    for (let p = 1; p <= totalPages; p++) {
        const btn = document.createElement("button");
        btn.textContent = p;
        if (p === currentPage) btn.style.fontWeight = "bold";

        btn.addEventListener("click", async() => {
            currentPage = p;
            showSkeletons();
            await loadPage(p, true);
            renderPagination();
            window.scrollTo({ top: 0, behavior: "smooth" });
        });

        paginationTop.appendChild(btn);
        paginationBottom.appendChild(btn.cloneNode(true));
    }
}

/* ============================================
   INFINITE SCROLL
============================================ */
async function infiniteScrollHandler() {
    if (loading) return;

    if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 200) {
        if (currentPage * 10 < totalResults) {
            currentPage++;
            await loadPage(currentPage, false);
        }
    }
}

/* ============================================
   MOVIE DETAILS MODAL
============================================ */
async function openDetails(id) {
    modal.classList.remove("hidden");
    modalBody.innerHTML = "<div class='loader'>Loading...</div>";

    const data = await apiDetails(id);

    modalBody.innerHTML = `
    <div class="modal-body">
      <img src="${data.Poster !== 'N/A' ? data.Poster : placeholder(data.Title)}">
      <div class="modal-info">
        <h2>${data.Title} (${data.Year})</h2>
        <p><b>IMDb:</b> ${data.imdbRating}</p>
        <p><b>Genre:</b> ${data.Genre}</p>
        <p><b>Director:</b> ${data.Director}</p>
        <p><b>Actors:</b> ${data.Actors}</p>
        <p>${data.Plot}</p>

        <button id="modalBookmark" class="btn btn-primary">
          ${isBookmarked(id) ? "Remove Bookmark" : "Add Bookmark"}
        </button>
      </div>
    </div>
  `;

    document.getElementById("modalBookmark").onclick = () => {
        toggleBookmark(data);
        openDetails(id);
    };
}

function closeModal() {
    modal.classList.add("hidden");
}

/* ============================================
   BOOKMARK SYSTEM
============================================ */
function loadBookmarks() {
    return JSON.parse(localStorage.getItem("bookmarks") || "[]");
}

function saveBookmarks() {
    localStorage.setItem("bookmarks", JSON.stringify(bookmarks));
}

function isBookmarked(id) {
    return bookmarks.some(b => b.imdbID === id);
}

function toggleBookmark(movie, eventBtn = null) {
    if (isBookmarked(movie.imdbID)) {
        bookmarks = bookmarks.filter(x => x.imdbID !== movie.imdbID);
        showToast("Removed from bookmarks");
    } else {
        bookmarks.push({
            imdbID: movie.imdbID,
            Title: movie.Title,
            Year: movie.Year,
            Poster: movie.Poster,
        });
        showToast("Added to bookmarks");
    }

    saveBookmarks();
    renderBookmarks();

    if (eventBtn)
        eventBtn.target.textContent = isBookmarked(movie.imdbID) ?
        "Remove" :
        "Bookmark";
}

function renderBookmarks() {
    bookmarkList.innerHTML = "";

    if (bookmarks.length === 0) {
        bookmarkList.innerHTML = "<p style='color:var(--muted)'>No bookmarks yet</p>";
        return;
    }

    bookmarks.forEach(b => {
        const item = document.createElement("div");
        item.className = "bm-item";

        item.innerHTML = `
      <img src="${b.Poster !== 'N/A' ? b.Poster : placeholder(b.Title)}">
      <div class="bm-title">${b.Title} (${b.Year})</div>
      <button class="btn btn-primary">Open</button>
      <button class="btn btn-ghost">Remove</button>
    `;

        item.children[2].onclick = () => openDetails(b.imdbID);
        item.children[3].onclick = () => {
            toggleBookmark(b);
        };

        bookmarkList.appendChild(item);
    });
}

function clearAllBookmarks() {
    bookmarks = [];
    saveBookmarks();
    renderBookmarks();
    showToast("All bookmarks cleared");
}

/* ============================================
   TRENDING
============================================ */
function renderTrending() {
    trendingList.innerHTML = "";

    TRENDING.forEach(item => {
        const btn = document.createElement("button");
        btn.textContent = item;
        btn.onclick = () => {
            searchInput.value = item;
            onSearch();
        };
        trendingList.appendChild(btn);
    });
}

/* ============================================
   SKELETON LOADER
============================================ */
function showSkeletons(count = 8) {
    movieContainer.innerHTML = "";
    for (let i = 0; i < count; i++) {
        const sk = document.createElement("div");
        sk.className = "skeleton-card";
        sk.innerHTML = `<div class="skeleton-shimmer"></div>`;
        movieContainer.appendChild(sk);
    }
}

/* ============================================
   UTILITY FUNCTIONS
============================================ */
function placeholder(title) {
    return `https://via.placeholder.com/400x600?text=${title}`;
}

function toggleTheme() {
    document.body.classList.toggle("dark");
    localStorage.setItem(
        "dark",
        document.body.classList.contains("dark")
    );
}

function showToast(msg) {
    toast.textContent = msg;
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 2000);
}