class MusicApp {
    constructor() {
        this.songs = [];
        this.likedSongs = [];

        this.recommendedSongs = [];
        this.recommendedShown = 0;
        this.loadMoreStep = 10;

        this.init();
    }

    async init() {
        await this.loadFeaturedSongs();
        await this.loadRecommendedSongs();
        this.setupEventListeners();
        this.loadLikedSongs();
    }

    async loadFeaturedSongs() {
        try {
            const songs = await api.getTopSongs(10);
            this.songs = songs;

            const featured = this.shuffleArray([...songs]).slice(0, 5);
            this.displaySongs(featured, 'featuredSongs');
        } catch (error) {
            console.error('Error loading featured songs:', error);
        }
    }

    async loadRecommendedSongs() {
        try {
            this.recommendedSongs = await api.searchSongs('popular', 50);

            this.recommendedShown = Math.min(
                this.loadMoreStep,
                this.recommendedSongs.length
            );

            this.displaySongs(
                this.recommendedSongs.slice(0, this.recommendedShown),
                'recommendedSongs'
            );

            this.updateLoadMoreButton();

        } catch (error) {
            console.error('Error loading recommended songs:', error);
        }
    }

    displaySongs(songs, containerId, append = false) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const html = songs.map(song => this.createSongCard(song)).join('');

        if (append) {
            container.insertAdjacentHTML('beforeend', html);
        } else {
            container.innerHTML = html;
        }

        const cards = append
            ? Array.from(container.children).slice(-songs.length)
            : Array.from(container.querySelectorAll('.song-card'));

        cards.forEach(card => {
            card.addEventListener('click', (e) => {
                if (!e.target.closest('.like-btn')) {
                    const songId = card.dataset.songId;
                    window.location.href = `song.html?id=${songId}`;
                }
            });

            const btn = card.querySelector('.like-btn');

            if (btn) {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();

                    const songId = btn.dataset.songId;
                    this.toggleLike(songId, btn);
                });
            }
        });
    }


    createSongCard(song) {
        const isLiked = auth.isLiked(song.id);

        return `
        <div class="song-card" data-song-id="${song.id}">
            <img src="${song.image}" alt="${song.title}">
            <h3>${song.title}</h3>
            <p>${song.artist}</p>

            <div class="song-card-footer">
                <span class="song-duration">
                    ${this.formatDuration(song.duration)}
                </span>

                <button
                    class="like-btn ${isLiked ? 'liked' : ''}"
                    data-song-id="${song.id}"
                    aria-label="${isLiked ? 'Bỏ thích' : 'Thích bài hát'}"
                    aria-pressed="${isLiked}"
                    type="button"
                >
                    <i class="fa-heart ${isLiked ? 'fas' : 'far'}"></i>
                </button>
            </div>
        </div>
    `;
    }


    formatDuration(ms) {
        if (!ms) return '0:00';
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }

    shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }



    toggleLike(songId, button) {
        const isLiked = auth.toggleLike(songId);

        if (button) {
            button.classList.toggle('liked', isLiked);

            button.innerHTML = `
            <i class="${isLiked ? 'fas' : 'far'} fa-heart"></i>
        `;

            button.setAttribute('aria-pressed', isLiked);
            button.setAttribute(
                'aria-label',
                isLiked ? 'Bỏ thích' : 'Thích bài hát'
            );

            button.classList.remove('heart-pop');

            void button.offsetWidth;

            if (isLiked) {
                button.classList.add('heart-pop');
            }
        }

        if (player.getCurrentSong()?.id == songId) {
            player.updateLikeButton();
        }

        this.loadLikedSongs().then(() => {
            const likedSection = document.querySelector('.liked-section');

            if (likedSection) {
                if (this.likedSongs.length > 0) {
                    this.displaySongs(
                        this.likedSongs,
                        'likedSongsContainer'
                    );
                } else {
                    document.getElementById('likedSongsContainer').innerHTML =
                        '<p class="no-liked-songs">Bạn chưa có bài hát yêu thích nào.</p>';
                }
            }
        });
    }



    async loadLikedSongs() {
        if (!auth.isAuthenticated()) {
            this.likedSongs = [];
            return;
        }

        const ids = auth.getLikedSongIds().map(String);
        const songMap = new Map();

        [
            ...this.songs,
            ...(player.playlist || [])
        ].forEach(song => {
            if (song) {
                songMap.set(String(song.id), song);
            }
        });

        const missingIds = ids.filter(id => !songMap.has(id));

        await Promise.all(missingIds.map(async id => {
            try {
                const song = await api.getSongById(id);

                if (song) {
                    songMap.set(String(song.id), song);
                }
            } catch (error) {
                console.error("Không thể tải bài hát:", error);
            }
        }));

        this.likedSongs = ids
            .map(id => songMap.get(id))
            .filter(Boolean);
    }

    async showLikedSongs() {
        await this.loadLikedSongs();

        const mainContent = document.querySelector('.main-content');
        if (!mainContent) return;

        let likedSection = document.querySelector('.liked-section');

        if (!likedSection) {
            likedSection = document.createElement('section');
            likedSection.className = 'liked-section';
            likedSection.innerHTML = `
                <h2>Bài hát yêu thích</h2>
                <div class="songs-grid" id="likedSongsContainer"></div>
            `;

            mainContent.insertBefore(likedSection, mainContent.firstChild);
        }

        if (this.likedSongs.length === 0) {
            document.getElementById('likedSongsContainer').innerHTML =
                '<p class="no-liked-songs">Bạn chưa có bài hát yêu thích nào.</p>';
            return;
        }

        this.displaySongs(this.likedSongs, 'likedSongsContainer');
    }


    setupEventListeners() {
        const likeBtn = document.getElementById('likeBtn');

        if (likeBtn) {
            likeBtn.addEventListener('click', () => {
                const currentSong = player.getCurrentSong();

                if (!currentSong) {
                    console.warn('Chưa có bài hát đang phát.');
                    return;
                }

                if (!auth.isAuthenticated()) {
                    alert('Hãy đăng nhập để yêu thích bài hát!');
                    return;
                }

                this.toggleLike(currentSong.id, likeBtn);
            });
        }

        const likedLink = document.getElementById('likedLink');

        if (likedLink) {
            likedLink.addEventListener('click', (e) => {
                e.preventDefault();
                this.showLikedSongs();
            });
        }

        const loadMoreBtn = document.getElementById('loadMoreBtn');

        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                this.loadMoreSongs();
            });
        }
    }


    loadMoreSongs() {
        const nextSongs = this.recommendedSongs.slice(
            this.recommendedShown,
            this.recommendedShown + this.loadMoreStep
        );

        if (nextSongs.length === 0) return;

        this.displaySongs(
            nextSongs,
            'recommendedSongs',
            true
        );

        this.recommendedShown += nextSongs.length;

        this.updateLoadMoreButton();
    }

    updateLoadMoreButton() {
        const btn = document.getElementById('loadMoreBtn');
        const status = document.getElementById('loadMoreStatus');

        if (!btn) return;

        const hasMore = this.recommendedShown < this.recommendedSongs.length;

        btn.style.display = hasMore ? 'inline-flex' : 'none';

        if (status) {
            status.textContent = hasMore
                ? `Đã hiển thị ${this.recommendedShown}/${this.recommendedSongs.length} bài hát`
                : `Đã hiển thị tất cả ${this.recommendedSongs.length} bài hát`;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new MusicApp();
});

if (window.location.pathname.includes('song.html')) {
    document.addEventListener('DOMContentLoaded', async () => {
        const urlParams = new URLSearchParams(window.location.search);
        const songId = urlParams.get('id');

        if (songId) {
            await loadSongDetail(songId);
        }
    });
}

async function loadSongDetail(songId) {
    try {
        let song = null;

        if (String(songId).startsWith("community_")) {

            if (window.communityMusic) {
                song = await window.communityMusic.getCommunitySong(songId);
            }

        } else {
            song = await api.getSongById(songId);

        }
        if (!song) {
            song = {
                id: songId,
                title: 'Sample Song',
                artist: 'Sample Artist',
                image: 'https://via.placeholder.com/200x200',
                genre: 'Pop',
                releaseDate: '2024-01-01',
                previewUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'
            };
        }

        document.getElementById('detailSongImage').src = song.image;
        document.getElementById('detailSongTitle').textContent = song.title;
        document.getElementById('detailSongArtist').textContent = song.artist;
        document.getElementById('detailSongGenre').textContent = `Thể loại: ${song.genre}`;
        document.getElementById('detailSongReleaseDate').textContent = `Phát hành: ${new Date(song.releaseDate).getFullYear() || '2024'}`;

        document.getElementById('playNowBtn').addEventListener('click', () => {
            player.loadPlaylist([song], 0);
            player.togglePlay();
        });

        await loadRelatedSongs(song.artistId, song.genre);


    } catch (error) {
        console.error('Error loading song detail:', error);
    }
}

async function loadRelatedSongs(artistId, genre) {
    try {
        const relatedSongs = await api.getRelatedSongs(artistId, genre, 10);
        displayRelatedSongs(relatedSongs);
    } catch (error) {
        console.error('Error loading related songs:', error);
    }
}

function displayRelatedSongs(songs) {
    const container = document.getElementById('relatedSongsList');
    if (!container) return;

    container.innerHTML = songs.map(song => `
        <div class="related-song-item" data-song-id="${song.id}">
            <img src="${song.image}" alt="${song.title}">
            <div class="related-song-info">
                <h4>${song.title}</h4>
                <p>${song.artist}</p>
            </div>
        </div>
    `).join('');

    container.querySelectorAll('.related-song-item').forEach(item => {
        item.addEventListener('click', () => {
            const songId = item.dataset.songId;
            window.location.href = `song.html?id=${songId}`;
        });
    });
}

// SIDEBAR ALBUMS

function updateSidebarAlbums() {
    const featured = document.getElementById("featuredSongs");
    const sidebar = document.getElementById("sidebarAlbums");
    const count = document.getElementById("albumCount");

    if (!featured || !sidebar) return;

    const songs = featured.querySelectorAll(".song-card");

    sidebar.innerHTML = "";

    if (count) {
        count.textContent = songs.length;
    }

    if (songs.length === 0) {
        sidebar.innerHTML =
            '<p class="sidebar-empty">Chưa có album nào</p>';
        return;
    }

    songs.forEach(song => {
        const img = song.querySelector("img");
        const title = song.querySelector("h3");
        const artist = song.querySelector("p");

        if (!img || !title) return;

        const item = document.createElement("div");
        item.className = "sidebar-album";

        item.innerHTML = `
            <img src="${img.src}" alt="">
            <div class="sidebar-album-info">
                <h4>${title.textContent}</h4>
                <p>${artist ? artist.textContent : ""}</p>
            </div>
        `;

        item.addEventListener("click", () => {
            song.click();
        });

        sidebar.appendChild(item);
    });
}

// Theo dõi khi danh sách Featured thay đổi
const featuredElement = document.getElementById("featuredSongs");

if (featuredElement) {
    const observer = new MutationObserver(() => {
        updateSidebarAlbums();
    });

    observer.observe(featuredElement, {
        childList: true,
        subtree: true
    });

    updateSidebarAlbums();
}

const dropdown = document.querySelector(".dropdown");
const dropdownContent = document.querySelector(".dropdown-content");

let closeTimer;

dropdown.addEventListener("mouseenter", () => {
    clearTimeout(closeTimer);
    dropdownContent.classList.add("show");
});

dropdown.addEventListener("mouseleave", () => {
    closeTimer = setTimeout(() => {
        dropdownContent.classList.remove("show");
    }, 3000);
});