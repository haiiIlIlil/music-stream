const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const searchResults = document.getElementById("searchResults");
const searchDescription = document.getElementById("searchDescription");

const params = new URLSearchParams(window.location.search);
const initialKeyword = params.get("q") || "";

searchInput.value = initialKeyword;

searchForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const keyword = searchInput.value.trim();

    if (!keyword) return;

    window.location.href =
        `search.html?q=${encodeURIComponent(keyword)}`;
});

async function searchSongs(keyword) {
    searchResults.innerHTML =
        `<p class="search-loading">Đang tìm kiếm...</p>`;

    searchDescription.textContent =
        `Kết quả tìm kiếm cho "${keyword}"`;

    try {
        const url =
            `https://itunes.apple.com/search?term=${encodeURIComponent(keyword)}&entity=song&limit=50`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Không thể kết nối API");
        }

        const data = await response.json();

        renderSongs(data.results || []);

    } catch (error) {
        console.error(error);

        searchResults.innerHTML =
            `<p class="search-empty">Đã xảy ra lỗi khi tìm kiếm. Vui lòng thử lại.</p>`;
    }
}

function renderSongs(songs) {
    searchResults.innerHTML = "";

    if (songs.length === 0) {
        searchResults.innerHTML = `
            <div class="search-empty">
                <i class="fas fa-music"></i>
                <h2>Không tìm thấy bài hát</h2>
                <p>Thử tìm kiếm bằng tên bài hát hoặc nghệ sĩ khác.</p>
            </div>
        `;

        searchDescription.textContent = "Không có kết quả phù hợp.";
        return;
    }

    searchDescription.textContent =
        `Tìm thấy ${songs.length} bài hát`;

    songs.forEach((song) => {
        const card = document.createElement("div");
        card.className = "search-song-card";

        const image = document.createElement("img");
        image.src = song.artworkUrl100
            ? song.artworkUrl100.replace("100x100bb", "600x600bb")
            : "https://placehold.co/300x300?text=Music";

        image.alt = song.trackName || "Album cover";

        image.onerror = () => {
            image.onerror = null;
            image.src = "https://placehold.co/300x300?text=Music";
        };

        const info = document.createElement("div");
        info.className = "search-song-info";

        const title = document.createElement("h3");
        title.textContent = song.trackName || "Unknown song";

        const artist = document.createElement("p");
        artist.textContent = song.artistName || "Unknown artist";

        const album = document.createElement("span");
        album.textContent = song.collectionName || "Unknown album";

        const actions = document.createElement("div");
        actions.className = "search-song-actions";

        const detailLink = document.createElement("a");
        detailLink.href = `song.html?id=${encodeURIComponent(song.trackId)}`;
        detailLink.textContent = "View details";

        actions.appendChild(detailLink);

        info.append(title, artist, album, actions);
        card.append(image, info);

        searchResults.appendChild(card);
    });
}

if (initialKeyword.trim()) {
    searchSongs(initialKeyword.trim());
} else {
    searchDescription.textContent = "Nhập từ khóa để tìm kiếm.";

    searchResults.innerHTML = `
        <p class="search-empty">
            Hãy nhập tên bài hát hoặc nghệ sĩ.
        </p>
    `;
}
