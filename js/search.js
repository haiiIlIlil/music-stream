
class SearchManager {
    constructor() {
        this.searchInput = document.getElementById("searchInput");
        this.resultsContainer = null;
        this.searchTimeout = null;
        this.songs = [];

        if (this.searchInput) {
            this.createResultsContainer();
            this.init();
        }
    }

    createResultsContainer() {
        this.resultsContainer = document.getElementById("searchResults");

        if (!this.resultsContainer) {
            this.resultsContainer = document.createElement("div");
            this.resultsContainer.id = "searchResults";
            this.resultsContainer.className = "search-results";
            this.searchInput.parentElement.appendChild(this.resultsContainer);
        }

        this.resultsContainer.style.display = "none";
    }

    init() {
        this.searchInput.addEventListener("input", () => {
            clearTimeout(this.searchTimeout);

            const keyword = this.searchInput.value.trim();

            if (keyword.length < 2) {
                this.hideResults();
                return;
            }

            this.searchTimeout = setTimeout(() => {
                this.performSearch(keyword);
            }, 350);
        });

        this.searchInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();

                const keyword = this.searchInput.value.trim();

                if (keyword.length >= 2) {
                    this.hideResults();
                    this.openSearchPage(keyword);
                }
            }

            if (e.key === "Escape") {
                this.hideResults();
            }
        });

        document.addEventListener("click", (e) => {
            if (
                !this.searchInput.parentElement.contains(e.target) &&
                !this.resultsContainer.contains(e.target)
            ) {
                this.hideResults();
            }
        });
    }

    async performSearch(keyword) {
        try {
            const songs = await api.searchSongs(keyword, 5);

            if (this.searchInput.value.trim() !== keyword) return;

            this.songs = songs || [];
            this.displaySuggestions(this.songs);
        } catch (error) {
            console.error("Lỗi tìm kiếm:", error);
            this.hideResults();
        }
    }

    displaySuggestions(songs) {
        if (!songs.length) {
            this.resultsContainer.innerHTML =
                '<div class="search-empty">Không tìm thấy bài hát</div>';
            this.resultsContainer.style.display = "block";
            return;
        }

        this.resultsContainer.innerHTML = songs.map((song, index) => `
            <div class="search-result-item" data-index="${index}">
                <img src="${this.escapeHTML(song.image)}" alt="">
                <div class="result-info">
                    <div class="result-title">
                        ${this.escapeHTML(song.title)}
                    </div>
                    <div class="result-artist">
                        ${this.escapeHTML(song.artist)}
                    </div>
                </div>
            </div>
        `).join("");

        this.resultsContainer.querySelectorAll(".search-result-item")
            .forEach(item => {
                item.addEventListener("click", () => {
                    const song = this.songs[Number(item.dataset.index)];

                    if (typeof player !== "undefined") {
                        const index = this.songs.findIndex(
                            s => s.id === song.id
                        );

                        player.loadPlaylist(this.songs, index);
                        player.togglePlay();
                    }

                    this.hideResults();
                });
            });

        this.resultsContainer.style.display = "block";
    }

    openSearchPage(keyword) {
        window.location.href =
            `search.html?q=${encodeURIComponent(keyword)}`;
    }

    escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    hideResults() {
        if (this.resultsContainer) {
            this.resultsContainer.style.display = "none";
        }
    }
}

const searchManager = new SearchManager();
