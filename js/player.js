class MusicPlayer {
    constructor() {
        this.audio = document.getElementById('audioPlayer');
        this.playlist = [];
        this.currentIndex = 0;
        this.currentSong = null;
        this.isPlaying = false;
        this.isShuffle = false;
        this.isRepeat = false;
        this.volume = 1;

        this.init();
    }

    init() {
        this.loadFromStorage();
        this.setupEventListeners();
        this.updateUI();
    }

    setupEventListeners() {
        const playBtn = document.getElementById('playPauseBtn');
        if (playBtn) {
            playBtn.addEventListener('click', () => this.togglePlay());
        }

        const nextBtn = document.getElementById('nextBtn');
        if (nextBtn) {
            nextBtn.addEventListener('click', () => this.next());
        }

        const prevBtn = document.getElementById('prevBtn');
        if (prevBtn) {
            prevBtn.addEventListener('click', () => this.previous());
        }

        // Không đăng ký like ở đây.
        // main.js sẽ quản lý sự kiện like duy nhất.

        const shuffleBtn = document.getElementById('shuffleBtn');
        if (shuffleBtn) {
            shuffleBtn.addEventListener('click', () => this.toggleShuffle());
        }

        const repeatBtn = document.getElementById('repeatBtn');
        if (repeatBtn) {
            repeatBtn.addEventListener('click', () => this.toggleRepeat());
        }

        const volumeSlider = document.getElementById('volumeSlider');
        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                this.setVolume(parseFloat(e.target.value));
            });
        }

        const volumeBtn = document.getElementById('volumeBtn');
        if (volumeBtn) {
            volumeBtn.addEventListener('click', () => this.toggleMute());
        }

        const progressBar = document.getElementById('progressBar');
        if (progressBar) {
            progressBar.addEventListener('click', (e) => {
                const rect = progressBar.getBoundingClientRect();
                const percent = (e.clientX - rect.left) / rect.width;
                this.seek(percent);
            });
        }

        this.audio.addEventListener('timeupdate', () => this.updateProgress());
        this.audio.addEventListener('ended', () => this.onSongEnded());
        this.audio.addEventListener('loadedmetadata', () => this.updateDuration());

        this.audio.addEventListener('play', () => {
            this.isPlaying = true;
            this.updatePlayButton();
        });

        this.audio.addEventListener('pause', () => {
            this.isPlaying = false;
            this.updatePlayButton();
        });
    }

    loadPlaylist(songs, startIndex = 0) {
        this.playlist = songs;
        this.currentIndex = startIndex;

        if (this.playlist.length > 0) {
            this.loadSong(this.playlist[this.currentIndex]);
        }

        this.saveToStorage();
    }

    loadSong(song) {
        if (!song) return;

        this.currentSong = song;

        if (song.previewUrl) {
            this.audio.src = song.previewUrl;
        } else {
            this.audio.src =
                'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';
        }

        const image = document.getElementById('currentSongImage');
        const title = document.getElementById('currentSongTitle');
        const artist = document.getElementById('currentSongArtist');

        if (image) {
            image.src = song.image || 'assets/images/default-album.jpg';
        }

        if (title) title.textContent = song.title || 'Unknown';
        if (artist) artist.textContent = song.artist || 'Unknown';

        this.updateLikeButton();
        this.updateProgress();
        this.saveToStorage();
    }

    togglePlay() {
        if (!this.audio.src) return;

        if (this.isPlaying) {
            this.audio.pause();
        } else {
            this.audio.play().catch(error => {
                console.error('Không thể phát nhạc:', error);
            });
        }
    }

    updateLikeButton() {
        const likeBtn = document.getElementById('likeBtn');

        if (!likeBtn) return;

        const icon = likeBtn.querySelector('i');

        if (!this.currentSong || !icon) return;

        const isLiked =
            window.auth?.isLiked?.(this.currentSong.id) ?? false;

        likeBtn.classList.toggle('liked', isLiked);

        icon.className = isLiked
            ? 'fas fa-heart'
            : 'far fa-heart';

        likeBtn.setAttribute('aria-pressed', isLiked);

        likeBtn.setAttribute(
            'aria-label',
            isLiked ? 'Bỏ thích' : 'Thích bài hát'
        );
    }

    toggleLike() {
        if (!this.currentSong) {
            console.warn('Chưa có bài hát đang được chọn.');
            return;
        }

        if (!window.auth?.isAuthenticated?.()) {
            alert('Hãy đăng nhập để yêu thích bài hát!');
            return;
        }

        if (typeof window.auth.toggleLike !== 'function') {
            console.error('Không tìm thấy hàm toggleLike.');
            return;
        }

        window.auth.toggleLike(this.currentSong.id);

        this.updateLikeButton();

        if (window.app) {
            window.app.loadLikedSongs();
        }
    }

    updatePlayButton() {
        const playBtn = document.getElementById('playPauseBtn');

        if (playBtn) {
            playBtn.innerHTML = this.isPlaying
                ? '<i class="fas fa-pause"></i>'
                : '<i class="fas fa-play"></i>';
        }
    }

    next() {
        if (this.playlist.length === 0) return;

        if (this.isShuffle) {
            this.currentIndex = Math.floor(
                Math.random() * this.playlist.length
            );
        } else {
            this.currentIndex =
                (this.currentIndex + 1) % this.playlist.length;
        }

        this.loadSong(this.playlist[this.currentIndex]);

        if (this.isPlaying) {
            this.audio.play().catch(console.error);
        }
    }

    previous() {
        if (this.playlist.length === 0) return;

        if (this.isShuffle) {
            this.currentIndex = Math.floor(
                Math.random() * this.playlist.length
            );
        } else {
            this.currentIndex =
                (this.currentIndex - 1 + this.playlist.length) %
                this.playlist.length;
        }

        this.loadSong(this.playlist[this.currentIndex]);

        if (this.isPlaying) {
            this.audio.play().catch(console.error);
        }
    }

    toggleShuffle() {
        this.isShuffle = !this.isShuffle;

        const shuffleBtn = document.getElementById('shuffleBtn');

        if (shuffleBtn) {
            shuffleBtn.style.opacity = this.isShuffle ? '1' : '0.8';
            shuffleBtn.style.color = this.isShuffle ? '#667eea' : 'white';
        }

        this.saveToStorage();
    }

    toggleRepeat() {
        this.isRepeat = !this.isRepeat;

        const repeatBtn = document.getElementById('repeatBtn');

        if (repeatBtn) {
            repeatBtn.style.opacity = this.isRepeat ? '1' : '0.8';
            repeatBtn.style.color = this.isRepeat ? '#667eea' : 'white';
        }

        this.saveToStorage();
    }

    setVolume(value) {
        this.volume = value;
        this.audio.volume = value;

        const volumeBtn = document.getElementById('volumeBtn');

        if (volumeBtn) {
            if (value === 0) {
                volumeBtn.innerHTML =
                    '<i class="fas fa-volume-mute"></i>';
            } else if (value < 0.5) {
                volumeBtn.innerHTML =
                    '<i class="fas fa-volume-down"></i>';
            } else {
                volumeBtn.innerHTML =
                    '<i class="fas fa-volume-up"></i>';
            }
        }
    }

    toggleMute() {
        if (this.audio.volume > 0) {
            this.lastVolume = this.audio.volume;
            this.setVolume(0);
        } else {
            this.setVolume(this.lastVolume || 1);
        }
    }

    seek(percent) {
        if (this.audio.duration) {
            this.audio.currentTime = percent * this.audio.duration;
        }
    }

    updateProgress() {
        if (this.audio.duration) {
            const progress =
                (this.audio.currentTime / this.audio.duration) * 100;

            const progressElement = document.getElementById('progress');
            const currentTime = document.getElementById('currentTime');

            if (progressElement) {
                progressElement.style.width = `${progress}%`;
            }

            if (currentTime) {
                currentTime.textContent =
                    this.formatTime(this.audio.currentTime);
            }
        }
    }

    updateDuration() {
        const duration = document.getElementById('duration');

        if (duration) {
            duration.textContent =
                this.formatTime(this.audio.duration);
        }
    }

    formatTime(seconds) {
        if (isNaN(seconds)) return '0:00';

        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);

        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    onSongEnded() {
        if (this.isRepeat) {
            this.audio.currentTime = 0;
            this.audio.play().catch(console.error);
        } else {
            this.next();
        }
    }

    saveToStorage() {
        const playerState = {
            playlist: this.playlist,
            currentIndex: this.currentIndex,
            isShuffle: this.isShuffle,
            isRepeat: this.isRepeat,
            volume: this.volume
        };

        localStorage.setItem(
            'playerState',
            JSON.stringify(playerState)
        );
    }

    loadFromStorage() {
        const saved = localStorage.getItem('playerState');

        if (saved) {
            try {
                const state = JSON.parse(saved);

                this.playlist = state.playlist || [];
                this.currentIndex = state.currentIndex || 0;
                this.isShuffle = state.isShuffle || false;
                this.isRepeat = state.isRepeat || false;
                this.volume = state.volume ?? 1;

                this.currentIndex = Math.min(
                    this.currentIndex,
                    Math.max(0, this.playlist.length - 1)
                );

                this.setVolume(this.volume);

                if (this.playlist.length > 0) {
                    this.loadSong(this.playlist[this.currentIndex]);
                }
            } catch (error) {
                console.error('Lỗi tải Player:', error);
            }
        }
    }

    updateUI() {
        const shuffleBtn = document.getElementById('shuffleBtn');

        if (shuffleBtn) {
            shuffleBtn.style.opacity = this.isShuffle ? '1' : '0.8';
            shuffleBtn.style.color = this.isShuffle ? '#667eea' : 'white';
        }

        const repeatBtn = document.getElementById('repeatBtn');

        if (repeatBtn) {
            repeatBtn.style.opacity = this.isRepeat ? '1' : '0.8';
            repeatBtn.style.color = this.isRepeat ? '#667eea' : 'white';
        }

        const volumeSlider = document.getElementById('volumeSlider');

        if (volumeSlider) {
            volumeSlider.value = this.volume;
        }
    }

    getCurrentSong() {
        return this.currentSong || this.playlist[this.currentIndex] || null;
    }
}

const player = new MusicPlayer();
